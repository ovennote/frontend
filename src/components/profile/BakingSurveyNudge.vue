<!-- 홈 안내 (OVENOTE-191): 베이킹 취향 설문을 한 번도 보지 않은 회원(기존 회원 포함)에게만 보인다.
     '알려 주기' → 내 베이킹 프로필의 취향 카드, '다음에' → 이 기기에서 다시 띄우지 않는다 -->
<script setup>
import { onMounted, ref } from 'vue'

import mongsilFirstRecord from '@/assets/images/characters/mongsil/first-record.png'
import { usersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import { isSurveyPending, nudgeDismissKey } from '@/utils/bakingProfile'

const auth = useAuthStore()
const show = ref(false)

function dismissed() {
  try {
    return localStorage.getItem(nudgeDismissKey(auth.user?.userId)) === '1'
  } catch {
    return false
  }
}

onMounted(async () => {
  if (dismissed()) return
  try {
    show.value = isSurveyPending(await usersApi.getMyBakingProfile())
  } catch {
    // 못 불러오면 묻지 않는다
  }
})

function later() {
  show.value = false
  try {
    localStorage.setItem(nudgeDismissKey(auth.user?.userId), '1')
  } catch {
    /* 저장 못 해도 이번엔 닫힘 */
  }
}
</script>

<template>
  <Transition name="nudge">
    <aside v-if="show" class="nudge" aria-labelledby="nudge-title">
      <img class="nudge__character" :src="mongsilFirstRecord" alt="" />
      <div class="nudge__text">
        <p id="nudge-title" class="nudge__title">어떤 베이킹을 해 왔는지 알려 주세요</p>
        <p class="nudge__lead">베이킹 경험과 관심 있는 베이킹만 고르면 돼요. 30초면 끝나요.</p>
      </div>
      <div class="nudge__actions">
        <RouterLink class="nudge__go" :to="{ name: 'profile', hash: '#baking-survey' }">알려 주기</RouterLink>
        <button class="nudge__later" type="button" @click="later">다음에</button>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.nudge {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-20);
  background: var(--color-butter);
}

.nudge__character {
  flex: none;
  width: 56px;
  height: auto;
}

.nudge__text {
  flex: 1;
  min-width: 0;
}

.nudge__title,
.nudge__lead {
  margin: 0;
  line-height: var(--leading-body);
}

.nudge__title {
  font-size: var(--text-body);
  font-weight: 700;
}

.nudge__lead {
  font-size: var(--text-small);
}

.nudge__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.nudge__go,
.nudge__later {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-min);
  padding: 0 16px;
  border-radius: var(--radius-pill);
  font: inherit;
  font-size: var(--text-label);
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.nudge__go {
  border: 1px solid var(--color-ink);
  background: var(--color-surface);
  color: var(--color-ink);
  transition: transform var(--dur-fast) var(--ease-out);
}

.nudge__go:hover {
  transform: translateY(-2px);
}

.nudge__later {
  border: 0;
  background: transparent;
  color: var(--color-ink);
}

.nudge__go:focus-visible,
.nudge__later:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.nudge-enter-active,
.nudge-leave-active {
  transition:
    opacity var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.nudge-enter-from,
.nudge-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 767px) {
  .nudge {
    flex-wrap: wrap;
  }

  .nudge__actions {
    width: 100%;
  }
}
</style>
