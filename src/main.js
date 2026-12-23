import { createApp } from 'vue'
import { createPinia } from 'pinia'

import '@/assets/styles/base.css'

import App from './App.vue'
import router from './router'
import { setAuthFailureHandler } from './api/client'
import { reveal } from './directives/reveal'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.directive('reveal', reveal)

// refresh 토큰까지 만료되면 세션을 비우고 로그인 화면으로 보낸다
setAuthFailureHandler(() => {
  useAuthStore().clearSession()
  const current = router.currentRoute.value
  if (current.name !== 'login') {
    router.push({ name: 'login', query: { redirect: current.fullPath } })
  }
})

app.mount('#app')
