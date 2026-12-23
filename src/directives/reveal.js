// v-reveal: 화면에 들어올 때 아래에서 살짝 떠오르며 나타난다 (OVENOTE-181)
// 값으로 목록 순서를 주면 차례로 나타난다: v-reveal="i"
// IntersectionObserver가 없거나 '동작 줄이기'를 켰으면 아무것도 하지 않는다(처음부터 보임)
import { prefersReducedMotion, staggerDelay } from '@/utils/motion'

export const reveal = {
  mounted(el, binding) {
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) return
    el.style.setProperty('--reveal-delay', `${staggerDelay(binding.value)}ms`)
    el.dataset.reveal = ''
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          el.classList.add('is-revealed')
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    observer.observe(el)
    el._revealObserver = observer
  },
  unmounted(el) {
    el._revealObserver?.disconnect()
  },
}
