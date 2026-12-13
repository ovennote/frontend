// 날씨 자동 입력 (OVENOTE-73): 브라우저 위치 → GET /weather/current/ → 버전 작성 폼의 기온·습도

export const GEO_OPTIONS = {
  enableHighAccuracy: false, // GPS까지 켤 필요 없음 (기상청 격자가 5km)
  timeout: 8000,
  maximumAge: 10 * 60 * 1000,
}

export const WEATHER_FAILED_MESSAGE = '지금은 날씨 정보를 가져올 수 없어요. 기온·습도를 직접 입력해 주세요.'

// 기상청 격자가 5km라 소수 둘째 자리(약 1km)면 충분하다. 정확한 위치를 서버로 보내지 않는다
export function roundCoord(value) {
  return Math.round(value * 100) / 100
}

// 위치를 못 얻으면 null (미지원·권한 거부·시간 초과) → 서버 기본 지역으로 조회한다.
// 권한 창을 닫지 않고 그대로 두면 브라우저에 따라 콜백이 아예 오지 않아서, 따로 시간 제한을 둔다.
export function getPosition(geo = globalThis.navigator?.geolocation, options = GEO_OPTIONS) {
  if (!geo?.getCurrentPosition) return Promise.resolve(null)
  return new Promise((resolve) => {
    const guard = setTimeout(() => resolve(null), options.timeout + 2000)
    const done = (value) => {
      clearTimeout(guard)
      resolve(value)
    }
    try {
      geo.getCurrentPosition(
        (position) =>
          done({ lat: roundCoord(position.coords.latitude), lon: roundCoord(position.coords.longitude) }),
        () => done(null),
        options,
      )
    } catch {
      done(null)
    }
  })
}

export async function loadCurrentWeather({ api, geo } = {}) {
  const position = await getPosition(geo)
  const data = await api.getCurrent(position ?? {})
  return { ...data, usedDefaultLocation: !position }
}

// 서버 값 → 폼 값 (입력칸은 문자열)
export function weatherToForm(data) {
  return { temperature: String(data.temperature), humidity: String(data.humidity), envSource: 'KMA' }
}

// '2026-12-13T22:00+09:00' → '22:00'
export function formatBaseTime(iso) {
  const match = /T(\d{2}:\d{2})/.exec(iso ?? '')
  return match ? match[1] : ''
}

// 실패 이유: 서버가 준 안내(예: 기상청 자료가 없는 위치)가 있으면 그대로, 없으면 기본 문구
export function weatherErrorMessage(error) {
  return error?.response?.data?.message || WEATHER_FAILED_MESSAGE
}

// 환경 칸 아래 안내 문구. Figma write2: '자동으로 불러온 값이에요. 실제 환경에 맞게 수정할 수 있어요.'
export function environmentNote({ state, message, envSource, baseTime, usedDefaultLocation }) {
  if (state === 'loading') return '지금 있는 곳의 날씨를 불러오는 중이에요…'
  if (state === 'failed') return message || WEATHER_FAILED_MESSAGE
  if (envSource === 'KMA') {
    const detail = [baseTime && `기상청 ${baseTime} 관측`, usedDefaultLocation && '서울 기준'].filter(Boolean)
    const head = detail.length ? `자동으로 불러온 값이에요(${detail.join(', ')}).` : '자동으로 불러온 값이에요.'
    return `${head} 실제 환경에 맞게 수정할 수 있어요.`
  }
  return '기온과 습도를 남겨 두면 결과가 달라진 이유를 찾을 때 도움이 돼요.'
}
