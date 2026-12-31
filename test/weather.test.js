import { describe, it, expect } from 'vitest'
import { forecastUrl, currentWeather } from '../modules/Weather/forecast'

describe('weather', () => {
  it('does not request a forecast for incomplete or invalid settings', () => {
    for (const lat of [undefined, '', ' ', 'abc', 91]) {
      expect(forecastUrl(lat, 0)).toBeNull()
    }
    expect(forecastUrl(0, -181)).toBeNull()
  })

  it('supports zero coordinates, negative longitude and calm or freezing weather', () => {
    const params = new URL(forecastUrl('0', '-4.2')).searchParams
    expect(params.get('latitude')).toBe('0')
    expect(params.get('longitude')).toBe('-4.2')
    const current = { temperature_2m: 0, wind_speed_10m: 0, time: '2026-12-01T10:15' }
    expect(currentWeather({ current })).toEqual({ temperature: 0, wind: 0, time: current.time })
  })

  it('rejects missing observations', () => {
    expect(() => currentWeather({ current: {} })).toThrow()
  })
})
