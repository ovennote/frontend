// 인증이 필요한 화면은 meta.requiresAuth, 로그인·회원가입은 meta.guestOnly (guards.js 참고)
// meta.nav: 상단 메뉴(GNB)·하단 탭바에서 불이 들어올 항목 (layout/nav.js의 key)
// meta.focus: 글쓰기 단계처럼 하단 탭바·푸터 없이 집중하는 화면 (Figma write 1~3 단계)
const ComingSoonView = () => import('@/views/ComingSoonView.vue')

export const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { nav: 'home' },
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
    meta: { requiresAuth: true, nav: 'me' },
  },
  {
    // 가입 직후 오븐 정보 입력 (OVENOTE-58)
    path: '/onboarding',
    name: 'onboarding',
    component: () => import('@/views/onboarding/OnboardingView.vue'),
    meta: { requiresAuth: true, nav: 'me' },
  },
  {
    // 내 베이킹 페이지 목록. Figma: v2 · lab / 나의 연구실
    path: '/lab',
    name: 'lab',
    component: () => import('@/views/pages/LabView.vue'),
    meta: { requiresAuth: true, nav: 'lab' },
  },
  {
    // Figma: v2 · newseries / 새로운 베이킹 페이지
    path: '/pages/new',
    name: 'page-create',
    component: () => import('@/views/pages/PageCreateView.vue'),
    meta: { requiresAuth: true, nav: 'write' },
  },
  {
    // 로그인 없이도 열린다(남의 페이지는 공개 버전이 있을 때만). Figma: v2 · series
    path: '/pages/:pageId(\\d+)',
    name: 'page-detail',
    component: () => import('@/views/pages/PageDetailView.vue'),
    meta: { nav: 'lab' },
  },

  {
    // GNB·탭바 '기록하기': 어느 페이지에 기록할지 고른다
    path: '/write',
    name: 'write',
    component: () => import('@/views/versions/WritePickView.vue'),
    meta: { requiresAuth: true, nav: 'write' },
  },
  {
    // 버전 작성 1~3단계. Figma: v2 · write1 / write2 / write (결과 남기기)
    path: '/pages/:pageId(\\d+)/versions/new',
    name: 'version-create',
    component: () => import('@/views/versions/VersionWriteView.vue'),
    meta: { requiresAuth: true, nav: 'write', focus: true },
  },
  {
    path: '/versions/:versionId(\\d+)/edit',
    name: 'version-edit',
    component: () => import('@/views/versions/VersionWriteView.vue'),
    meta: { requiresAuth: true, nav: 'lab', focus: true },
  },
  {
    // 같은 페이지의 두 버전을 나란히 비교 (OVENOTE-102). 로그인 없이도 열린다. Figma: v2 · compare
    path: '/pages/:pageId(\\d+)/compare',
    name: 'page-compare',
    component: () => import('@/views/pages/PageCompareView.vue'),
    meta: { nav: 'lab' },
  },
  {
    // 로그인 없이도 열린다(비공개는 본인만). Figma: v2 · record / v2 · request
    path: '/versions/:versionId(\\d+)',
    name: 'version-detail',
    component: () => import('@/views/versions/VersionDetailView.vue'),
    meta: { nav: 'lab' },
  },

  {
    // 내 베이킹 통계·목표 달성도·재료 배합 변화. Figma: v2 · dashboard / 꾸준히 구운 만큼, 쌓인 변화
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('@/views/dashboard/DashboardView.vue'),
    meta: { requiresAuth: true, nav: 'dashboard' },
  },
  {
    // 완성 레시피 · 북마크 (?tab=bookmarks). Figma: v2 · book / 나만의 레시피북
    path: '/recipe-book',
    name: 'recipe-book',
    component: () => import('@/views/recipeBook/RecipeBookView.vue'),
    meta: { requiresAuth: true, nav: 'dashboard' }, // 상단 메뉴 대신 대시보드에서 들어감 (OVENOTE-169)
  },

  {
    // 공개 피드. Figma: v2 · explore (로그인 없이 열림, 팔로잉 탭만 로그인 필요)
    path: '/explore',
    name: 'explore',
    component: () => import('@/views/explore/ExploreView.vue'),
    meta: { nav: 'explore', title: '레시피 탐색' },
  },
  {
    // 기본 레시피 검색(?menuId&q) · 상세. Figma에 화면이 없어 탐색·공개 레시피 형식을 따름 (OVENOTE-144)
    path: '/recipes',
    name: 'recipes',
    component: () => import('@/views/recipes/RecipeSearchView.vue'),
    meta: { nav: 'explore', title: '기본 레시피' },
  },
  {
    path: '/recipes/:recipeId(\\d+)',
    name: 'recipe-detail',
    component: () => import('@/views/recipes/RecipeDetailView.vue'),
    meta: { nav: 'explore', title: '기본 레시피' },
  },
  {
    // 남의 베이킹 프로필 (OVENOTE-57). Figma에 화면이 없어 v2 · profile '나의 베이킹' 카드 + 연구실 카드로 구성
    path: '/users/:userId(\\d+)',
    name: 'user-profile',
    component: () => import('@/views/users/UserProfileView.vue'),
    meta: { nav: 'explore', title: '베이킹 프로필' },
  },
  {
    // 베이킹 챗봇 (OVENOTE-109). Figma: v2 · chat / 몽실이와 함께 굽는 시간. ?versionId= 내 기록을 보며 이야기
    path: '/ai',
    name: 'ai-baking',
    component: () => import('@/views/chat/ChatView.vue'),
    meta: { requiresAuth: true, nav: 'ai', title: 'AI 베이킹' },
  },
  {
    // 없는 주소
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: ComingSoonView,
    meta: { title: '페이지를 찾을 수 없어요', notFound: true },
  },
]
