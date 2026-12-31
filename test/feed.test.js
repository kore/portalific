/* eslint-env jest */

import fs from 'fs'
import Parser from 'rss-parser'
import mapFeedItems from '../modules/Feed/mapFeedItems'
import markFeedRead from '../modules/Feed/markFeedRead'

const feeds = fs.readdirSync('./test/feeds').map((fileName) => {
  return {
    name: fileName,
    data: fs.readFileSync('./test/feeds/' + fileName).toString()
  }
})

const testStartDate = new Date()

describe('marking a feed as read', () => {
  const items = [
    { id: 'a1', source: 'A' },
    { id: 'b1', source: 'B' },
    { id: 'a2', source: 'A' },
    { id: 'c1', source: 'C' }
  ]

  it('keeps read entries from other feeds without marking their unread entries', () => {
    const read = ['a1', 'b1']
    const updated = markFeedRead(items, read, 'B')
    expect(updated).toEqual(['a1', 'b1'])
    expect(markFeedRead(items, updated, 'A')).toEqual(['a1', 'b1', 'a2'])
    expect(read).toEqual(['a1', 'b1'])
  })

  it('can mark feeds in succession without a previous read list', () => {
    const read = markFeedRead(items, undefined, 'A')
    expect(read).toEqual(['a1', 'a2'])
    expect(markFeedRead(items, read, 'B')).toEqual(['a1', 'b1', 'a2'])
  })

  it('keeps recent history for missing entries bounded', () => {
    const read = Array.from({ length: 257 }, (_, i) => String(i))
    expect(markFeedRead(items, read, 'B')).toEqual([...read.slice(1), 'b1'])
  })

  it('still marks all current entries when no feed is selected', () => {
    expect(markFeedRead(items, ['old'])).toEqual(['a1', 'b1', 'a2', 'c1'])
  })
})

describe.each(feeds)('A feed', (feed) => {
  it(`${feed.name} is parsed`, async () => {
    const parser = new Parser()
    const parsedFeed = {
      name: feed.name,
      color: '#000',
      parsed: await parser.parseString(feed.data)
    }

    const items = mapFeedItems(parsedFeed)

    expect(items.length).toBeGreaterThan(0)
    items.forEach((item) => {
      expect(item).toHaveProperty('id')
      expect(typeof item.id).toBe('string')
      expect(item.id.length).toBeGreaterThan(0)

      expect(item).toHaveProperty('date')
      // By asserting the feed item date is before the test start we also make
      // sure that the parser did not create a date from an empty input, which
      // would be *after* the test start date:
      expect(new Date(item.date).getTime()).toBeLessThan(
        testStartDate.getTime()
      )

      expect(item).toHaveProperty('color', '#000')

      expect(item).toHaveProperty('source', feed.name)

      expect(item).toHaveProperty('title')
      expect(typeof item.title).toBe('string')
      expect(item.title.length).toBeGreaterThan(0)

      expect(item).toHaveProperty('link')
      if (item.link !== undefined) {
        expect(typeof item.link).toBe('string')
        expect(item.link.length).toBeGreaterThan(0)
      }

      expect(item).toHaveProperty('summary')
    })
  })
})

describe('guid-only feed', () => {
  it('uses guid as item id', async () => {
    const parser = new Parser()
    const data = fs.readFileSync('./test/feeds/guid-only.xml').toString()
    const parsedFeed = {
      name: 'guid-only',
      color: '#000',
      parsed: await parser.parseString(data)
    }

    const items = mapFeedItems(parsedFeed)

    expect(items[0].id).toBe('test-port-7E2D-UsqP-VFJY')
    expect(items[1].id).toBe('test-port-gX64-soXE-LuAZ')
  })
})
