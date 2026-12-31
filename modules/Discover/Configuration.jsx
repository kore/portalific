import { useState, useRef } from 'react'
import axios from 'axios'
import { PlusIcon, TrashIcon, ArrowDownTrayIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline'
import { API_AUTH_HEADER } from '../../utils/store'
import { parseOpml, serializeOpml, discoverFeedInHtml } from './opml'
import { emptyClassifier } from './classifier'

const PROXY = 'https://local-storage-storage.io/proxy/portalific?url='

export default function DiscoverConfiguration ({ configuration, setConfiguration }) {
  const [name, setName] = useState('')
  const [feed, setFeed] = useState('')
  const [color, setColor] = useState('')
  const [discoveryStatus, setDiscoveryStatus] = useState(null)
  const [includeDraft, setIncludeDraft] = useState('')
  const [excludeDraft, setExcludeDraft] = useState('')
  const fileRef = useRef(null)

  const sources = configuration.sources ?? []
  const include = configuration.include ?? configuration.regions ?? []
  const exclude = configuration.exclude ?? []
  const classifier = configuration.classifier ?? emptyClassifier()
  const trainedLikes = classifier.likeDocs || 0
  const trainedDislikes = classifier.dislikeDocs || 0

  const addSource = (src) => {
    const next = [...sources.filter((s) => s.feed !== src.feed), src]
    setConfiguration('sources', next)
  }

  const addFromInput = async () => {
    if (!feed) return
    setDiscoveryStatus('Fetching URL…')

    let body
    try {
      const response = await axios.get(PROXY + encodeURIComponent(feed), {
        headers: API_AUTH_HEADER,
        responseType: 'text'
      })
      body = typeof response.data === 'string' ? response.data : ''
    } catch (err) {
      setDiscoveryStatus(`Could not reach ${feed}: ${err.message}`)
      return
    }

    // If the response is XML (feed), add the URL as-is. Otherwise treat it as
    // HTML and run RSS autodiscovery against it.
    const head = body.trimStart().slice(0, 256).toLowerCase()
    const isFeed = head.startsWith('<?xml') || head.startsWith('<rss') || head.startsWith('<feed') || head.includes('<rss ') || head.includes('<feed ')

    let feedUrl = feed
    let discoveredName = name

    if (!isFeed) {
      const found = discoverFeedInHtml(body, feed)
      if (!found) {
        setDiscoveryStatus('That URL is not a feed and no RSS/Atom link was found on the page.')
        return
      }
      feedUrl = found
      if (!discoveredName) {
        const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(body.slice(0, 8192))
        if (titleMatch) discoveredName = titleMatch[1].trim()
      }
      setDiscoveryStatus(`Found feed: ${feedUrl}`)
    }

    addSource({ name: discoveredName || feedUrl, feed: feedUrl, color })
    setName(''); setFeed(''); setColor('')
    setTimeout(() => setDiscoveryStatus(null), 4000)
  }

  const removeSource = (feedUrl) => {
    setConfiguration('sources', sources.filter((s) => s.feed !== feedUrl))
  }

  const importOpml = (ev) => {
    const file = ev.target.files?.[0]
    if (!file) return
    const reader = new window.FileReader()
    reader.onload = () => {
      const parsed = parseOpml(String(reader.result))
      // De-dupe by feed URL against existing sources.
      const existing = new Set(sources.map((s) => s.feed))
      const added = parsed.filter((p) => !existing.has(p.feed))
      setConfiguration('sources', [...sources, ...added])
    }
    reader.readAsText(file)
    ev.target.value = ''
  }

  const exportOpml = () => {
    const xml = serializeOpml(sources, configuration.title || 'Portalific Discover')
    const blob = new Blob([xml], { type: 'text/xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'portalific-discover.opml'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const resetClassifier = () => {
    if (!window.confirm('Forget all like/dislike training?')) return
    setConfiguration('classifier', emptyClassifier())
    setConfiguration('dismissed', [])
  }

  const addTerms = (key, draft, setDraft, current) => {
    const parts = draft.split(/[,\n]/).map((p) => p.trim()).filter(Boolean)
    if (!parts.length) return
    setConfiguration(key, Array.from(new Set([...(current || []), ...parts])))
    setDraft('')
  }

  const removeTerm = (key, current, term) => {
    setConfiguration(key, current.filter((x) => x !== term))
  }

  return (
    <>
      <div className='settings__section'>
        <div className='settings__form-row'>
          <div className='settings__form-group settings__form-group--large'>
            <label htmlFor='discover-title' className='settings__label'>Title</label>
            <input
              type='text' id='discover-title' className='settings__input'
              value={configuration.title ?? ''}
              onChange={(e) => setConfiguration('title', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className='settings__section settings__section--border'>
        <div className='settings__header'>
          <h2 className='settings__heading'>Sources</h2>
          <p className='settings__description'>
            Paste a feed URL or any article/site URL — if it is not a feed we will try RSS autodiscovery through the proxy.
          </p>
        </div>

        <ul className='settings__toggle-list'>
          {sources.map((src) => (
            <li className='settings__form-row' key={src.feed}>
              <div className='settings__form-group feed__name' style={{ borderColor: src.color }}>
                {src.name}
              </div>
              <div className='settings__form-group feed__url'>{src.feed}</div>
              <div className='settings__form-group settings__form-group--small'>
                <button
                  type='button' className='header__button header__button--danger'
                  onClick={() => removeSource(src.feed)}
                >
                  <span className='sr-only'>Delete source</span>
                  <TrashIcon className='header__icon' aria-hidden='true' />
                </button>
              </div>
            </li>
          ))}

          <li className='settings__form-row'>
            <div className='settings__form-group settings__form-group--small'>
              <label htmlFor='discover-color' className='settings__label'>Color</label>
              <input
                type='color' id='discover-color' className='settings__input'
                value={color} onChange={(e) => setColor(e.target.value)}
                style={{ height: '38px' }}
              />
            </div>
            <div className='settings__form-group settings__form-group--small'>
              <label htmlFor='discover-name' className='settings__label'>Name</label>
              <input
                type='text' id='discover-name' className='settings__input'
                value={name} onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className='settings__form-group'>
              <label htmlFor='discover-url' className='settings__label'>Feed or site URL</label>
              <input
                type='text' id='discover-url' className='settings__input'
                value={feed} onChange={(e) => setFeed(e.target.value)}
                placeholder='https://example.com/ or https://example.com/feed.xml'
              />
            </div>
            <div className='settings__form-group settings__form-group--small'>
              <button type='button' className='button button--primary' onClick={addFromInput}>
                <span className='sr-only'>Add source</span>
                <PlusIcon className='header__icon' aria-hidden='true' />
              </button>
            </div>
          </li>
        </ul>

        {discoveryStatus && <p className='settings__description'>{discoveryStatus}</p>}

        <div className='discover__opml-row'>
          <button type='button' className='button button--secondary' onClick={() => fileRef.current?.click()}>
            <ArrowUpTrayIcon className='header__icon' aria-hidden='true' /> Import OPML
          </button>
          <input ref={fileRef} type='file' accept='.opml,.xml,text/xml,application/xml' onChange={importOpml} hidden />
          <button type='button' className='button button--secondary' onClick={exportOpml} disabled={!sources.length}>
            <ArrowDownTrayIcon className='header__icon' aria-hidden='true' /> Export OPML
          </button>
        </div>
      </div>

      <div className='settings__section settings__section--border'>
        <div className='settings__header'>
          <h2 className='settings__heading'>Prioritise</h2>
          <p className='settings__description'>
            Items mentioning any of these terms (in the title, summary, categories or source) are pushed to the top of Discover. Case-insensitive, whole-word match.
          </p>
        </div>
        <ul className='discover__chips'>
          {include.map((r) => (
            <li key={r} className='discover__chip discover__chip--include'>
              {r}
              <button type='button' className='discover__chip-remove' onClick={() => removeTerm('include', include, r)} title='Remove'>×</button>
            </li>
          ))}
        </ul>
        <div className='settings__form-row'>
          <div className='settings__form-group settings__form-group--large'>
            <input
              type='text' className='settings__input'
              value={includeDraft}
              placeholder='Hagen, Ukraine, Climate'
              onChange={(e) => setIncludeDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTerms('include', includeDraft, setIncludeDraft, include) } }}
            />
          </div>
          <div className='settings__form-group settings__form-group--small'>
            <button type='button' className='button button--primary' onClick={() => addTerms('include', includeDraft, setIncludeDraft, include)}>Add</button>
          </div>
        </div>
      </div>

      <div className='settings__section settings__section--border'>
        <div className='settings__header'>
          <h2 className='settings__heading'>Hide</h2>
          <p className='settings__description'>
            Items mentioning any of these terms are removed from Discover entirely.
          </p>
        </div>
        <ul className='discover__chips'>
          {exclude.map((r) => (
            <li key={r} className='discover__chip discover__chip--exclude'>
              {r}
              <button type='button' className='discover__chip-remove' onClick={() => removeTerm('exclude', exclude, r)} title='Remove'>×</button>
            </li>
          ))}
        </ul>
        <div className='settings__form-row'>
          <div className='settings__form-group settings__form-group--large'>
            <input
              type='text' className='settings__input'
              value={excludeDraft}
              placeholder='Fußball, Bundesliga, Royals'
              onChange={(e) => setExcludeDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTerms('exclude', excludeDraft, setExcludeDraft, exclude) } }}
            />
          </div>
          <div className='settings__form-group settings__form-group--small'>
            <button type='button' className='button button--primary' onClick={() => addTerms('exclude', excludeDraft, setExcludeDraft, exclude)}>Add</button>
          </div>
        </div>
      </div>

      <div className='settings__section settings__section--border'>
        <div className='settings__header'>
          <h2 className='settings__heading'>Training</h2>
          <p className='settings__description'>
            {trainedLikes} likes · {trainedDislikes} dislikes.
            {trainedLikes + trainedDislikes < 10 && ' The classifier kicks in once you have given it about ten signals.'}
          </p>
        </div>
        <button type='button' className='button button--danger' onClick={resetClassifier}>
          Reset training
        </button>
      </div>
    </>
  )
}
