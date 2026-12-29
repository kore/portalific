import { Fragment, useState, useEffect } from 'react'
import { Menu } from '@headlessui/react'
import {
  ArrowPathIcon,
  ChevronDownIcon,
  CheckIcon
} from '@heroicons/react/24/outline'
import axios from 'axios'
import Parser from 'rss-parser'
import mapFeedItems from './mapFeedItems'
import resolveAllPromises from '../../utils/resolveAllPromises'
import useStore, { API_AUTH_HEADER } from '../../utils/store'
import { useShallow } from 'zustand/react/shallow'

export default function Feed ({
  configuration,
  updateModuleConfiguration
}) {
  const [setError, clearError] = useStore(useShallow((store) => [store.setError, store.clearError]))
  const [feedItems, setFeedItems] = useState([])
  const [updated, setUpdated] = useState(null)

  const updateFeeds = async () => {
    setUpdated(null)
    let feeds = (configuration.feeds ?? []).map((feed) => {
      return {
        ...feed,
        response: axios.get(
          'https://local-storage-storage.io/proxy/portalific?url=' +
            encodeURIComponent(feed.feed),
          { headers: API_AUTH_HEADER }
        )
      }
    })
    feeds = await resolveAllPromises(feeds)

    feeds = feeds
      .map((feed) => {
        // One error slot per feed URL, so that a permanently broken feed does
        // not pile up an error on every single refresh
        const errorKey = `feed:${feed.feed}`

        if (feed.response instanceof Promise) {
          feed.response.catch((response) => {
            setError(
              errorKey,
              response.message,
              `Feed: ${feed.name}, URL: ${feed.feed}`
            )
          })

          return null
        }

        const parser = new Parser()
        return {
          ...feed,
          errorKey,
          parsed: parser.parseString(feed.response.data),
          response: null
        }
      })
      .filter((item) => !!item)
    feeds = await resolveAllPromises(feeds)

    feeds = feeds.filter((feed) => {
      // Rejected parse promises are left untouched by resolveAllPromises
      if (feed.parsed instanceof Promise) {
        setError(
          feed.errorKey,
          'Feed could not be parsed',
          `Feed: ${feed.name}, URL: ${feed.feed}`
        )
        return false
      }

      clearError(feed.errorKey)
      return true
    })

    const allItems = feeds.map(mapFeedItems)

    const items = [].concat.apply([], allItems)
    items.sort((a, b) => (a.date < b.date ? 1 : -1))
    setFeedItems([...new Map(items.map((item) => [item.id, item])).values()])
    setUpdated(new Date())
  }

  const markRead = (source = null) => {
    configuration.read = feedItems
      .filter((item) => {
        if (source === null) {
          return true
        }

        return item.source === source
      })
      .map((item) => {
        return item.id
      })

    updateModuleConfiguration({ ...configuration })
  }

  useEffect(() => {
    updateFeeds()
    const interval = setInterval(updateFeeds, 5 * 60 * 1000)

    return () => {
      clearInterval(interval)
    }

    // updateFeeds is just a locally scoped function. There is no need for the
    // effect to depend on it:
  }, [configuration.feeds])

  return (
    <>
      <div className='feed__header'>
        <div className='feed__title'>
          {configuration.title
            ? configuration.title
            : (configuration.feeds ?? []).map((feed) => feed.name).join(', ')}
        </div>
        <div className='feed__update-time'>
          {updated
            ? (
              <span className='feed__time'>
                {updated.toLocaleTimeString('de-DE', { timeStyle: 'short' })}
              </span>
              )
            : (
              <ArrowPathIcon className='feed__loading-icon' aria-hidden='true' />
              )}
        </div>
        {(configuration.feeds || []).length < 2
          ? (
            <button
              type='button'
              className='feed__mark-read-button'
              onClick={() => markRead()}
            >
              <span className='sr-only'>Mark all entries read</span>
              <CheckIcon
                className='feed__button-icon'
                aria-hidden='true'
                title='Mark all entries read'
              />
            </button>
            )
          : (
            <Menu as='div' className='feed__mark-read-menu'>
              <div className='feed__menu-buttons'>
                <button
                  type='button'
                  className='feed__mark-all-button'
                  onClick={() => markRead()}
                >
                  <span className='sr-only'>Mark all entries read</span>
                  <CheckIcon
                    className='feed__button-icon'
                    aria-hidden='true'
                    title='Mark all entries read'
                  />
                </button>
                <Menu.Button
                  className='feed__dropdown-button'
                  aria-label='Mark entries read by feed'
                >
                  <ChevronDownIcon
                    className='feed__button-icon'
                    aria-hidden='true'
                  />
                </Menu.Button>
              </div>

              <Menu.Items
                className='feed__dropdown-menu'
                anchor='bottom end'
                modal={false}
              >
                <div className='feed__dropdown-content'>
                  {configuration.feeds.map((feed) => {
                    return (
                      <Menu.Item key={feed.name}>
                        <button
                          className='feed__dropdown-item'
                          onClick={() => markRead(feed.name)}
                        >
                          {feed.name}{' '}
                          <CheckIcon
                            className='feed__dropdown-icon'
                            aria-hidden='true'
                            title='Mark all entries read'
                          />
                        </button>
                      </Menu.Item>
                    )
                  })}
                </div>
              </Menu.Items>
            </Menu>
            )}
      </div>
      <ul className='feed__list'>
        {feedItems.map((feedItem) => {
          if (
            Array.isArray(configuration.read) &&
            configuration.read.includes(feedItem.id)
          ) {
            return null
          }

          return (
            <li key={feedItem.id} className='feed__item'>
              <a
                className='feed__link'
                style={{ borderColor: feedItem.color }}
                href={feedItem.link}
                onMouseUp={() => {
                  // We delay marking the item as read, otherwise the link will
                  // not open. 100ms seem to be reliable, but we might have to
                  // increase this even further. With 10ms the link only opens
                  // sometimes…
                  window.setTimeout(() => {
                    if (!Array.isArray(configuration.read)) {
                      configuration.read = []
                    }

                    configuration.read.push(feedItem.id)

                    // Limit read items to the last 256
                    configuration.read = configuration.read.slice(-256)
                    updateModuleConfiguration({ ...configuration })
                  }, 100)

                  return true
                }}
                target='_blank'
                rel='noreferrer'
              >
                <span className='feed__source'>[{feedItem.source}]</span>{' '}
                {feedItem.title}
                {configuration.showSummary && feedItem.summary && (
                  <span className='feed__summary'>
                    {feedItem.summary.replace(/<[^>]*>/g, '')}
                  </span>
                )}
              </a>
            </li>
          )
        })}
      </ul>
    </>
  )
}
