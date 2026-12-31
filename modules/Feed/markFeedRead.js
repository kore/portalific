export default function markFeedRead (items, read, source = null) {
  if (source === null) {
    return items.map((item) => item.id)
  }

  const previous = new Set(Array.isArray(read) ? read : [])
  const marked = []
  for (const item of items) {
    if (previous.has(item.id) || item.source === source) {
      marked.push(item.id)
      previous.delete(item.id)
    }
  }

  // A feed may be temporarily unavailable. Keep a bounded history for
  // missing entries without dropping any read items still in the list.
  return [...Array.from(previous).slice(-256), ...marked]
}
