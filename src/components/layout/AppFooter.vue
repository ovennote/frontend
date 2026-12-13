<!-- 푸터. Figma: 각 화면의 Footer (밝은 배경, OVENOTE · 한 줄 소개 · 약관) -->
<template>
  <footer class="footer">
    <div class="footer__inner">
      <RouterLink class="footer__brand" :to="{ name: 'home' }">OVENOTE</RouterLink>
      <p class="footer__tagline">작은 시도가 쌓이는 베이킹 노트</p>
      <!-- 약관·개인정보 처리방침 문서가 생기면 링크로 -->
      <p class="footer__links">이용약관 · 개인정보 처리방침</p>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--color-line);
  background: var(--color-surface);
}

/* Figma: 좌우 120 · 상하 24, 간격 24 / OVENOTE 19px Bold 200폭, 나머지 13px */
.footer__inner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-24);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: var(--space-24) var(--gutter);
}

.footer__brand {
  flex: 0 0 200px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.55;
  text-decoration: none;
}

.footer__tagline,
.footer__links {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.55;
}

.footer__tagline {
  flex: 1 1 auto;
}

.footer__links {
  flex: none;
  white-space: nowrap;
}

@media (max-width: 767px) {
  .footer__inner {
    flex-direction: column;
    gap: 4px;
  }

  .footer__brand {
    flex: none;
  }
}
</style>
