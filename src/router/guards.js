import { useAuthStore } from '@/stores/auth'

// meta.requiresAuth: 로그인해야 들어갈 수 있는 화면
// meta.guestOnly: 로그인한 사람은 볼 필요 없는 화면(로그인·회원가입)
export function authGuard(to) {
  const auth = useAuthStore()

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    // 로그인 후 원래 가려던 곳으로 돌려보내기 위해 경로를 남긴다
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return { name: 'home' }
  }
  return true
}
