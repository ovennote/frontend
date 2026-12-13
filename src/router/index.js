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
    // 가입 직후 오븐 정보 입력. 화면은 OVENOTE-58 [FE] 온보딩에서 구현
    path: '/onboarding',
    name: 'onboarding',
    component: () => import('@/views/onboarding/OnboardingView.vue'),
    meta: { requiresAuth: true },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(authGuard)

export default router
