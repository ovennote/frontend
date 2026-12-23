// 움직임 계산 (OVENOTE-181). 화면 없이 시험할 수 있게 계산만 모아 둔다

// '동작 줄이기'를 켰으면 true. 브라우저가 아니면(시험 환경) false
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

// 목록 i번째 항목이 떠오르기 전에 기다릴 시간(ms). 너무 길어지지 않게 max번째부터는 같다
export function staggerDelay(index, { step = 70, max = 6 } = {}) {
  const i = Number.isInteger(index) && index > 0 ? Math.min(index, max) : 0
  return i * step
}

// 빠르게 올라가다 끝에서 천천히 멈춘다
export function easeOutCubic(t) {
  const x = Math.min(Math.max(t, 0), 1)
  return 1 - (1 - x) ** 3
}

// '3.6' → { value: 3.6, decimals: 1 }, 24 → { value: 24, decimals: 0 }. 숫자가 아니면 null ('—' 등은 그대로 보여 준다)
export function parseCount(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? { value: raw, decimals: 0 } : null
  if (typeof raw !== 'string' || !/^-?\d+(\.\d+)?$/.test(raw.trim())) return null
  const text = raw.trim()
  return { value: Number(text), decimals: text.includes('.') ? text.split('.')[1].length : 0 }
}

// 진행률 t(0~1)일 때 보여 줄 숫자 글자
export function countText(target, decimals, t) {
  return (target * easeOutCubic(t)).toFixed(decimals)
}

// 축하 조각들: 가운데에서 사방으로 흩어진다. seed가 같으면 같은 모양(시험·화면 재현용)
const BURST_COLORS = ['var(--color-butter)', 'var(--color-peach)', 'var(--color-sage)', 'var(--color-primary)']

export function burstParticles(count = 14, seed = 1) {
  let s = seed
  const rand = () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5
    const distance = 70 + rand() * 60
    return {
      key: i,
      dx: Math.round(Math.cos(angle) * distance),
      dy: Math.round(Math.sin(angle) * distance),
      rotate: Math.round(rand() * 360),
      size: 6 + Math.round(rand() * 6),
      color: BURST_COLORS[i % BURST_COLORS.length],
      round: i % 3 !== 0, // 셋 중 하나는 네모 조각
    }
  })
}
