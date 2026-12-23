<script setup>
// 로그인·회원가입 왼쪽 환영 영역. Figma: Authentication / Welcome
// 사진은 시트에서 잘라 쓰고, 캐릭터는 배경이 투명한 개별 PNG를 사용한다.
import photoCookie from '@/assets/images/photo-cookie-single.webp'
import cookieWelcome from '@/assets/images/characters/cookie/welcome.png'
import mongsilFirstRecord from '@/assets/images/characters/mongsil/first-record.png'

defineProps({
  // 화면별 캐릭터 컷 (회원가입: 몽실/첫 기록, 로그인: 쿠키/환영)
  character: { type: String, default: 'mongsil-first' },
})

const characters = {
  'mongsil-first': { src: mongsilFirstRecord, alt: '노트에 첫 기록을 적는 몽실이' },
  'cookie-welcome': { src: cookieWelcome, alt: '손을 흔들며 반기는 쿠키' },
}
</script>

<template>
  <section class="welcome">
    <div class="welcome__photo">
      <!-- 모바일에서는 사진 칸을 숨기므로(아래 CSS) lazy로 두면 내려받지도 않는다 -->
      <img :src="photoCookie" alt="종이 위에 놓인 초코칩 쿠키" width="768" height="512" loading="lazy" decoding="async" />
    </div>
    <div class="welcome__note">
      <div class="welcome__sticker">
        <img :src="characters[character].src" :alt="characters[character].alt" />
      </div>
      <div class="welcome__copy">
        <p class="welcome__title">구울 때마다,<br />조금 더 나답게.</p>
        <p class="welcome__text">지난 기록은 여기 그대로 있어요.<br />오늘의 새로운 시도를 이어가 볼까요?</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.welcome {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: var(--space-24);
  border-radius: var(--radius-28);
}

/* 사진 시트(2×2)의 오른쪽 위 쿠키 컷만 잘라 둔 사진(OVENOTE-52·53, 2.7MB PNG → 42KB WebP).
   522×240 프레임에 가운데 맞춤 = 예전 '시트 200% 폭, 왼쪽 -100% / 위 -22.5%'와 같은 자리 */
.welcome__photo {
  position: relative;
  aspect-ratio: 522 / 240;
  overflow: hidden;
  border-radius: var(--radius-20);
}

.welcome__photo img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.welcome__note {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

/* 투명 PNG 전체를 표시해 캐릭터와 소품이 잘리지 않게 한다. */
.welcome__sticker {
  flex: none;
  width: 96px;
  aspect-ratio: 96 / 93.333;
}

.welcome__sticker img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.welcome__copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.welcome__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 34px;
  line-height: 1.25;
}

.welcome__text {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

@media (max-width: 767px) {
  .welcome {
    padding: 16px;
  }

  /* Mobile 390 프레임에는 사진이 없다 */
  .welcome__photo {
    display: none;
  }

  .welcome__sticker {
    width: 64px;
  }

  .welcome__title {
    font-size: 26px;
  }
}
</style>
