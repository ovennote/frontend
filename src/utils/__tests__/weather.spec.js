import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  GEO_OPTIONS,
  WEATHER_FAILED_MESSAGE,
  environmentNote,
  formatBaseTime,
  getPosition,
  loadCurrentWeather,
  roundCoord,
  weatherErrorMessage,
  weatherToForm,
} from '../weather'

const geoOk = (lat, lon) => ({
  getCurrentPosition: vi.fn((success) => success({ coords: { latitude: lat, longitude: lon } })),
})
const geoDenied = () => ({
  getCurrentPosition: vi.fn((success, fail) => fail({ code: 1, message: 'User denied Geolocation' })),
})

afterEach(() => {
  vi.useRealTimers()
})

describe('getPosition', () => {
  it('rounds coordinates to two decimals before sending', async () => {
    expect(roundCoord(37.566535)).toBe(37.57)
    expect(roundCoord(126.977969)).toBe(126.98)
    const geo = geoOk(37.566535, 126.977969)
    await expect(getPosition(geo)).resolves.toEqual({ lat: 37.57, lon: 126.98 })
    expect(geo.getCurrentPosition.mock.calls[0][2]).toEqual(GEO_OPTIONS)
  })

  it('returns null when denied, unsupported, or throwing', async () => {
    await expect(getPosition(geoDenied())).resolves.toBeNull()
    await expect(getPosition(undefined)).resolves.toBeNull()
    await expect(getPosition({})).resolves.toBeNull()
    const throwing = { getCurrentPosition: () => { throw new Error('insecure origin') } }
    await expect(getPosition(throwing)).resolves.toBeNull()
  })

  it('gives up when the permission prompt is left open', async () => {
    vi.useFakeTimers()
    const silent = { getCurrentPosition: vi.fn() } // 콜백이 오지 않음
    const result = getPosition(silent, { ...GEO_OPTIONS, timeout: 1000 })
    vi.advanceTimersByTime(2999)
    let settled = false
    result.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    vi.advanceTimersByTime(1)
    await expect(result).resolves.toBeNull()
  })
})

describe('loadCurrentWeather', () => {
  const reply = { temperature: 6.1, humidity: 69, baseTime: '2026-12-13T22:00+09:00', source: 'KMA' }

  it('asks the server with the browser location', async () => {
    const api = { getCurrent: vi.fn().mockResolvedValue(reply) }
    const data = await loadCurrentWeather({ api, geo: geoOk(33.4996, 126.5312) })
    expect(api.getCurrent).toHaveBeenCalledWith({ lat: 33.5, lon: 126.53 })
    expect(data).toEqual({ ...reply, usedDefaultLocation: false })
  })

  it('falls back to the server default (Seoul) without location', async () => {
    const api = { getCurrent: vi.fn().mockResolvedValue(reply) }
    const data = await loadCurrentWeather({ api, geo: geoDenied() })
    expect(api.getCurrent).toHaveBeenCalledWith({})
    expect(data.usedDefaultLocation).toBe(true)
  })

  it('passes server errors through', async () => {
    const error = { response: { status: 502, data: { code: 'WEATHER_UNAVAILABLE', message: '지금은 못 가져와요' } } }
    const api = { getCurrent: vi.fn().mockRejectedValue(error) }
    await expect(loadCurrentWeather({ api, geo: geoDenied() })).rejects.toBe(error)
    expect(weatherErrorMessage(error)).toBe('지금은 못 가져와요')
    expect(weatherErrorMessage(new Error('Network Error'))).toBe(WEATHER_FAILED_MESSAGE)
  })
})

describe('form helpers', () => {
  it('converts the reply to form fields marked as KMA', () => {
    expect(weatherToForm({ temperature: -2.5, humidity: 40 })).toEqual({
      temperature: '-2.5',
      humidity: '40',
      envSource: 'KMA',
    })
  })

  it('formats the observation time', () => {
    expect(formatBaseTime('2026-12-13T09:00+09:00')).toBe('09:00')
    expect(formatBaseTime(undefined)).toBe('')
  })

  it('explains where the values came from', () => {
    expect(environmentNote({ state: 'loading' })).toContain('불러오는 중')
    expect(environmentNote({ state: 'failed', message: '기상청 자료가 없는 위치예요.' })).toBe('기상청 자료가 없는 위치예요.')
    expect(environmentNote({ state: 'filled', envSource: 'KMA', baseTime: '22:00', usedDefaultLocation: true })).toBe(
      '자동으로 불러온 값이에요(기상청 22:00 관측, 서울 기준). 실제 환경에 맞게 수정할 수 있어요.',
    )
    // 지난 기록을 고칠 때(관측 시각 모름)
    expect(environmentNote({ state: 'idle', envSource: 'KMA' })).toBe(
      '자동으로 불러온 값이에요. 실제 환경에 맞게 수정할 수 있어요.',
    )
    // 자동 값을 사용자가 고치면 일반 안내로
    expect(environmentNote({ state: 'filled', envSource: 'USER', baseTime: '22:00' })).toContain('도움이 돼요')
  })
})
