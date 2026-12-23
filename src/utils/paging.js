// 탐색 목록(레시피 탐색 피드 · 기본 레시피) 페이지 번호 처리 (OVENOTE-183)
// 한 줄 3개 × 10줄 = 30개가 기본, 60·90개씩도 고를 수 있다. 서버 최대 90 (OVENOTE-182)
export const PAGE_SIZES = [30, 60, 90]
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0]

const firstValue = (v) => (Array.isArray(v) ? v[0] : v)

function positiveInt(value) {
  const text = String(firstValue(value) ?? '')
  return /^\d+$/.test(text) ? Number(text) : 0
}

// 주소(?page&size) → { page, size }. 잘못된 값은 기본값으로
export function parsePaging(query = {}) {
  const page = positiveInt(query.page)
  const size = positiveInt(query.size)
  return {
    page: page >= 1 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE,
  }
}

// { page, size } → 주소. 기본값(1쪽, 30개)은 남기지 않는다
export function toPagingQuery({ page = 1, size = DEFAULT_PAGE_SIZE } = {}) {
  return {
    page: page > 1 ? String(page) : undefined,
    size: size !== DEFAULT_PAGE_SIZE && PAGE_SIZES.includes(size) ? String(size) : undefined,
  }
}

export function pageCount(total, size) {
  if (!total || !size) return 0
  return Math.ceil(total / size)
}

// 페이지 번호 줄: 처음·끝은 늘 보이고, 지금 쪽 앞뒤 span칸. 사이가 비면 '…'
// pageWindow(6, 20) → [1, '…', 5, 6, 7, '…', 20]
export function pageWindow(current, count, span = 1) {
  if (count <= 0) return []
  const keep = new Set([1, count])
  for (let p = current - span; p <= current + span; p += 1) {
    if (p >= 1 && p <= count) keep.add(p)
  }
  // 처음·끝과 한 칸만 떨어져 있으면 '…' 대신 그 번호를 보여 준다
  if (keep.has(3)) keep.add(2)
  if (keep.has(count - 2)) keep.add(count - 1)
  const pages = [...keep].sort((a, b) => a - b)
  const out = []
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

// '31–60 / 132개'처럼 지금 보는 범위
export function rangeText({ page, size, total }) {
  if (!total) return '0개'
  const from = (page - 1) * size + 1
  const to = Math.min(page * size, total)
  return from > total ? `${total}개` : `${from}–${to} / ${total}개`
}
