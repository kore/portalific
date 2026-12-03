// Mode resolution: pick the mode whose precondition matches the current
// context. Modes are evaluated top-down; first match wins. If none match (or
// context data is missing), fall back to the first mode.

const parseHHMM = (value) => {
  if (typeof value !== 'string') return null
  const [h, m] = value.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

const matchTime = (precondition, now) => {
  const from = parseHHMM(precondition.from)
  const to = parseHHMM(precondition.to)
  if (from === null || to === null) return false

  const days = Array.isArray(precondition.days) ? precondition.days : null
  if (days && days.length > 0 && !days.includes(now.getDay())) return false

  const minutes = now.getHours() * 60 + now.getMinutes()
  // Support windows that wrap past midnight (e.g., 22:00 → 06:00)
  if (from <= to) return minutes >= from && minutes < to
  return minutes >= from || minutes < to
}

const ipToInt = (ip) => {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return null
  }
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0
}

const matchCidr = (ip, cidr) => {
  const [base, bitsRaw] = cidr.split('/')
  const bits = Number(bitsRaw)
  if (Number.isNaN(bits) || bits < 0 || bits > 32) return false
  const baseInt = ipToInt(base)
  const ipInt = ipToInt(ip)
  if (baseInt === null || ipInt === null) return false
  if (bits === 0) return true
  const mask = (0xffffffff << (32 - bits)) >>> 0
  return (baseInt & mask) === (ipInt & mask)
}

const matchIp = (precondition, ip) => {
  if (!ip) return false
  const cidrs = Array.isArray(precondition.cidrs) ? precondition.cidrs : []
  return cidrs.some((cidr) => matchCidr(ip, cidr))
}

export const matchesPrecondition = (precondition, context) => {
  if (!precondition || !precondition.type) return false
  if (precondition.type === 'time') return matchTime(precondition, context.now ?? new Date())
  if (precondition.type === 'ip') return matchIp(precondition, context.ip)
  return false
}

// Evaluate the auto-resolution: first mode whose precondition matches wins.
// Modes without a precondition act as a catch-all fallback.
export const resolveAutoMode = (modes, context = {}) => {
  if (!Array.isArray(modes) || modes.length === 0) return null
  for (const mode of modes) {
    if (!mode.precondition) continue
    if (matchesPrecondition(mode.precondition, context)) return mode.id
  }
  const fallback = modes.find((mode) => !mode.precondition)
  return (fallback ?? modes[0]).id
}

// Given the user's activeMode selection and the mode list, return the mode
// that should actually be rendered.
export const resolveActiveMode = (modes, activeMode, context = {}) => {
  if (!Array.isArray(modes) || modes.length === 0) return null
  if (activeMode && activeMode !== 'auto') {
    const picked = modes.find((mode) => mode.id === activeMode)
    if (picked) return picked.id
  }
  return resolveAutoMode(modes, context)
}
