import { useEffect, useState } from 'react'
import useStore from '../../utils/store'
import { fetchViaProxy } from '../../utils/proxy'
import { forecastUrl, currentWeather } from './forecast'

export default function Weather ({ configuration }) {
  const url = forecastUrl(configuration.latitude, configuration.longitude)
  const errorKey = `weather:${url}`
  const setError = useStore(store => store.setError)
  const clearError = useStore(store => store.clearError)
  const error = useStore(store => store.errors[errorKey])
  const [reading, setReading] = useState(null)

  useEffect(() => {
    setReading(null)
    if (!url) return
    const controller = new AbortController()
    async function update () {
      try {
        const data = await fetchViaProxy(url, { signal: controller.signal, timeout: 15000 })
        if (controller.signal.aborted) return
        setReading({ url, ...currentWeather(data) })
        clearError(errorKey)
      } catch (err) {
        if (!controller.signal.aborted) setError(errorKey, err.message, 'Weather')
      }
    }
    update()
    const interval = setInterval(update, 30 * 60 * 1000)
    return () => {
      controller.abort()
      clearInterval(interval)
    }
  }, [url, errorKey, setError, clearError])

  if (!url) return <p className='weather__status'>Set valid latitude and longitude in Weather settings.</p>
  return (
    <div className='weather'>
      {reading?.url === url
        ? (
          <>
            <p>
              <span className='weather__temperature'>{reading.temperature} °C</span>
              {' · '}
              <span className='weather__wind'>Wind {reading.wind} km/h</span>
            </p>
            <time className='weather__time' dateTime={reading.time}>
              {reading.time.replace('T', ' ')} (local time at location)
            </time>
          </>
          )
        : !error && <p className='weather__status'>Loading weather…</p>}
      {error && <p className='weather__status'>Weather update failed. Retrying on the next refresh.</p>}
      <p className='weather__attribution'>
        <a href='https://open-meteo.com/' target='_blank' rel='noreferrer'>Weather data by Open-Meteo</a>
      </p>
    </div>
  )
}
