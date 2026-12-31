import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import Parser from 'rss-parser'
import { Menu } from '@headlessui/react'
import {
  ArrowPathIcon,
  HandThumbUpIcon,
  HandThumbDownIcon,
  NewspaperIcon,
  EllipsisVerticalIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import Modal from '../../components/Modal'
import resolveAllPromises from '../../utils/resolveAllPromises'
import useStore, { API_AUTH_HEADER } from '../../utils/store'
import { useShallow } from 'zustand/react/shallow'
import { resolveActiveMode } from '../../utils/modeResolver'
import {
  tokenize,
  train,
  scoreLogOdds,
  totalDocs,
  trim,
  emptyClassifier,
  matchTerms
} from './classifier'
import { extractImageFromItem, fetchOgImage } from './ogImage'

const PROXY = 'https://local-storage-storage.io/proxy/portalific?url='
const VISIBLE = 25
const COLD_START_THRESHOLD = 10
const EXPLORATION_PICKS = 5
const DISMISSED_CAP = 512

function normalizeCategories (raw) {
  if (!raw) return []
  const arr = Array.isArray(raw) ? raw : [raw]
  return arr
    .map((c) => (typeof c === 'string' ? c : c?._ || c?.name || ''))
    .filter(Boolean)
}

function ageHours (iso) {
  if (!iso) return 72
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return 72
  return Math.max(0, (Date.now() - t) / (1000 * 60 * 60))
}

function formatAge (hours) {
  if (hours < 1) return `${Math.round(hours * 60)}m`
  if (hours < 24) return `${Math.round(hours)}h`
  return `${Math.round(hours / 24)}d`
}

function hostOf (url) {
  try { return new URL(url).host.replace(/^www\./, '') } catch { return '' }
}

export default function Discover ({ configuration, updateModuleConfiguration }) {
  const [setError, clearError, settings, activeMode, detectedIp] = useStore(
    useShallow((s) => [s.setError, s.clearError, s.settings, s.activeMode, s.detectedIp])
  )
  const resolvedModeId = resolveActiveMode(settings.modes || [], activeMode, { ip: detectedIp, now: new Date() })
  const resolvedMode = (settings.modes || []).find((mode) => mode.id === resolvedModeId)
  const effectiveTheme = resolvedMode?.theme || settings.theme

  const [items, setItems] = useState([])
  const [updated, setUpdated] = useState(null)
  const [ogImages, setOgImages] = useState({}) // url -> src|null
  const [open, setOpen] = useState(false)
  const ogInFlight = useRef(new Set())

  const sources = configuration.sources ?? []
  // Legacy `regions` is migrated to `include` on read so existing configs
  // keep working; the Configuration form only writes include/exclude now.
  const include = configuration.include ?? configuration.regions ?? []
  const exclude = configuration.exclude ?? []
  const classifier = configuration.classifier ?? emptyClassifier()
  const dismissed = configuration.dismissed ?? []

  const parser = new Parser({
    customFields: {
      item: [
        ['media:content', 'media:content', { keepArray: true }],
        ['media:thumbnail', 'media:thumbnail', { keepArray: true }],
        ['content:encoded', 'content:encoded']
      ]
    }
  })

  const refresh = useCallback(async () => {
    setUpdated(null)
    let fetched = sources.map((src) => ({
      ...src,
      response: axios.get(PROXY + encodeURIComponent(src.feed), { headers: API_AUTH_HEADER })
    }))
    fetched = await resolveAllPromises(fetched)

    const allItems = []
    for (const feed of fetched) {
      const errorKey = `discover:${feed.feed}`
      if (feed.response instanceof Promise) {
        feed.response.catch((err) => setError(errorKey, err.message, `Discover: ${feed.name}`))
        continue
      }
      let parsed
      try {
        parsed = await parser.parseString(feed.response.data)
      } catch (err) {
        setError(errorKey, 'Feed could not be parsed', `Discover: ${feed.name}`)
        continue
      }
      clearError(errorKey)

      for (const item of parsed.items ?? []) {
        const id = item.guid || item.id || item.link
        if (!id) continue
        const link = item.link
        const title = item.title || ''
        const summary = item.contentSnippet || item.summary || ''
        const categories = normalizeCategories(item.categories)
        const date = item.isoDate || item.pubDate || null
        allItems.push({
          id,
          link,
          title,
          summary,
          source: feed.name,
          sourceColor: feed.color,
          sourceWeight: Number.isFinite(feed.weight) ? feed.weight : 1,
          date,
          image: extractImageFromItem(item),
          categories
        })
      }
    }

    // De-dupe by id, newest first (we'll re-sort by score below).
    const deduped = [...new Map(allItems.map((i) => [i.id, i])).values()]
    setItems(deduped)
    setUpdated(new Date())
  }, [sources]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    refresh()
    const interval = setInterval(refresh, 15 * 60 * 1000)
    return () => clearInterval(interval)
  }, [JSON.stringify(sources.map((s) => s.feed))]) // eslint-disable-line react-hooks/exhaustive-deps

  // Rank + select top VISIBLE items (plus exploration slots once trained).
  const dismissedSet = new Set(dismissed)
  const trained = totalDocs(classifier)

  const scored = items
    .filter((it) => !dismissedSet.has(it.id))
    .filter((it) => matchTerms(it, exclude).length === 0) // hard filter
    .map((it) => {
      const tokens = tokenize({
        title: it.title,
        summary: it.summary,
        source: it.source,
        categories: it.categories
      })
      const recency = -ageHours(it.date) / 48 // half-life-ish decay
      const sourceBoost = Math.log(Math.max(0.1, it.sourceWeight))
      const bayes = scoreLogOdds(classifier, tokens)
      const includeHits = matchTerms(it, include).length
      // Include terms dominate — one hit lifts an item above any plausible
      // classifier swing, and extra hits keep stacking modestly.
      const includeBoost = includeHits > 0 ? 10 + Math.log(includeHits) : 0
      const score = trained >= COLD_START_THRESHOLD
        ? bayes + 0.3 * recency + sourceBoost + includeBoost
        : recency + sourceBoost + includeBoost
      return { ...it, tokens, score, includeHits }
    })
    .sort((a, b) => b.score - a.score)

  let visible = scored.slice(0, VISIBLE)
  if (trained >= COLD_START_THRESHOLD && scored.length > VISIBLE) {
    // Swap EXPLORATION_PICKS of the lowest-ranked visible items for random
    // picks from the rest, so the classifier keeps seeing new signal.
    const rest = scored.slice(VISIBLE)
    const picks = []
    const pool = [...rest]
    for (let i = 0; i < EXPLORATION_PICKS && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length)
      picks.push(pool.splice(idx, 1)[0])
    }
    visible = [...scored.slice(0, VISIBLE - picks.length), ...picks]
  }

  // Lazy og:image fetch for the currently visible cards that have no image.
  // Only runs while the modal is open — Discover is opt-in, no background
  // outbound traffic unless the user actually looks.
  useEffect(() => {
    if (!open) return
    for (const it of visible) {
      if (it.image || !it.link) continue
      if (ogImages[it.link] !== undefined) continue
      if (ogInFlight.current.has(it.link)) continue
      ogInFlight.current.add(it.link)
      fetchOgImage(it.link).then((src) => {
        ogInFlight.current.delete(it.link)
        setOgImages((prev) => ({ ...prev, [it.link]: src }))
      })
    }
  }, [open, visible.map((v) => v.id).join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  // `dismiss` controls whether the card is removed from the pool afterwards.
  // Likes stay on screen so the user can read what they just liked; dislikes
  // and reads-through dismiss.
  const feedback = (item, label, { weight = 1, dismiss = true } = {}) => {
    const next = { ...(configuration.classifier || emptyClassifier()) }
    next.likeTokens = { ...(next.likeTokens || {}) }
    next.dislikeTokens = { ...(next.dislikeTokens || {}) }
    train(next, item.tokens, label, weight)
    // Keep the synced blob bounded.
    if (Object.keys(next.likeTokens).length + Object.keys(next.dislikeTokens).length > 2000) {
      trim(next, 2)
    }
    const nextDismissed = dismiss
      ? [...dismissed, item.id].slice(-DISMISSED_CAP)
      : dismissed
    updateModuleConfiguration({ ...configuration, classifier: next, dismissed: nextDismissed })
  }

  // Opening the article is a weak-positive signal: the user chose to engage,
  // but not as strongly as a deliberate thumbs-up. Deferred so it does not
  // race the link's own navigation.
  const onOpenLink = (item) => {
    window.setTimeout(() => feedback(item, 'like', { weight: 0.5 }), 100)
  }

  // Drop just dismisses the card — no training. For "I've seen enough of this
  // topic for today" where you don't want the classifier to learn against it.
  const drop = (item) => {
    const nextDismissed = [...dismissed, item.id].slice(-DISMISSED_CAP)
    updateModuleConfiguration({ ...configuration, dismissed: nextDismissed })
  }

  const title = configuration.title || 'Discover'
  const hasSources = sources.length > 0
  const unread = scored.length

  return (
    <>
      <button
        type='button'
        className='discover__trigger'
        onClick={() => setOpen(true)}
        disabled={!hasSources}
        title={hasSources ? 'Open Discover' : 'Add sources in settings first'}
      >
        <NewspaperIcon className='discover__trigger-icon' aria-hidden='true' />
        <span className='discover__trigger-label'>{title}</span>
        <span className='discover__trigger-meta'>
          {!updated && hasSources
            ? <ArrowPathIcon className='discover__loading-icon' aria-hidden='true' />
            : hasSources
                ? `${unread} ready`
                : 'no sources'}
        </span>
      </button>

      <Modal theme={effectiveTheme} open={open} setOpen={setOpen}>
        <div className='discover__header'>
          <div className='discover__title'>{title}</div>
          <div className='discover__update-time'>
            {updated
              ? (
                <span className='discover__time'>
                  {updated.toLocaleTimeString('de-DE', { timeStyle: 'short' })}
                </span>
                )
              : (
                <ArrowPathIcon className='discover__loading-icon' aria-hidden='true' />
                )}
          </div>
        </div>

        {!hasSources && (
          <p className='discover__empty'>
            Add RSS sources in the module settings to start seeing cards.
          </p>
        )}

        {hasSources && visible.length === 0 && updated && (
          <p className='discover__empty'>
            No unread items — come back later, or dial back your dislikes.
          </p>
        )}

        <ul className='discover__list'>
        {visible.map((item) => {
          const img = item.image || ogImages[item.link] || null
          const age = formatAge(ageHours(item.date))
          return (
            <li key={item.id} className='discover__card' style={{ borderColor: item.sourceColor }}>
              {img && (
                <a
                  href={item.link} target='_blank' rel='noreferrer'
                  className='discover__image-link'
                  onMouseUp={() => { onOpenLink(item); return true }}
                >
                  <img
                    className='discover__image'
                    src={img}
                    alt=''
                    loading='lazy'
                    onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
                  />
                </a>
              )}
              <div className='discover__title-row'>
                <a
                  href={item.link} target='_blank' rel='noreferrer'
                  className='discover__card-title'
                  onMouseUp={() => { onOpenLink(item); return true }}
                >
                  {item.title}
                </a>
                <Menu as='div' className='discover__menu'>
                  <Menu.Button className='discover__menu-button' title='Actions'>
                    <EllipsisVerticalIcon className='discover__menu-icon' aria-hidden='true' />
                    <span className='sr-only'>Actions</span>
                  </Menu.Button>
                  <Menu.Items className='discover__menu-items'>
                    <Menu.Item>
                      <button
                        type='button'
                        className='discover__menu-item'
                        onClick={() => feedback(item, 'like', { dismiss: false })}
                      >
                        <HandThumbUpIcon className='discover__menu-item-icon' aria-hidden='true' />
                        Like — more like this
                      </button>
                    </Menu.Item>
                    <Menu.Item>
                      <button
                        type='button'
                        className='discover__menu-item'
                        onClick={() => feedback(item, 'dislike', { dismiss: true })}
                      >
                        <HandThumbDownIcon className='discover__menu-item-icon' aria-hidden='true' />
                        Dislike — less like this
                      </button>
                    </Menu.Item>
                    <Menu.Item>
                      <button
                        type='button'
                        className='discover__menu-item'
                        onClick={() => drop(item)}
                      >
                        <XMarkIcon className='discover__menu-item-icon' aria-hidden='true' />
                        Drop — just hide
                      </button>
                    </Menu.Item>
                  </Menu.Items>
                </Menu>
              </div>
              <div className='discover__meta'>
                <span className='discover__source'>{item.source || hostOf(item.link)}</span>
                <span className='discover__dot' aria-hidden='true'>·</span>
                <span className='discover__age'>{age}</span>
              </div>
            </li>
          )
        })}
        </ul>
      </Modal>
    </>
  )
}
