// Tiny in-browser multinomial naive Bayes for ranking feed items.
//
// The classifier state lives in `configuration.classifier` so it syncs across
// devices alongside the rest of the module config. State shape:
//
//   { likeDocs, dislikeDocs, likeTokens:{t:c}, dislikeTokens:{t:c},
//     likeTotal, dislikeTotal }
//
// Call `train(state, tokens, label)` on like/dislike, then
// `scoreLogOdds(state, tokens)` to rank. A separate `tokenize()` turns feed
// items into tokens.

const STOPWORDS = new Set([
  // German
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'eines', 'einem', 'einen',
  'und', 'oder', 'aber', 'denn', 'weil', 'wenn', 'als', 'auch', 'noch', 'schon', 'nur',
  'für', 'mit', 'von', 'zu', 'zur', 'zum', 'auf', 'aus', 'bei', 'nach', 'über', 'unter',
  'ist', 'sind', 'war', 'waren', 'wird', 'werden', 'hat', 'hatte', 'haben', 'sein',
  'sich', 'nicht', 'kein', 'keine', 'man', 'wir', 'ihr', 'sie', 'es', 'im', 'in',
  // English
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'for', 'with', 'by',
  'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'that', 'this',
  'it', 'as', 'at', 'from', 'not', 'no'
])

export function tokenize ({ title = '', summary = '', source = '', categories = [] }) {
  const tokens = []

  const words = (title + ' ' + summary)
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .split(/[^a-z0-9äöüß]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))

  for (const w of words) tokens.push('w:' + w)
  if (source) tokens.push('s:' + source.toLowerCase())
  for (const c of categories || []) if (c) tokens.push('c:' + String(c).toLowerCase())

  return tokens
}

/**
 * Case-insensitive, word-boundary match of any term in `terms` against the
 * joined item text (title + summary + source + categories). Returns the list
 * of terms that matched, empty if none. Terms are matched as literal strings,
 * not regexes, so users can type "Hagen" without worrying about meta chars.
 */
export function matchTerms (item, terms) {
  if (!Array.isArray(terms) || terms.length === 0) return []
  const haystack = [item.title, item.summary, item.source, ...(item.categories || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  const matched = []
  for (const term of terms) {
    const t = String(term || '').trim().toLowerCase()
    if (!t) continue
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'u')
    if (re.test(haystack)) matched.push(term)
  }
  return matched
}

export function emptyClassifier () {
  return {
    likeDocs: 0,
    dislikeDocs: 0,
    likeTokens: {},
    dislikeTokens: {},
    likeTotal: 0,
    dislikeTotal: 0
  }
}

export function train (state, tokens, label, weight = 1) {
  const bucket = label === 'like' ? 'likeTokens' : 'dislikeTokens'
  const totalKey = label === 'like' ? 'likeTotal' : 'dislikeTotal'
  const docKey = label === 'like' ? 'likeDocs' : 'dislikeDocs'

  state[docKey] = (state[docKey] || 0) + weight
  for (const t of tokens) {
    state[bucket][t] = (state[bucket][t] || 0) + weight
    state[totalKey] = (state[totalKey] || 0) + weight
  }
}

export function totalDocs (state) {
  return (state.likeDocs || 0) + (state.dislikeDocs || 0)
}

// Log-odds P(like|tokens) / P(dislike|tokens) with add-one smoothing.
// Positive → more likely a like, negative → more likely a dislike. Returns 0
// before any training has happened.
export function scoreLogOdds (state, tokens) {
  const likeDocs = state.likeDocs || 0
  const dislikeDocs = state.dislikeDocs || 0
  if (likeDocs + dislikeDocs === 0) return 0

  const vocab = new Set([...Object.keys(state.likeTokens || {}), ...Object.keys(state.dislikeTokens || {})]).size || 1
  const likeDen = (state.likeTotal || 0) + vocab
  const dislikeDen = (state.dislikeTotal || 0) + vocab

  let logP = Math.log((likeDocs + 1) / (dislikeDocs + 1))
  for (const t of tokens) {
    const likeC = (state.likeTokens[t] || 0) + 1
    const dislikeC = (state.dislikeTokens[t] || 0) + 1
    logP += Math.log(likeC / likeDen) - Math.log(dislikeC / dislikeDen)
  }
  return logP
}

// Trim low-signal tokens to keep the synced blob small. Keep anything that
// appeared at least `minCount` times on either side.
export function trim (state, minCount = 2) {
  const keep = (bucket) => {
    const next = {}
    let total = 0
    for (const [t, c] of Object.entries(bucket)) {
      if (c >= minCount) {
        next[t] = c
        total += c
      }
    }
    return [next, total]
  }
  const [lt, ltot] = keep(state.likeTokens || {})
  const [dt, dtot] = keep(state.dislikeTokens || {})
  state.likeTokens = lt
  state.dislikeTokens = dt
  state.likeTotal = ltot
  state.dislikeTotal = dtot
}
