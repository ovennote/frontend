import client from './client'

// API 명세서 1. 인증 / 회원(/users/me/), 3. 오븐 성향 메모
export const usersApi = {
  getMe: () => client.get('/users/me/').then((r) => r.data),

  // 보낸 항목만 바뀐다 { nickname?, bio? }
  updateMe: (changes) => client.patch('/users/me/', changes).then((r) => r.data),

  uploadProfileImage: (file) => {
    const body = new FormData()
    body.append('image', file)
    return client
      .post('/users/me/profile-image/', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.profileImageUrl)
  },

  // 저장 전이면 기본값 { ovenType: '', tempOffset: 0, memo: '', updatedAt: null }
  getMyOven: () => client.get('/users/me/oven/').then((r) => r.data),

  // 전체 교체(PUT): 보내지 않은 항목은 기본값이 된다
  saveMyOven: ({ ovenType, tempOffset, memo }) =>
    client.put('/users/me/oven/', { ovenType, tempOffset, memo }).then((r) => r.data),

  // 베이킹 취향 설문(OVENOTE-190·191). 아직 안 봤으면 { experience: '', experienceLabel: '', interests: [], updatedAt: null }
  getMyBakingProfile: () => client.get('/users/me/baking-profile/').then((r) => r.data),

  // 전체 교체(PUT). 빈 값으로 보내면 '건너뜀'으로 저장돼 다시 묻지 않는다
  saveMyBakingProfile: ({ experience = '', interests = [] } = {}) =>
    client.put('/users/me/baking-profile/', { experience, interests }).then((r) => r.data),

  // 회원 탈퇴(OVENOTE-176): 본인 확인용 비밀번호를 본문에 담아 보낸다. 성공하면 204
  withdraw: (password) => client.delete('/users/me/', { data: { password } }),

  // 남의 프로필 { userId, nickname, profileImageUrl, bio, followerCount, followingCount, pageCount, isFollowing }
  getProfile: (userId) => client.get(`/users/${userId}/`).then((r) => r.data),

  // 그 사람의 베이킹 페이지 { items: [PageSummary], page, size, total } — 남에게는 공개 버전이 있는 페이지만
  listUserPages: (userId, { page = 1, size = 12 } = {}) =>
    client.get(`/users/${userId}/pages/`, { params: { page, size } }).then((r) => r.data),
}
