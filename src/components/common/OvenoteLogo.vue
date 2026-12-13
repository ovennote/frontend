<!-- Figma: OVENOTE / Oven notebook mark (Asset / Oven notebook logo) — 오븐 + 레시피 노트 + 온기.
     Figma 에셋 SVG 4조각을 디자인 코드의 위치값(40px 기준)으로 한 장에 합쳤다 -->
<script setup>
defineProps({
  size: { type: [Number, String], default: 40 },
})
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
    <rect width="40" height="40" fill="#FFF9ED" />
    <g transform="translate(9.28 1.78)" stroke="#D6A24A" stroke-width="1.4375" stroke-linecap="round">
      <path d="M1.969 4.469.719 1.969M8.844 3.219V.719M15.719 4.469l1.25-2.5" />
    </g>
    <g transform="translate(4.28 8.66)" stroke="#684526" stroke-linecap="round" stroke-linejoin="round">
      <path
        d="M3.219.719C1.552.719.719 1.76.719 3.844v14.375c0 2.083 1.041 3.125 3.125 3.125h19.375c2.083 0 3.125-1.042 3.125-3.125V3.844C26.344 1.76 25.302.719 23.219.719h-20Z"
        fill="#FFF9ED"
        stroke-width="1.4375"
      />
      <path d="M4.469 21.344v1.875M21.969 21.344v1.875" stroke-width="1.4375" />
      <path d="M5.094 5.094h9.375" stroke-width="1.25" />
      <circle cx="20.719" cy="5.094" r="1.4375" stroke-width="1.25" />
      <path
        d="M6.344 9.469c-1.25 0-1.875.625-1.875 1.875v4.375c0 1.25.625 1.875 1.875 1.875h13.75c1.25 0 1.875-.625 1.875-1.875v-4.375c0-1.25-.625-1.875-1.875-1.875H6.344Z"
        stroke-width="1.25"
      />
      <path d="M10.094 11.969h6.25" stroke-width="1.25" />
    </g>
    <g transform="translate(20.56 19.37)" stroke-linecap="round" stroke-linejoin="round">
      <path
        d="M2.563 2.5h10c1.25 0 1.875.625 1.875 1.875V15c0 1.25-.625 1.875-1.875 1.875h-10c-1.25 0-1.875-.625-1.875-1.875V4.375C.688 3.125 1.313 2.5 2.563 2.5Z"
        fill="#FFF9ED"
        stroke="#684526"
        stroke-width="1.375"
      />
      <path d="M3.813 4.375V.625M7.563 4.375V.625M11.313 4.375V.625" stroke="#684526" stroke-width="1.25" />
      <path d="M4.438 8.75h6.25M4.438 11.875h4.375" stroke="#D6A24A" stroke-width="1.25" />
    </g>
  </svg>
</template>
