import axios from 'axios'
import { API_AUTH_HEADER } from './store'

export async function fetchViaProxy (url, { signal, timeout } = {}) {
  const response = await axios.get(
    'https://local-storage-storage.io/proxy/portalific?url=' + encodeURIComponent(url),
    { headers: API_AUTH_HEADER, signal, timeout }
  )
  return response.data
}
