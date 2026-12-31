export function forecastUrl (latitude, longitude) {
  const valid = (value, limit) =>
    value != null && String(value).trim() !== '' &&
    Number.isFinite(Number(value)) && Math.abs(Number(value)) <= limit
  if (!valid(latitude, 90) || !valid(longitude, 180)) return null
  const params = new URLSearchParams({
    latitude: String(Number(latitude)),
    longitude: String(Number(longitude)),
    current: 'temperature_2m,wind_speed_10m',
    timezone: 'auto'
  })
  return 'https://api.open-meteo.com/v1/forecast?' + params
}

export function currentWeather (data) {
  const { temperature_2m: temperature, wind_speed_10m: wind, time } = data?.current ?? {}
  if (!Number.isFinite(temperature) || !Number.isFinite(wind) || typeof time !== 'string' || !time.trim()) {
    throw new Error('Missing current weather')
  }
  return { temperature, wind, time }
}
