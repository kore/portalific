/* eslint-env jest */

import fs from 'fs'
import Parser from 'rss-parser'
import {
  tokenize,
  train,
  scoreLogOdds,
  totalDocs,
  trim,
  emptyClassifier,
  matchTerms
} from '../modules/Discover/classifier'
import { extractImageFromItem } from '../modules/Discover/ogImage'
import { parseOpml, serializeOpml, discoverFeedInHtml } from '../modules/Discover/opml'

describe('classifier', () => {
  it('returns 0 before any training', () => {
    expect(scoreLogOdds(emptyClassifier(), ['w:anything'])).toBe(0)
  })

  it('prefers tokens seen in liked docs', () => {
    const state = emptyClassifier()
    train(state, ['w:ukraine', 'w:politik', 's:tagesschau'], 'like')
    train(state, ['w:ukraine', 'w:selenskyj'], 'like')
    train(state, ['w:bundesliga', 'w:fußball'], 'dislike')
    train(state, ['w:tor', 'w:fußball', 's:kicker'], 'dislike')

    expect(totalDocs(state)).toBe(4)
    const likeScore = scoreLogOdds(state, ['w:ukraine', 'w:politik'])
    const dislikeScore = scoreLogOdds(state, ['w:fußball', 'w:tor'])
    expect(likeScore).toBeGreaterThan(0)
    expect(dislikeScore).toBeLessThan(0)
  })

  it('accepts a fractional weight for weaker signals', () => {
    const state = emptyClassifier()
    train(state, ['w:klick'], 'like', 0.5)
    train(state, ['w:klick'], 'like', 0.5)
    expect(state.likeDocs).toBe(1)
    expect(state.likeTokens['w:klick']).toBe(1)
    expect(state.likeTotal).toBe(1)
  })

  it('trim drops low-count tokens but keeps high-count ones', () => {
    const state = emptyClassifier()
    train(state, ['w:keep', 'w:keep', 'w:drop'], 'like')
    train(state, ['w:keep'], 'like')
    trim(state, 2)
    expect(state.likeTokens['w:keep']).toBe(3)
    expect(state.likeTokens['w:drop']).toBeUndefined()
    expect(state.likeTotal).toBe(3)
  })
})

describe('tokenize', () => {
  it('yields namespaced tokens and skips stopwords', () => {
    const tokens = tokenize({
      title: 'Die Lage in der Ukraine',
      source: 'Tagesschau',
      categories: ['Politik']
    })
    expect(tokens).toContain('w:ukraine')
    expect(tokens).toContain('w:lage')
    expect(tokens).toContain('s:tagesschau')
    expect(tokens).toContain('c:politik')
    // stopwords stripped
    expect(tokens).not.toContain('w:die')
    expect(tokens).not.toContain('w:der')
  })
})

describe('matchTerms', () => {
  const item = {
    title: 'Neue Straße in Hagen eröffnet',
    summary: 'Die Stadt freut sich.',
    source: 'WDR',
    categories: ['Lokal']
  }

  it('matches terms appearing in title, source, or categories', () => {
    expect(matchTerms(item, ['hagen'])).toEqual(['hagen'])
    expect(matchTerms(item, ['WDR'])).toEqual(['WDR'])
    expect(matchTerms(item, ['Lokal'])).toEqual(['Lokal'])
  })

  it('is case-insensitive', () => {
    expect(matchTerms(item, ['HAGEN'])).toEqual(['HAGEN'])
  })

  it('respects word boundaries — no substring matches', () => {
    expect(matchTerms(item, ['agen'])).toEqual([])
    expect(matchTerms({ title: 'Erde' }, ['erd'])).toEqual([])
  })

  it('returns empty on empty or missing term list', () => {
    expect(matchTerms(item, [])).toEqual([])
    expect(matchTerms(item, undefined)).toEqual([])
  })

  it('ignores empty/whitespace terms safely', () => {
    expect(matchTerms(item, ['', '  ', 'Hagen'])).toEqual(['Hagen'])
  })

  it('handles umlauts across boundaries', () => {
    const it2 = { title: 'Düsseldorf wächst' }
    expect(matchTerms(it2, ['Düsseldorf'])).toEqual(['Düsseldorf'])
    expect(matchTerms(it2, ['wächst'])).toEqual(['wächst'])
  })
})

describe('extractImageFromItem', () => {
  it('extracts from media:content', () => {
    const img = extractImageFromItem({
      'media:content': [{ $: { url: 'https://example.com/a.jpg' } }]
    })
    expect(img).toBe('https://example.com/a.jpg')
  })

  it('extracts from an <img> inside content:encoded', () => {
    const img = extractImageFromItem({
      'content:encoded': '<p><img src="https://example.com/b.jpg" alt=""/></p>'
    })
    expect(img).toBe('https://example.com/b.jpg')
  })

  it('returns null when nothing is available', () => {
    expect(extractImageFromItem({ title: 'x' })).toBeNull()
  })

  it('parses real feed fixtures', async () => {
    const files = fs.readdirSync('./test/feeds')
    const parser = new Parser({
      customFields: {
        item: [
          ['media:content', 'media:content', { keepArray: true }],
          ['media:thumbnail', 'media:thumbnail', { keepArray: true }],
          ['content:encoded', 'content:encoded']
        ]
      }
    })
    for (const file of files) {
      const parsed = await parser.parseString(fs.readFileSync('./test/feeds/' + file).toString())
      for (const item of parsed.items) {
        // Should never throw.
        extractImageFromItem(item)
      }
    }
  })
})

describe('opml', () => {
  it('parses OPML into source entries', () => {
    const xml = `<?xml version="1.0"?>
      <opml version="1.0"><head><title>x</title></head><body>
        <outline title="News" text="News">
          <outline type="rss" title="Tagesschau" xmlUrl="https://www.tagesschau.de/index~rss2.xml" />
          <outline type="rss" title="taz" xmlUrl="https://taz.de/!p4608;rss/" />
        </outline>
      </body></opml>`
    const sources = parseOpml(xml)
    expect(sources).toHaveLength(2)
    expect(sources[0]).toMatchObject({ name: 'Tagesschau', feed: 'https://www.tagesschau.de/index~rss2.xml' })
  })

  it('round-trips through serialize/parse', () => {
    const sources = [
      { name: 'A & B', feed: 'https://a.example/rss', color: '#fff' },
      { name: 'C', feed: 'https://c.example/feed.xml', color: '' }
    ]
    const xml = serializeOpml(sources)
    const parsed = parseOpml(xml)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].name).toBe('A & B')
    expect(parsed[0].feed).toBe('https://a.example/rss')
  })

  it('discovers RSS link from an HTML <head>', () => {
    const html = '<html><head><title>Site</title><link rel="alternate" type="application/rss+xml" href="/feed" title="RSS"></head><body></body></html>'
    expect(discoverFeedInHtml(html, 'https://example.com/')).toBe('https://example.com/feed')
  })

  it('returns null when no alternate link is present', () => {
    expect(discoverFeedInHtml('<html><head></head></html>', 'https://example.com/')).toBeNull()
  })
})
