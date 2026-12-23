<!-- 숫자가 0부터 올라가며 나타난다 (OVENOTE-181). 숫자가 아니면('—' 등) 그대로 보여 준다.
     화면에 들어왔을 때 한 번만 올라가고, '동작 줄이기'면 바로 최종값 -->
<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { countText, parseCount, prefersReducedMotion } from '@/utils/motion'

const props = defineProps({
  value: { type: [Number, String], default: '' },
  duration: { type: Number, default: 900 },
})

const el = ref(null)
const shown = ref(String(props.value))
let frame = 0
let observer = null

function run() {
  const parsed = parseCount(props.value)
  cancelAnimationFrame(frame)
  if (!parsed || prefersReducedMotion() || typeof requestAnimationFrame === 'undefined') {
    shown.value = String(props.value)
    return
  }
  const start = performance.now()
  const tick = (now) => {
    const t = Math.min((now - start) / props.duration, 1)
    shown.value = countText(parsed.value, parsed.decimals, t)
    if (t < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') return run()
  shown.value = parseCount(props.value) && !prefersReducedMotion() ? countText(0, 0, 0) : String(props.value)
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer.disconnect()
      run()
    }
  })
  observer.observe(el.value)
})

// 값이 바뀌면(다시 불러옴) 새 값까지 다시 올라간다
watch(() => props.value, run)

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
})
</script>

<template>
  <!-- 화면 읽기 프로그램에는 최종값만 읽힌다 -->
  <span ref="el" :aria-label="String(value)"><span aria-hidden="true">{{ shown }}</span></span>
</template>
