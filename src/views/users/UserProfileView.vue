<!-- 남의 베이킹 프로필 (OVENOTE-57). API: GET /users/{id}/, /users/{id}/pages/
     Figma에 남의 프로필 화면이 없어 v2 · profile '나의 베이킹' 카드(캐릭터·이름·팔로워 수·버튼)와
     v2 · lab 'Cards'를 이어 붙였다. 내 프로필이면 팔로우 대신 '내 프로필 수정'을 보여 준다 -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieFirst from '@/assets/images/characters/cookie/first-record.png'
import cookieNoResults from '@/assets/images/characters/cookie/no-results.png'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import PageSummaryCard from '@/components/page/PageSummaryCard.vue'
import { followApi } from '@/api/follow'
import { usersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import { parseApiError } from '@/utils/apiErrors'
import { followButton } from '@/utils/follow'
import { emptyPages, isMyProfile, pagesTitle, profileCounts, withFollowState } from '@/utils/userProfile'

const PAGE_SIZE = 12

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const profile = ref(null)
const loading = ref(true)
const notFound = ref(false)
const loadError = ref('')

const items = ref([])
const total = ref(0)
const page = ref(1)
const loadingMore = ref(false)
const moreError = ref('')

const isMe = computed(() => isMyProfile(profile.value, auth.user))
const avatarInitial = computed(() => (profile.value?.nickname ?? '').slice(0, 1))
const empty = computed(() => emptyPages(isMe.value))
const followText = computed(() => followButton(profile.value?.nickname, profile.value?.isFollowing))

let requestNo = 0 // 다른 프로필로 바로 옮겨도 마지막 요청 결과만 남긴다

async function load(userId) {
  const no = ++requestNo
  loading.value = true
  notFound.value = false
  loadError.value = ''
  followError.value = ''
  moreError.value = ''
  try {
    const [p, list] = await Promise.all([
      usersApi.getProfile(userId),
      usersApi.listUserPages(userId, { page: 1, size: PAGE_SIZE }),
    ])
    if (no !== requestNo) return
    profile.value = p
    items.value = list.items
    total.value = list.total
    page.value = list.page
  } catch (error) {
    if (no !== requestNo) return
    profile.value = null
    if (error?.response?.status === 404) notFound.value = true
    else loadError.value = '프로필을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (no === requestNo) loading.value = false
  }
}

async function loadMore() {
  const no = requestNo
  const userId = profile.value.userId
  loadingMore.value = true
  moreError.value = ''
  try {
    const list = await usersApi.listUserPages(userId, { page: page.value + 1, size: PAGE_SIZE })
    if (no !== requestNo) return
    items.value = [...items.value, ...list.items]
    total.value = list.total
    page.value = list.page
  } catch {
    if (no === requestNo) moreError.value = '페이지를 더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    if (no === requestNo) loadingMore.value = false
  }
}

// ---- 팔로우 (OVENOTE-55와 같은 규칙: 비로그인이면 로그인으로, 확인 창 없이 바로 바뀜)
const following = ref(false)
const followError = ref('')

async function toggleFollow() {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  const no = requestNo
  const { userId, isFollowing } = profile.value
  following.value = true
  followError.value = ''
  try {
    const state = isFollowing ? await followApi.unfollow(userId) : await followApi.follow(userId)
    if (no === requestNo) profile.value = withFollowState(profile.value, state)
  } catch (error) {
    if (no === requestNo) {
      followError.value = parseApiError(error).message || '팔로우를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
    }
  } finally {
    following.value = false
  }
}

watch(() => route.params.userId, (id) => id && load(Number(id)), { immediate: true })
</script>

<template>
  <main class="page">
    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>

    <div v-else-if="notFound" class="missing">
      <img class="missing__character" :src="cookieNoResults" alt="" />
      <h1 class="missing__title">베이커를 찾을 수 없어요</h1>
      <p class="missing__lead">탈퇴했거나 없는 프로필이에요.</p>
      <PillButton variant="surface" @click="router.push({ name: 'explore' })">레시피 탐색으로</PillButton>
    </div>

    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>

    <template v-else-if="profile">
      <PageHeading
        :crumbs="[{ label: '레시피 탐색', to: { name: 'explore' } }, { label: '베이킹 프로필' }]"
        title="베이킹 프로필"
        lead="다른 오븐의 작은 시도들을 둘러봐요."
      />

      <!-- Figma: v2 · profile '나의 베이킹' 카드를 가로로 편 형태 -->
      <section class="baker" aria-labelledby="baker-name">
        <span class="baker__avatar" aria-hidden="true">
          <img v-if="profile.profileImageUrl" :src="profile.profileImageUrl" alt="" />
          <span v-else>{{ avatarInitial }}</span>
        </span>
        <div class="baker__text">
          <h2 id="baker-name" class="baker__name">{{ profile.nickname }}</h2>
          <p class="baker__bio" :class="{ 'baker__bio--empty': !profile.bio }">
            {{ profile.bio || '아직 소개를 적지 않았어요.' }}
          </p>
          <p class="baker__counts">{{ profileCounts(profile) }}</p>
        </div>
        <div class="baker__action">
          <PillButton v-if="isMe" variant="surface" :arrow="false" @click="router.push({ name: 'profile' })">
            내 프로필 수정
          </PillButton>
          <PillButton
            v-else
            :variant="profile.isFollowing ? 'surface' : 'butter'"
            :arrow="false"
            :loading="following"
            :aria-pressed="profile.isFollowing"
            :aria-label="followText.ariaLabel"
            @click="toggleFollow"
          >
            {{ followText.label }}
          </PillButton>
          <p v-if="followError" class="error" role="alert">{{ followError }}</p>
        </div>
      </section>

      <section class="pages" aria-labelledby="pages-title">
        <h2 id="pages-title" class="pages__title">{{ pagesTitle(isMe) }}</h2>

        <div v-if="!items.length" class="empty">
          <img class="empty__character" :src="cookieFirst" alt="" />
          <p class="empty__title">{{ empty.title }}</p>
          <p class="empty__lead">{{ empty.lead }}</p>
        </div>

        <template v-else>
          <ul class="cards">
            <li v-for="item in items" :key="item.pageId">
              <PageSummaryCard :item="item" />
            </li>
          </ul>
          <p v-if="moreError" class="error" role="alert">{{ moreError }}</p>
          <PillButton
            v-if="items.length < total"
            class="pages__more"
            variant="surface"
            :arrow="false"
            :loading="loadingMore"
            @click="loadMore"
          >
            더 보기
          </PillButton>
        </template>
      </section>
    </template>
  </main>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 32px;
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.baker {
  display: flex;
  align-items: center;
  gap: var(--space-24);
  padding: var(--space-24);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
}

.baker__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 88px;
  height: 88px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 50%;
  background: var(--color-peach);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 36px;
}

.baker__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.baker__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.baker__name {
  margin: 0;
  overflow-wrap: anywhere;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.baker__bio {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.baker__bio--empty {
  color: var(--color-muted);
}

.baker__counts {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-label);
  line-height: var(--leading-body);
  white-space: pre-wrap;
}

.baker__action {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex: none;
}

.pages {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
}

.pages__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  line-height: 1.25;
}

.pages__more {
  align-self: center;
}

/* 연구실과 같은 카드 격자: 3열 → 2열 → 1열 */
.cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}

.empty,
.missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px var(--space-24);
  text-align: center;
}

.empty {
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
}

.empty__character,
.missing__character {
  width: 120px;
  height: auto;
}

.empty__title,
.missing__title {
  margin: 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.missing__title {
  font-family: var(--font-display);
  font-size: 30px;
}

.empty__lead,
.missing__lead,
.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--leading-body);
}

.error {
  color: var(--color-red);
}

@media (max-width: 1199px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .baker {
    flex-wrap: wrap;
    gap: var(--space-16);
  }

  .baker__avatar {
    width: 64px;
    height: 64px;
    font-size: 28px;
  }

  .baker__name {
    font-size: 24px;
  }

  /* 버튼은 아래 줄로 내려 폭을 다 쓴다 */
  .baker__action {
    flex-basis: 100%;
    align-items: stretch;
  }

  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
