// 버전 나란히 비교 화면(OVENOTE-102) 로직. API 명세 9장, Figma v2 · compare
import { formatAmount, formatBake, formatEnvironment, formatRest } from './version'

// 고른 두 버전이 없거나 틀리면 가장 최근 두 버전(앞: 바로 전 버전, 뒤: 최신)
export function comparePair(versions = [], query = {}) {
  const sorted = [...versions].sort((a, b) => a.versionNo - b.versionNo)
  if (sorted.length < 2) return null
  const ids = new Set(sorted.map((v) => v.versionId))
  const base = Number(query.base)
  const target = Number(query.target)
  if (ids.has(base) && ids.has(target) && base !== target) return { base, target }
  return { base: sorted.at(-2).versionId, target: sorted.at(-1).versionId }
}

// 기준·비교 버전 select 선택지 (상대편에서 고른 버전은 뺀다)
export function versionOptions(versions = [], excludeId = null) {
  return [...versions]
    .sort((a, b) => a.versionNo - b.versionNo)
    .filter((v) => v.versionId !== excludeId)
    .map((v) => ({ value: String(v.versionId), label: `ver.${v.versionNo}${v.isPublic === false ? ' (비공개)' : ''}` }))
}

function ingredientMap(ingredients = []) {
  const map = new Map()
  for (const item of ingredients) {
    const name = String(item?.name ?? '').trim()
    if (!name) continue
    const text = formatAmount(item)
    map.set(name, map.has(name) ? `${map.get(name)} + ${text}` : text)
  }
  return map
}

const ratingText = (rating) => (rating ? `별 ${rating}개` : '별점 없음')

// 비교 표의 행. Figma 순서: 재료 → 휴지 → 오븐 → 별점(목표 달성). 기온·습도와 증상은 둘 중 하나라도 있을 때만
export function compareRows(versions = [], diffFields = []) {
  const changed = new Set(diffFields)
  const maps = versions.map((v) => ingredientMap(v.ingredients))
  const names = []
  for (const map of maps) for (const name of map.keys()) if (!names.includes(name)) names.push(name)

  const rows = names.map((name) => ({
    key: `ingredients.${name}`,
    label: name,
    values: maps.map((map) => map.get(name) ?? '없음'),
    changed: changed.has(`ingredients.${name}`),
  }))
  rows.push({
    key: 'rest',
    label: '휴지',
    values: versions.map((v) => formatRest(v.bake) || '없음'),
    changed: changed.has('bake.restMinutes') || changed.has('bake.restType'),
  })
  rows.push({
    key: 'bake',
    label: '오븐',
    values: versions.map((v) => formatBake(v.bake).replace(' · ', ' / ')),
    changed: changed.has('bake.ovenTemp') || changed.has('bake.bakeMinutes'),
  })
  if (versions.some((v) => formatEnvironment(v.environment))) {
    rows.push({
      key: 'environment',
      label: '기온·습도',
      values: versions.map((v) => formatEnvironment(v.environment) || '기록 없음'),
      changed: changed.has('environment.temperature') || changed.has('environment.humidity'),
    })
  }
  if (versions.some((v) => v.symptoms?.length)) {
    rows.push({
      key: 'symptoms',
      label: '증상',
      values: versions.map((v) => (v.symptoms ?? []).map((s) => s.name).join(', ') || '없음'),
      changed: changed.has('symptoms'),
    })
  }
  rows.push({
    key: 'rating',
    label: '별점',
    values: versions.map((v) => ratingText(v.rating)),
    changed: changed.has('rating'),
  })
  return rows
}

// 바꾼 조건(결과인 증상·별점·목표는 빼고)의 이름
const CONDITION_LABELS = {
  'bake.ovenTemp': '오븐 온도',
  'bake.bakeMinutes': '굽기 시간',
  'bake.restMinutes': '휴지 시간',
  'bake.restType': '휴지 시간',
  'environment.temperature': '기온·습도',
  'environment.humidity': '기온·습도',
  steps: '과정',
}

export function changedConditions(diffFields = []) {
  const labels = []
  for (const key of diffFields) {
    const label = key.startsWith('ingredients.') ? key.slice('ingredients.'.length) : CONDITION_LABELS[key]
    if (label && !labels.includes(label)) labels.push(label)
  }
  return labels
}

// 마지막 글자에 받침이 있는지 (한글이 아니면 받침 없음으로)
function hasFinal(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 !== 0
}
const withAnd = (word) => `${word}${hasFinal(word) ? '과' : '와'}`
const withSubject = (word) => `${word}${hasFinal(word) ? '이' : '가'}`

// Figma '변경된 값을 강조했어요' 상자의 설명. 한 번에 하나만 바꿨는지 알려 준다(AI 아님)
export function changeSummary(diffFields = []) {
  const labels = changedConditions(diffFields)
  if (!labels.length) return '두 버전의 재료와 굽기 조건이 같아요. 결과 차이는 다른 요인에서 왔을 수 있어요.'
  if (labels.length === 1) return `${labels[0]}만 바뀌어서, 결과 차이를 이 변화의 영향으로 보기 좋아요.`
  const [first, second] = labels
  const subject = labels.length > 2 ? `${withAnd(first)} ${second} 등 ${labels.length}가지가` : `${withAnd(first)} ${withSubject(second)} 함께`
  return `${subject} 바뀌어, 어느 변수의 영향인지 단정하기는 어려워요.`
}

// 별점 추이 막대 (별점 없으면 막대 없음)
export function ratingBars(ratings = [], selectedIds = []) {
  return ratings.map((r) => ({
    key: r.versionId,
    label: `ver.${r.versionNo}`,
    rating: r.rating ?? null,
    text: r.rating ? `별 ${r.rating}개` : '별점 없음',
    percent: r.rating ? (r.rating / 5) * 100 : 0,
    selected: selectedIds.includes(r.versionId),
  }))
}
