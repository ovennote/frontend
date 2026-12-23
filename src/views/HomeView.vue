<!-- 메인 홈 (OVENOTE-155). Figma: v2 · home / 메인 홈 · Desktop 1440 · Mobile 390
     - 히어로 + '오늘의 베이킹 기록하기'
     - (로그인) 요약 카드 3장: 나의 베이킹 노트 · 최근 남긴 기록 · 다음 시도 제안 — 대시보드 API(15장)
     - 차곡차곡 쌓인 베이킹 이야기 — 공개 피드 인기순 3개(10장)
     - (로그인) 맞춤 레시피 추천(OVENOTE-111) · AI에게 물어보기 FAB
     각 영역은 따로 불러오고, 하나가 실패해도 나머지는 그대로 보인다 -->
<script setup>
import { computed, onMounted, ref, watch } from 'vue'

import cookieFirstRecord from '@/assets/images/characters/cookie/first-record.png'
import cookieWriting from '@/assets/images/characters/cookie/writing.png'
import mongsilAnalyzing from '@/assets/images/characters/mongsil/analyzing.png'
import photoCookie from '@/assets/images/photo-home-cookie.jpg'
import CountUp from '@/components/common/CountUp.vue'
import LineIcon from '@/components/common/LineIcon.vue'
import BakingSurveyNudge from '@/components/profile/BakingSurveyNudge.vue'
import RecommendedRecipes from '@/components/recipe/RecommendedRecipes.vue'
import { dashboardApi } from '@/api/dashboard'
import { feedApi } from '@/api/feed'
import { useAuthStore } from '@/stores/auth'
import { STORY_COUNT, analysisAction, noteCounts, recentCard, storyCard } from '@/utils/home'

const auth = useAuthStore()

const dashboard = ref(null)
const dashboardState = ref('idle') // idle | loading | ready | error
const stories = ref([])
const storiesState = ref('loading')

const counts = computed(() => noteCounts(dashboard.value))
const recent = computed(() => recentCard(dashboard.value?.recentVersion))
const nextAction = computed(() => analysisAction(dashboard.value?.recentVersion))

async function loadDashboard() {
  if (!auth.isLoggedIn) {
    dashboard.value = null
    dashboardState.value = 'idle'
    return
  }
  dashboardState.value = 'loading'
  try {
    dashboard.value = await dashboardApi.get()
    dashboardState.value = 'ready'
  } catch {
    dashboardState.value = 'error'
  }
}

async function loadStories() {
  storiesState.value = 'loading'
  try {
    const { items } = await feedApi.list({ sort: 'popular', size: STORY_COUNT })
    stories.value = items.map(storyCard)
    storiesState.value = 'ready'
  } catch {
    stories.value = []
    storiesState.value = 'error'
  }
}

onMounted(() => {
  loadDashboard()
  loadStories()
})
// 홈에 있는 채로 로그인·로그아웃하면 요약 카드와 피드(로그인하면 내 글 제외)를 다시 불러온다
watch(
  () => auth.isLoggedIn,
  () => {
    loadDashboard()
    loadStories()
  },
)
</script>

<template>
  <main class="home">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero__inner">
        <div class="hero__copy">
          <h1 id="hero-title" class="hero__title">
            오늘의 작은 시도가,<br />
            <span class="hero__mark">나만의 레시피가</span> 되도록.
          </h1>
          <p class="hero__lead">
            <LineIcon class="hero__sparkle" name="sparkles" :size="22" />
            굽고, 기록하고, 조금씩 바꿔보세요.
          </p>
          <div class="hero__actions">
            <RouterLink class="cta" :to="{ name: 'write' }">
              오늘의 베이킹 기록하기
              <LineIcon name="arrow-right" :size="22" />
            </RouterLink>
            <RouterLink v-if="!auth.isLoggedIn" class="cta cta--surface" :to="{ name: 'signup' }">회원가입</RouterLink>
          </div>
        </div>
      </div>
      <div class="hero__visual">
        <img class="hero__photo" :src="photoCookie" alt="식힘망 위에 놓인 초코칩 쿠키" />
        <p class="hero__note" aria-hidden="true">설탕을 조금<br />줄여봤어요 ♡</p>
      </div>
    </section>

    <div class="home__body">
      <BakingSurveyNudge v-if="auth.isLoggedIn" :key="auth.user?.userId" />
      <section v-if="auth.isLoggedIn" class="summary" aria-label="나의 베이킹 요약">
        <p v-if="dashboardState === 'error'" class="status status--error summary__status" role="alert">
          <span>내 기록을 불러오지 못했어요.</span>
          <button class="retry" type="button" @click="loadDashboard">다시 시도</button>
        </p>

        <template v-else>
          <!-- 나의 베이킹 노트 -->
          <article v-reveal="0" class="card card--notes" aria-labelledby="notes-title">
            <h2 id="notes-title" class="card__head">
              <LineIcon name="book-open" :size="24" />
              나의 베이킹 노트
            </h2>
            <div class="notes">
              <dl class="notes__stats" :aria-busy="dashboardState === 'loading'">
                <div class="stat">
                  <dt class="stat__label">진행 중</dt>
                  <dd class="stat__value"><CountUp :value="counts.ing" /><span class="stat__unit">개</span></dd>
                </div>
                <div class="stat">
                  <dt class="stat__label">기록</dt>
                  <dd class="stat__value"><CountUp :value="counts.versions" /><span class="stat__unit">개</span></dd>
                </div>
              </dl>
              <img class="character" :src="cookieWriting" alt="" />
            </div>
            <RouterLink class="text-link" :to="{ name: 'lab' }">
              내 연구실로
              <LineIcon name="arrow-right" :size="18" />
            </RouterLink>
          </article>

          <!-- 최근 남긴 기록 -->
          <article v-reveal="1" class="card card--recent" aria-labelledby="recent-title">
            <h2 id="recent-title" class="card__head">
              <LineIcon name="clipboard" :size="24" />
              최근 남긴 기록
            </h2>
            <p v-if="dashboardState === 'loading'" class="status" role="status">기록을 불러오는 중이에요…</p>
            <div v-else-if="recent" class="recent">
              <img v-if="recent.photo" class="recent__photo" :src="recent.photo" alt="" />
              <div v-else class="recent__photo recent__photo--empty" aria-hidden="true">
                <LineIcon name="image" :size="32" />
              </div>
              <div class="recent__body">
                <h3 class="recent__title">
                  <RouterLink class="recent__link" :to="{ name: 'version-detail', params: { versionId: recent.versionId } }">
                    {{ recent.title }}
                  </RouterLink>
                </h3>
                <p class="recent__pills">
                  <span class="pill-tag">{{ recent.pill }}</span>
                  <span v-if="!recent.isPublic" class="private">
                    <LineIcon name="lock" :size="14" />
                    나만 보기
                  </span>
                </p>
                <dl class="recent__rows">
                  <div v-if="recent.change" class="recent__row">
                    <dt class="mini-tag">바꾼 점</dt>
                    <dd>{{ recent.change }}</dd>
                  </div>
                  <div v-if="recent.result" class="recent__row">
                    <dt class="mini-tag">결과</dt>
                    <dd>{{ recent.result }}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div v-else class="recent recent--empty">
              <img class="character" :src="cookieFirstRecord" alt="" />
              <div>
                <p class="card__text">아직 남긴 기록이 없어요.<br />오늘 구운 베이킹을 남겨 보세요.</p>
                <RouterLink class="text-link" :to="{ name: 'write' }">
                  첫 기록 남기기
                  <LineIcon name="arrow-right" :size="18" />
                </RouterLink>
              </div>
            </div>
          </article>

          <!-- 다음 시도를 함께 생각해요 -->
          <article v-reveal="2" class="card card--next" aria-labelledby="next-title">
            <h2 id="next-title" class="card__head">
              <LineIcon name="sparkles" :size="24" />
              다음 시도를 함께 생각해요
            </h2>
            <div class="next">
              <p class="card__text">남겨둔 기록에서<br />개선점을 찾아보세요.</p>
              <img class="character" :src="mongsilAnalyzing" alt="" />
            </div>
            <RouterLink class="cta cta--small" :to="nextAction.to">
              {{ nextAction.label }}
              <LineIcon name="arrow-right" :size="20" />
            </RouterLink>
          </article>
        </template>
      </section>

      <section
        v-if="storiesState !== 'ready' || stories.length"
        class="stories"
        aria-labelledby="stories-title"
      >
        <h2 id="stories-title" class="stories__title">
          <LineIcon name="chef-hat" :size="26" />
          차곡차곡 쌓인 베이킹 이야기
        </h2>
        <p v-if="storiesState === 'loading'" class="status" role="status">이야기를 불러오는 중이에요…</p>
        <p v-else-if="storiesState === 'error'" class="status status--error" role="alert">
          <span>이야기를 불러오지 못했어요.</span>
          <button class="retry" type="button" @click="loadStories">다시 시도</button>
        </p>
        <ul v-else class="stories__track">
          <li v-for="(story, i) in stories" :key="story.versionId" v-reveal="i" class="story" :class="{ 'story--featured': i === 0 }">
            <img v-if="story.photo" class="story__photo" :src="story.photo" alt="" />
            <div v-else class="story__photo story__photo--empty" aria-hidden="true">
              <LineIcon name="image" :size="32" />
            </div>
            <div class="story__body">
              <h3 class="story__title">
                <RouterLink class="story__link" :to="{ name: 'version-detail', params: { versionId: story.versionId } }">
                  {{ story.title }}
                </RouterLink>
              </h3>
              <p class="story__text">{{ story.text }}</p>
              <p class="story__foot">
                <span v-if="i === 0 && story.pill" class="pill-tag">{{ story.pill }}</span>
                <LineIcon class="story__arrow" name="arrow-right" :size="22" />
              </p>
            </div>
          </li>
        </ul>
      </section>

      <RecommendedRecipes v-if="auth.isLoggedIn" />
    </div>

    <RouterLink v-if="auth.isLoggedIn" class="fab" :to="{ name: 'ai-baking' }">
      <LineIcon name="sparkles" :size="22" />
      <span class="fab__label">AI에게 물어보기</span>
    </RouterLink>
  </main>
</template>

<style scoped>
.home {
  --hero-height: 420px;
}

/* ── 히어로: 오른쪽 사진이 왼쪽 크림색으로 스며든다 ── */
.hero {
  position: relative;
  min-height: var(--hero-height);
  overflow: hidden;
  background: var(--color-cream);
}

.hero__inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  min-height: var(--hero-height);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 48px var(--gutter);
}

.hero__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  max-width: 560px;
}

.hero__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 52px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.04em;
  color: var(--color-ink);
}

/* Figma: '나만의 레시피가' 아래 버터색 형광펜 */
.hero__mark {
  background: linear-gradient(transparent 68%, var(--color-butter) 68%, var(--color-butter) 90%, transparent 90%);
}

.hero__lead {
  position: relative;
  margin: 0;
  font-size: 19px;
  line-height: var(--leading-body);
}

.hero__sparkle {
  position: absolute;
  top: 1px;
  left: -36px;
  color: var(--color-butter);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-12);
  margin-top: 8px;
}

.hero__visual {
  position: absolute;
  inset: 0 0 0 auto;
  width: 62%;
}

.hero__photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 55%;
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 38%);
  mask-image: linear-gradient(to right, transparent 0, #000 38%);
}

/* Figma 손글씨 메모: 살짝 기운 흰 종이 + 테이프 */
.hero__note {
  position: absolute;
  right: 60px;
  bottom: 70px;
  margin: 0;
  padding: 26px 30px 22px;
  background: #fff;
  box-shadow: 0 8px 20px rgb(66 41 25 / 12%);
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-ink);
  transform: rotate(-9deg);
}

.hero__note::before {
  position: absolute;
  top: -8px;
  left: 50%;
  width: 70px;
  height: 14px;
  background: rgb(255 220 118 / 85%);
  content: '';
  transform: translateX(-50%) rotate(-3deg);
}

/* ── 버튼 모양 링크 (Figma Pill button / Butter) ── */
.cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 56px;
  padding: 0 28px;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
  transition: filter 0.15s;
}

.cta--surface {
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.cta--small {
  align-self: flex-start;
  min-height: 46px;
  padding: 0 22px;
}

.cta:hover {
  filter: brightness(0.97);
}

.cta:focus-visible,
.text-link:focus-visible,
.fab:focus-visible,
.retry:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.text-link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  min-height: var(--touch-min);
  color: var(--color-ink);
  font-size: var(--text-body);
  text-decoration: none;
}

.text-link:hover {
  text-decoration: underline;
}

/* ── 본문 ── */
.home__body {
  display: flex;
  flex-direction: column;
  gap: 48px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 40px var(--gutter) 56px;
}

.summary {
  display: grid;
  grid-template-columns: 340fr 472fr 340fr;
  gap: 24px;
}

.summary__status {
  grid-column: 1 / -1;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.card__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.card__head .line-icon {
  color: var(--color-primary);
}

.card__text {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.character {
  flex: none;
  width: 96px;
  height: 92px;
  padding: 4px;
  border-radius: var(--radius-12);
  background: var(--color-cream);
  object-fit: contain;
}

/* 나의 베이킹 노트 */
.notes {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-16);
  flex: 1;
}

.notes__stats {
  display: flex;
  margin: 0;
}

.stat {
  padding-right: 28px;
}

.stat + .stat {
  padding-left: 20px;
  border-left: 1px solid var(--color-line);
}

.stat__label {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.stat__value {
  display: inline-block;
  margin: 6px 0 0;
  padding-bottom: 4px;
  border-bottom: 4px solid var(--color-butter);
  font-size: 32px;
  font-weight: 700;
  line-height: 1.1;
}

.stat__unit {
  margin-left: 3px;
  font-size: var(--text-label);
  font-weight: 400;
}

/* 최근 남긴 기록 */
.recent {
  display: flex;
  gap: 20px;
}

.recent--empty {
  align-items: center;
}

.recent__photo {
  flex: none;
  width: 176px;
  height: 148px;
  border-radius: var(--radius-12);
  object-fit: cover;
}

.recent__photo--empty {
  display: grid;
  place-items: center;
  background: var(--color-peach);
  color: var(--color-muted);
}

.recent__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.recent__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}

.recent__link,
.story__link {
  color: inherit;
  text-decoration: none;
}

.recent__link:hover,
.story__link:hover {
  text-decoration: underline;
}

.recent__link:focus-visible,
.story__link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.recent__pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.pill-tag {
  display: inline-flex;
  align-items: center;
  padding: 3px 12px;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  font-size: var(--text-small);
  font-weight: 700;
  white-space: nowrap;
}

.private {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.recent__rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}

.recent__row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: var(--text-label);
  line-height: 1.6;
}

/* 결과 메모가 길면 두 줄까지만 (전체는 기록 상세에서) */
.recent__row dd {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.mini-tag {
  flex: none;
  padding: 1px 10px;
  border-radius: 6px;
  background: var(--color-peach);
  color: var(--color-muted);
  font-size: var(--text-small);
}

/* 다음 시도 제안 */
.next {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-16);
  flex: 1;
}

/* ── 차곡차곡 쌓인 베이킹 이야기 ── */
.stories {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.stories__title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.stories__title .line-icon {
  flex: none;
  color: var(--color-primary);
}

/* Figma: 제목 뒤로 이어지는 가는 선 */
.stories__title::after {
  flex: 1;
  height: 1px;
  margin-left: 4px;
  background: var(--color-line);
  content: '';
}

.stories__track {
  display: grid;
  grid-template-columns: 578fr 286fr 286fr;
  gap: 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.story {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.story__photo {
  display: block;
  width: 100%;
  height: 140px;
  object-fit: cover;
}

.story__photo--empty {
  display: grid;
  place-items: center;
  background: var(--color-peach);
  color: var(--color-muted);
}

.story__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 8px;
  padding: 20px;
}

.story__title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
}

/* 카드 전체를 누를 수 있게 (제목 링크를 카드 크기로 넓힌다) */
.story__link::after {
  position: absolute;
  inset: 0;
  content: '';
}

.story__text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--color-muted);
  font-size: var(--text-label);
  line-height: 1.7;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.story__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: auto 0 0;
}

.story__arrow {
  margin-left: auto;
}

.story--featured {
  flex-direction: row;
}

.story--featured .story__photo {
  flex: none;
  width: 250px;
  height: auto;
  min-height: 260px;
}

.story--featured .story__body {
  gap: 14px;
  padding: 28px 24px 24px;
}

.story--featured .story__title {
  font-size: 21px;
}

.story--featured .story__text {
  font-size: var(--text-body);
  -webkit-line-clamp: 4;
  line-clamp: 4;
}

.status {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-body);
}

.status--error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-12);
  color: var(--color-red);
}

.retry {
  min-height: var(--touch-min);
  padding: 0 18px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  cursor: pointer;
}

/* ── AI에게 물어보기 (Figma AI FAB 182×50, 모바일 Compact 56×56) ── */
.fab {
  position: fixed;
  right: 48px;
  bottom: 32px;
  z-index: 20;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 182px;
  min-height: 50px;
  padding: 0 20px;
  border-radius: var(--radius-pill);
  background: var(--color-butter);
  box-shadow: 0 6px 18px rgb(66 41 25 / 18%);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
}

.fab:hover {
  filter: brightness(0.97);
}

/* ── 태블릿: 최근 기록을 위로 넓게, 나머지 둘은 나란히 ── */
@media (max-width: 1199px) {
  .home {
    --hero-height: 380px;
  }

  .hero__title {
    font-size: 44px;
  }

  .hero__visual {
    width: 58%;
  }

  .hero__note {
    right: 32px;
    bottom: 40px;
    font-size: 22px;
  }

  .summary {
    grid-template-columns: 1fr 1fr;
  }

  .card--recent {
    grid-column: 1 / -1;
    order: -1;
  }

  .stories__track {
    grid-template-columns: 1fr 1fr;
  }

  .story--featured {
    grid-column: 1 / -1;
  }
}

/* ── 모바일 390: 글 → 사진 순서, 카드 한 줄씩, 이야기는 옆으로 넘긴다 ── */
@media (max-width: 767px) {
  .hero {
    min-height: 0;
    padding-bottom: 8px;
  }

  .hero__inner {
    min-height: 0;
    padding: 28px var(--gutter) 16px;
  }

  .hero__copy {
    flex: 1;
    align-items: stretch;
    gap: 14px;
    max-width: none;
  }

  .hero__title {
    font-size: 32px;
    letter-spacing: 0.02em;
  }

  .hero__lead {
    font-size: var(--text-body);
  }

  .hero__sparkle {
    display: none;
  }

  .hero__actions {
    flex-direction: column;
  }

  .cta {
    min-height: 52px;
  }

  .hero__visual {
    position: relative;
    width: auto;
    margin: 0 var(--gutter);
  }

  .hero__photo {
    height: 210px;
    border-radius: var(--radius-20);
    -webkit-mask-image: none;
    mask-image: none;
  }

  .hero__note {
    right: 14px;
    bottom: 16px;
    padding: 14px 16px 12px;
    font-size: 17px;
  }

  .home__body {
    gap: 40px;
    padding-top: 28px;
  }

  .summary {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .card {
    padding: 20px;
  }

  .card--recent .recent:not(.recent--empty) {
    flex-direction: column;
  }

  .recent__photo {
    width: 100%;
    height: 170px;
  }

  .character {
    width: 72px;
    height: 70px;
  }

  .cta--small {
    align-self: stretch;
  }

  .stories__title {
    font-size: 24px;
  }

  /* Figma Horizontal scroll: 카드를 옆으로 넘겨 본다 */
  .stories__track {
    display: flex;
    gap: 16px;
    margin: 0 calc(var(--gutter) * -1);
    padding: 0 var(--gutter) 8px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-padding: 0 var(--gutter);
  }

  .story,
  .story--featured {
    flex: none;
    flex-direction: column;
    width: 260px;
    scroll-snap-align: start;
  }

  .story--featured .story__photo {
    width: 100%;
    height: 140px;
    min-height: 0;
  }

  .story--featured .story__body {
    gap: 8px;
    padding: 20px;
  }

  .story--featured .story__title {
    font-size: 17px;
  }

  .story--featured .story__text {
    font-size: var(--text-label);
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .fab {
    right: 20px;
    bottom: calc(var(--tabbar-height) + 20px + env(safe-area-inset-bottom));
    min-width: 56px;
    width: 56px;
    height: 56px;
    padding: 0;
  }

  .fab__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}
</style>
