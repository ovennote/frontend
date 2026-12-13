import client from './client'

// API 명세서 7. 날씨 자동 입력
export const weatherApi = {
  // { temperature, humidity, baseTime, source: 'KMA' }. 위치가 없으면 서버가 기본 지역(서울)으로 조회
  getCurrent: ({ lat, lon } = {}) =>
    client
      .get('/weather/current/', { params: lat === undefined || lat === null ? {} : { lat, lon } })
      .then((r) => r.data),
}
