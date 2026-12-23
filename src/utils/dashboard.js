// 대시보드 화면 표시용 계산 (API 명세 15장). Figma: v2 · dashboard / 꾸준히 구운 만큼, 쌓인 변화

export const RATING_MAX = 5
// Figma 그래프: 막대 최대 높이 108px (영역 166 = 점수 22 + 간격 8 + 막대 + 간격 8 + ver 20)
export const BAR_MAX_PX = 108
export const BAR_EMPTY_PX = 8 // 별점을 안 준 버전: 자리만 보이는 얇은 막대
// Figma 배합표는 1440·390 모두 최근 두 버전만 보여 준다(ver.2 · ver.3): 이번에 무엇을 바꿨는지에 집중
export const INGREDIENT_COLUMNS = 2

const MINUS = '−' // Figma 표기: 80 g (−10 g)

// 통계 카드 4장 (OVENOTE-169 전체 현황): [{ key, label, value, note }]
export function statCards(stats, overview) {
  const s = stats ?? {}
  const o = overview ?? {}
  const pageNote = s.pageCount
    ? `진행 중 ${o.inProgressCount ?? 0} · 완료 ${o.doneCount ?? 0}`
    : '첫 베이킹 노트를 만들어 보세요'
  return [
    { key: 'pages', label: '베이킹 노트', value: s.pageCount ?? 0, note: pageNote },
    { key: 'versions', label: '누적 기록', value: s.versionCount ?? 0, note: monthNote(s) },
    {
      key: 'rating',
      label: '평균 별점',
      value: typeof o.averageRating === 'number' ? o.averageRating.toFixed(1) : '—',
      note: o.ratedCount ? `별점을 남긴 기록 ${o.ratedCount}개` : '기록에 별점을 남기면 평균이 보여요',
    },
    {
      // 극복 + 한 번에 성공 (OVENOTE-180). 서버 overcomeCount가 둘 다 센다
      key: 'overcome',
      label: '성공한 노트',
      value: s.overcomeCount ?? 0,
      note: s.firstTryCount
        ? `그중 한 번에 성공 ${s.firstTryCount}개`
        : s.overcomeCount ? '' : "결과를 '만족'으로 남기면 여기에 세져요",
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
      overcome: r.rating === RATING_MAX || r.outcome === 'success',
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

// ---- 전체 현황 (OVENOTE-169, API 명세 15장 overview) ----

export const ACTIVITY_BAR_MAX_PX = 120

// 월별 기록 막대: 가장 많이 구운 달을 최대 높이로. 0번인 달은 자리만 보이는 얇은 막대
export function activityBars(activity) {
  const rows = activity ?? []
  const max = Math.max(1, ...rows.map((r) => r.versionCount ?? 0))
  return rows.map((r) => {
    const count = r.versionCount ?? 0
    const month = Number(String(r.month).split('-')[1])
    const label = Number.isInteger(month) && month > 0 ? `${month}월` : r.month
    const average = typeof r.averageRating === 'number' ? r.averageRating.toFixed(1) : ''
    return {
      month: r.month,
      label,
      count,
      height: count ? Math.max(BAR_EMPTY_PX, Math.round((count / max) * ACTIVITY_BAR_MAX_PX)) : BAR_EMPTY_PX,
      average,
      ariaLabel: `${label} 기록 ${count}개${average ? `, 평균 별점 ${average}점` : ''}`,
    }
  })
}

// 최근 6개월 합계 문구
export function activitySummary(activity) {
  const rows = activity ?? []
  const total = rows.reduce((sum, r) => sum + (r.versionCount ?? 0), 0)
  if (!total) return '최근 6개월 동안 남긴 기록이 없어요.'
  const best = rows.reduce((a, b) => ((b.versionCount ?? 0) >= (a.versionCount ?? 0) ? b : a))
  const month = Number(String(best.month).split('-')[1])
  return `최근 6개월 동안 ${total}번 구웠어요. ${month}월에 가장 많이 구웠어요.`
}

// 이어서 구울 노트: 진행 중인 노트를 마지막으로 구운 순으로 limit개 (pages는 서버가 이미 그 순서)
export function continuePages(pages, limit = 3, now = new Date()) {
  return (pages ?? [])
    .filter((p) => p.status !== 'done')
    .slice(0, limit)
    .map((p) => ({
      pageId: p.pageId,
      title: p.title,
      menuName: p.menu?.name ?? '',
      overcome: Boolean(p.overcome),
      badge: p.overcome ? { label: p.firstTry ? '한 번에 성공' : '극복', tone: p.firstTry ? 'sage' : 'butter' } : null,
      meta: [
        p.versionCount ? `기록 ${p.versionCount}개` : '아직 기록 없음',
        Number.isInteger(p.latestRating) ? `최근 별점 ${p.latestRating}점` : '',
        daysAgo(p.lastBakedAt, now),
      ].filter(Boolean).join(' · '),
    }))
}

function daysAgo(iso, now) {
  const d = new Date(iso)
  if (!iso || Number.isNaN(d.getTime())) return ''
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(now) - start(d)) / 86400000)
  if (days <= 0) return '오늘 구움'
  if (days === 1) return '어제 구움'
  return `${days}일 전에 구움`
}

// 가로 막대 줄: 가장 큰 값을 100%로
function barRows(items, valueOf) {
  const list = items ?? []
  const max = Math.max(1, ...list.map(valueOf))
  return list.map((item) => ({ item, percent: Math.round((valueOf(item) / max) * 100) }))
}

// 자주 만난 증상: [{ key, name, menuName, count, percent, resolved, countLabel }]
export function symptomRows(symptoms) {
  return barRows(symptoms, (s) => s.count ?? 0).map(({ item, percent }) => ({
    key: item.symptomId,
    name: item.name,
    menuName: item.menuName,
    count: item.count,
    countLabel: `${item.count}번`,
    percent,
    resolved: Boolean(item.resolved),
  }))
}

// 내가 자주 바꾼 조건: 비교한 버전 쌍 중 몇 번 바꿨는지
export function changeRows(changes) {
  const compared = changes?.comparedCount ?? 0
  return barRows(changes?.items, (c) => c.count ?? 0).map(({ item, percent }) => ({
    key: item.field,
    label: item.label,
    count: item.count,
    countLabel: compared ? `${item.count}번 / ${compared}번 중` : `${item.count}번`,
    percent,
  }))
}

// '자주 바꾼 조건' 칸이 비었을 때 문구. 비교한 기록이 있으면 문구 없음 (OVENOTE-174)
export function changeHint(changes) {
  const compared = changes?.comparedCount ?? 0
  return compared ? '' : '아직 비교할 기록이 없어요.'
}

// 받은 반응 숫자 줄
export function reactionItems(reactions) {
  const r = reactions ?? {}
  return [
    { key: 'likes', label: '받은 좋아요', value: r.likesReceived ?? 0 },
    { key: 'comments', label: '받은 댓글', value: r.commentsReceived ?? 0 },
    { key: 'bookmarks', label: '내 노트를 담은 사람', value: r.bookmarksReceived ?? 0 },
    { key: 'followers', label: '팔로워', value: r.followerCount ?? 0 },
  ]
}
