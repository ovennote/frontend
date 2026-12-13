<script setup>
// 로그인·회원가입 왼쪽 환영 영역. Figma: Authentication / Welcome
// 사진·캐릭터 에셋은 여러 컷이 한 장에 모인 시트라, Figma 프레임과 같은 영역만 CSS로 잘라 보여준다.
import photoSheet from '@/assets/images/photo-cookie.png'
import mongsilSheet from '@/assets/images/mongsil-sprite.png'

defineProps({
  // 화면별 캐릭터 컷 (회원가입: 몽실/첫 기록). 로그인(쿠키/환영)은 OVENOTE-53에서 추가
  character: { type: String, default: 'mongsil-first' },
})

const characters = {
  'mongsil-first': { src: mongsilSheet, alt: '노트에 첫 기록을 적는 몽실이' },
}
</script>

<template>
  <section class="welcome">
    <div class="welcome__photo">
      <img :src="photoSheet" alt="종이 위에 놓인 초코칩 쿠키" />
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

/* 사진 시트(2×2)에서 오른쪽 위 쿠키 컷: 522×240 프레임에 1044px 폭, 왼쪽 -522 / 위 -54 */
.welcome__photo {
  position: relative;
  aspect-ratio: 522 / 240;
  overflow: hidden;
  border-radius: var(--radius-20);
}

.welcome__photo img {
  position: absolute;
  width: 200%;
  max-width: none;
  left: -100%;
  top: -22.5%;
}

.welcome__note {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

/* 몽실 시트(4×2)에서 '첫 기록' 컷: 96×93.33 프레임에 409.6px 폭, 왼쪽 -107.73 / 위 -29.33 */
.welcome__sticker {
  position: relative;
  flex: none;
  width: 96px;
  aspect-ratio: 96 / 93.333;
  overflow: hidden;
  border-radius: var(--radius-20);
  background: var(--color-cream);
}

.welcome__sticker img {
  position: absolute;
  width: 426.67%;
  max-width: none;
  left: -112.22%;
  top: -31.43%;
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
