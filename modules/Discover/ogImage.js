import axios from 'axios'
import { API_AUTH_HEADER } from '../../utils/store'

const PROXY = 'https://local-storage-storage.io/proxy/portalific?url='

// Pull an image URL out of a parsed RSS item without any network traffic.
// Order: media:content → enclosure → <img> in content:encoded/content → null.
export function extractImageFromItem (item) {
  const media = item['media:content']
  if (media) {
    const arr = Array.isArray(media) ? media : [media]
    for (const m of arr) {
      const url = m?.$?.url || m?.url
      if (url) return url
    }
  }

  const thumb = item['media:thumbnail']
  if (thumb) {
    const url = (Array.isArray(thumb) ? thumb[0] : thumb)?.$?.url
    if (url) return url
  }

  if (item.enclosure && item.enclosure.url && /^image\//i.test(item.enclosure.type || 'image/')) {
    return item.enclosure.url
  }
  if (item.itunes && item.itunes.image) return item.itunes.image

  const html = item['content:encoded'] || item.content || item.summary || item.description || ''
  const match = /<img[^>]+src=["']([^"']+)["']/i.exec(html)
  if (match) return match[1]

  return null
}

// Lazy og:image fetch via the proxy. Resolves to a URL or null. Never throws.
export async function fetchOgImage (articleUrl) {
  try {
    const response = await axios.get(PROXY + encodeURIComponent(articleUrl), {
      headers: API_AUTH_HEADER,
      timeout: 8000,
      responseType: 'text'
    })
    const html = typeof response.data === 'string' ? response.data : ''
    // Only scan the <head> to keep this cheap on big pages.
    const head = html.slice(0, 32 * 1024)
    const patterns = [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i
    ]
    for (const re of patterns) {
      const m = re.exec(head)
      if (m) return resolveUrl(m[1], articleUrl)
    }
  } catch {
    // Swallow — missing image is a soft failure for a Discover card.
  }
  return null
}

function resolveUrl (candidate, base) {
  try {
    return new URL(candidate, base).toString()
  } catch {
    return candidate
  }
}
