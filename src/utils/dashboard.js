// 대시보드 화면 표시용 계산 (API 명세 15장). Figma: v2 · dashboard / 꾸준히 구운 만큼, 쌓인 변화

export const RATING_MAX = 5
// Figma 그래프: 막대 최대 높이 108px (영역 166 = 점수 22 + 간격 8 + 막대 + 간격 8 + ver 20)
export const BAR_MAX_PX = 108
export const BAR_EMPTY_PX = 8 // 별점을 안 준 버전: 자리만 보이는 얇은 막대
// Figma 배합표는 1440·390 모두 최근 두 버전만 보여 준다(ver.2 · ver.3): 이번에 무엇을 바꿨는지에 집중
export const INGREDIENT_COLUMNS = 2

const MINUS = '−' // Figma 표기: 80 g (−10 g)

// 통계 카드 3장: [{ key, label, value, note }]
export function statCards(stats) {
  const s = stats ?? {}
  return [
    {
      key: 'pages',
      label: '베이킹 페이지',
      value: s.pageCount ?? 0,
      note: s.pageCount ? '나만의 레시피가 자라는 중' : '첫 베이킹 페이지를 만들어 보세요',
    },
    { key: 'versions', label: '누적 버전', value: s.versionCount ?? 0, note: monthNote(s) },
    {
      key: 'overcome',
      label: '극복 완료',
      value: s.overcomeCount ?? 0,
      note: s.overcomeCount ? '작은 변화가 만든 성공' : '별 5개를 받으면 극복이에요',
    },
  ]
}

// 이번 달과 지난달 비교 문구. Figma: "지난달보다 8번 더 구웠어요"
export function monthNote({ versionsThisMonth = 0, versionsLastMonth = 0 } = {}) {
  const diff = versionsThisMonth - versionsLastMonth
  if (diff > 0) return `지난달보다 ${diff}번 더 구웠어요`
  if (versionsThisMonth === 0) return '이번 달 첫 기록을 기다리고 있어요'
  if (diff === 0) return `지난달만큼 ${versionsThisMonth}번 구웠어요`
  return `이번 달 ${versionsThisMonth}번 구웠어요`
}

// 목표 달성도 막대: 별점 1~5 → 높이(px)
export function ratingBars(ratings) {
  return (ratings ?? []).map((r) => {
    const rated = Number.isInteger(r.rating)
    return {
      versionId: r.versionId,
      versionNo: r.versionNo,
      rating: rated ? r.rating : null,
      label: rated ? `${r.rating}점` : '—',
      height: rated ? Math.round((r.rating / RATING_MAX) * BAR_MAX_PX) : BAR_EMPTY_PX,
      overcome: r.rating === RATING_MAX,
      ariaLabel: rated ? `ver.${r.versionNo} 별점 ${r.rating}점` : `ver.${r.versionNo} 별점 없음`,
    }
  })
}

// 숫자 표기: 정수는 그대로, 소수는 둘째 자리까지 (0.30000000000000004 방지는 서버에서 하지만 한 번 더)
function formatNumber(n) {
  return String(Math.round(n * 100) / 100)
}

function withUnit(n, unit) {
  return unit ? `${formatNumber(n)} ${unit}` : formatNumber(n)
}

// 배합표 한 칸: { text, change, changed }. change는 '(−10 g)'처럼 따로 둬서 좁은 화면에서 다음 줄로 내린다
export function ingredientCell(value) {
  const plain = (text) => ({ text, change: '', changed: false })
  if (!value) return plain('—')
  const { amount, unit, delta } = value
  if (amount === null || amount === undefined) return plain(unit || '—')
  const base = withUnit(amount, unit)
  if (!delta) return plain(base)
  const sign = delta > 0 ? '+' : MINUS
  return { text: base, change: `(${sign}${withUnit(Math.abs(delta), unit)})`, changed: true }
}

// 서버 배합표 → 화면 표. 최근 버전 limit개 열만 남기고, 그 열에 하나도 없는 재료 줄은 뺀다
export function ingredientTable(changes, limit = INGREDIENT_COLUMNS) {
  const versionNos = changes?.versionNos ?? []
  const start = Math.max(0, versionNos.length - limit)
  const columns = versionNos.slice(start)
  const rows = (changes?.rows ?? [])
    .map((row) => ({ name: row.name, values: row.values.slice(start) }))
    .filter((row) => row.values.some(Boolean))
    .map((row) => ({ name: row.name, cells: row.values.map(ingredientCell) }))
  return { columns, rows, hidden: start }
}

// '저장한 몽실이 대화' 카드 줄 (OVENOTE-163, API 명세 15장 savedChats)
export function savedChatItems(savedChats) {
  return (savedChats ?? []).map((c) => ({
    sessionId: c.sessionId,
    title: (c.title ?? '').trim() || '몽실이와 나눈 대화',
    summary: (c.summary ?? '').trim(),
    versionId: c.versionId ?? null,
    meta: [savedDate(c.savedAt), `말 ${c.messageCount ?? 0}개`].filter(Boolean).join(' · '),
  }))
}

// 3개만 보여 주고 나머지는 개수만
export function savedChatMore(total, shown) {
  const rest = (total ?? 0) - (shown ?? 0)
  return rest > 0 ? `이 밖에 ${rest}개의 대화를 더 저장해 두었어요.` : ''
}

function savedDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} 저장`
}
