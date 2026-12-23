<!-- '기록하기'(GNB·탭바) → 어느 베이킹 페이지에 기록할지 고르기.
      Figma에는 이 단계가 따로 없어 나의 연구실 카드 모양을 줄여 만들었다.
     페이지가 하나뿐이어도 새 메뉴 페이지를 만들 수 있게 바로 넘기지 않는다.
     챗봇의 '이 대화로 기록하기'에서 왔으면(?chatSessionId=) 고른 페이지의 기록 화면까지 대화를 이어 준다 (OVENOTE-165).
     OVENOTE-201: 대화가 저장됐다고 안내하고, 대화에 나온 메뉴 후보(?menuIds=)는 페이지 만들기로 넘긴다. -->
<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import cookieWriting from '@/assets/images/characters/cookie/writing.png'
import LineIcon from '@/components/common/LineIcon.vue'
import PageHeading from '@/components/common/PageHeading.vue'
import PillButton from '@/components/common/PillButton.vue'
import TagPill from '@/components/common/TagPill.vue'
import { pagesApi } from '@/api/pages'
import { formatDate, statusLabel } from '@/utils/bakingPage'
import { chatMenuIdsFrom, chatSessionIdFrom } from '@/utils/chatDraft'

const route = useRoute()
const router = useRouter()

// 챗봇에서 왔으면 다음 화면에도 대화를 넘긴다
const chatQuery = computed(() => {
  const id = chatSessionIdFrom(route.query)
  return id ? { chatSessionId: String(id) } : {}
})
// 대화에 나온 메뉴 후보는 페이지 만들기 화면에만 넘긴다 (OVENOTE-201)
const createQuery = computed(() => {
  const menuIds = chatMenuIdsFrom(route.query).join(',')
  return { ...chatQuery.value, ...(chatQuery.value.chatSessionId && menuIds ? { menuIds } : {}) }
})

const items = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    // 최근에 고친 페이지가 위로 오도록 서버 순서(최신순) 그대로. 진행 중인 페이지를 먼저 보여 준다
    const data = await pagesApi.listMyPages({ page: 1, size: 50 })
    items.value = [...data.items].sort((a, b) => Number(b.status === 'ing') - Number(a.status === 'ing'))
    total.value = data.total
  } catch {
    error.value = '페이지 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
  } finally {
    loading.value = false
  }
})

function goCreatePage() {
  router.push({ name: 'page-create', query: { next: 'write', ...createQuery.value } })
}
</script>

<template>
  <main class="page">
    <PageHeading
      :crumbs="[{ label: '나의 연구실', to: { name: 'lab' } }, { label: '기록하기' }]"
      title="어디에 기록할까요?"
    />

    <!-- 챗봇에서 왔으면 대화가 저장돼 있다고 알려 준다 (OVENOTE-201) -->
    <p v-if="chatQuery.chatSessionId" class="chat-note" role="status">
      몽실이와 나눈 대화를 저장했어요. 기록할 페이지를 고르면 대화 요약과 바꿔 볼 값을 옆에 보여 줘요.
    </p>

    <p v-if="loading" class="status" role="status">불러오는 중이에요…</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <template v-else>
      <div v-if="!items.length" class="empty">
        <img class="empty__character" :src="cookieWriting" alt="" />
        <p class="empty__title">먼저 베이킹 페이지를 만들어요</p>
        <p class="empty__lead">메뉴를 고르면 그 메뉴의 첫 번째 기록을 바로 남길 수 있어요.</p>
        <PillButton @click="goCreatePage">새 베이킹 페이지 만들기</PillButton>
      </div>

      <template v-else>
        <ul class="list">
          <li v-for="(p, i) in items" :key="p.pageId" v-reveal="i">
            <RouterLink class="item" :to="{ name: 'version-create', params: { pageId: p.pageId }, query: chatQuery }">
              <span class="item__photo">
                <img v-if="p.coverImageUrl" :src="p.coverImageUrl" alt="" />
                <span v-else aria-hidden="true">{{ p.menu.name }}</span>
              </span>
              <span class="item__body">
                <span class="item__title">{{ p.title }}</span>
                <span class="item__meta">
                  <TagPill :tone="p.status === 'done' ? 'butter' : 'sage'">{{ statusLabel(p.status) }}</TagPill>
                  기록 {{ p.versionCount }}개 · {{ formatDate(p.updatedAt) }}
                </span>
              </span>
              <span class="item__go">
                ver.{{ p.versionCount + 1 }} 쓰기 <LineIcon name="arrow-right" :size="18" />
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="total > items.length" class="status">최근 페이지 {{ items.length }}개만 보여요. 나머지는 나의 연구실에서 열어 주세요.</p>
        <button type="button" class="new" @click="goCreatePage">
          <LineIcon name="plus" :size="20" /> 새 베이킹 페이지 만들기
        </button>
      </template>
    </template>
  </main>
</template>

<style scoped>
.chat-note {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--radius-12);
  background: var(--color-sage);
  color: var(--color-ink);
  font-size: var(--text-label);
  line-height: 1.5;
}

.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 32px var(--gutter) 48px;
}

.list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 100%;
  padding: 16px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition:
    border-color var(--dur-fast),
    transform var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

.item:hover {
  border-color: var(--color-primary);
  transform: translateY(-3px);
  box-shadow: var(--shadow-lift);
}

.item:focus-visible,
.new:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.item__photo {
  display: grid;
  place-items: center;
  flex: none;
  width: 88px;
  height: 88px;
  overflow: hidden;
  border-radius: var(--radius-12);
  background: var(--color-peach);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 18px;
  color: var(--color-primary);
  text-align: center;
}

.item__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.item__title {
  overflow: hidden;
  font-size: var(--text-h3);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--color-muted);
  font-size: var(--text-small);
}

.item__go {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--color-primary);
  font-size: var(--text-label);
  font-weight: 700;
}

.new {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  padding: 0 24px;
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-cream);
  font-size: var(--text-body);
  font-weight: 700;
  cursor: pointer;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 40px 24px;
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-20);
  text-align: center;
}

.empty__character {
  width: 120px;
  height: auto;
}

.empty__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 28px;
}

.empty__lead,
.status,
.error {
  margin: 0;
  font-size: var(--text-body);
  color: var(--color-muted);
}

.error {
  color: var(--color-red);
}

@media (max-width: 1199px) {
  .list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 767px) {
  .item__go {
    display: none;
  }

  .item__photo {
    width: 64px;
    height: 64px;
  }

  .new {
    align-self: stretch;
    justify-content: center;
  }
}
</style>
