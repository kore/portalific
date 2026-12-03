import axios from 'axios'

// Ask local-storage-storage for the client's public IP. Endpoint is
// unauthenticated and returns { ok: true, ip: "…" }. If the call fails for
// any reason, IP-range preconditions simply never match – no external
// fallback, so the dashboard never phones a third party.
export const detectIp = async () => {
  try {
    const response = await axios.get('https://local-storage-storage.io/ip', { timeout: 2000 })
    const { ok, ip } = response?.data ?? {}
    return ok && typeof ip === 'string' ? ip : null
  } catch {
    return null
  }
}
