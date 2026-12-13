import { createRouter, createWebHistory } from 'vue-router'

import { authGuard } from './guards'

// 인증이 필요한 화면은 meta.requiresAuth, 로그인·회원가입은 meta.guestOnly (guards.js 참고)
const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/signup',
    name: 'signup',
    component: () => import('@/views/auth/SignupView.vue'),
    meta: { guestOnly: true },
  },
  {
    // 내 정보·오븐 설정·로그아웃. Figma: v2 · profile / 내 베이킹 프로필
    path: '/profile',
    name: 'profile',
    component: () => import('@/views/profile/ProfileView.vue'),
    meta: { requiresAuth: true },
  },
  {
    // 가입 직후 오븐 정보 입력 (OVENOTE-58)
    path: '/onboarding',
    name: 'onboarding',
    component: () => import('@/views/onboarding/OnboardingView.vue'),
    meta: { requiresAuth: true },
  },
  {
    // 내 베이킹 페이지 목록. Figma: v2 · lab / 나의 연구실
    path: '/lab',
    name: 'lab',
    component: () => import('@/views/pages/LabView.vue'),
    meta: { requiresAuth: true },
  },
  {
    // Figma: v2 · newseries / 새로운 베이킹 페이지
    path: '/pages/new',
    name: 'page-create',
    component: () => import('@/views/pages/PageCreateView.vue'),
    meta: { requiresAuth: true },
  },
  {
    // 로그인 없이도 열린다(남의 페이지는 공개 버전이 있을 때만). Figma: v2 · series
    path: '/pages/:pageId(\\d+)',
    name: 'page-detail',
    component: () => import('@/views/pages/PageDetailView.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(authGuard)

export default router
