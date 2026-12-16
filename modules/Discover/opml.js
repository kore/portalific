// Minimal OPML import/export for feed source lists. Works with the OPML 1.0
// subset every major reader (Feedly, Inoreader, Miniflux, NetNewsWire, …)
// produces: flat <outline xmlUrl=… title=… /> entries, optionally nested in
// category outlines that we flatten through.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s) =>
  String(s || '').replace(/&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (_, name, dec, hex) => {
    if (dec) return String.fromCharCode(parseInt(dec, 10))
    if (hex) return String.fromCharCode(parseInt(hex, 16))
    return ENTITIES[name.toLowerCase()] ?? _
  })

const attr = (tag, name) => {
  const m = new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)
  return m ? decode(m[1]) : ''
}

// Flat regex-based OPML outline extraction. OPML's <outline> tags are leaves
// (self-closing or short) even when nested inside category <outline>s, so a
// single sweep over every <outline …> captures feeds at any depth.
export function parseOpml (xml) {
  if (typeof xml !== 'string' || !xml.includes('<')) return []
  const matches = xml.match(/<outline\b[^>]*>/gi) || []
  return matches
    .map((tag) => {
      const feed = attr(tag, 'xmlUrl')
      if (!feed) return null
      return {
        name: attr(tag, 'title') || attr(tag, 'text') || feed,
        feed,
        color: ''
      }
    })
    .filter(Boolean)
}

export function serializeOpml (sources, title = 'Portalific Discover') {
  const esc = (s) =>
    String(s || '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])
    )

  const outlines = (sources || [])
    .map(
      (s) =>
        `    <outline type="rss" text="${esc(s.name)}" title="${esc(s.name)}" xmlUrl="${esc(s.feed)}" />`
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="1.0">
  <head><title>${esc(title)}</title></head>
  <body>
${outlines}
  </body>
</opml>
`
}

// RSS/Atom autodiscovery from any page URL. Caller supplies the proxy-fetched
// HTML; we return the first alternate-link URL we find.
export function discoverFeedInHtml (html, baseUrl) {
  if (!html) return null
  const head = typeof html === 'string' ? html.slice(0, 64 * 1024) : ''
  const re = /<link[^>]+rel=["'][^"']*alternate[^"']*["'][^>]*>/gi
  let match
  while ((match = re.exec(head)) !== null) {
    const tag = match[0]
    if (!/type=["'](application\/(rss|atom)\+xml|text\/xml)["']/i.test(tag)) continue
    const href = /href=["']([^"']+)["']/i.exec(tag)
    if (href) {
      try {
        return new URL(href[1], baseUrl).toString()
      } catch {
        return href[1]
      }
    }
  }
  return null
}
