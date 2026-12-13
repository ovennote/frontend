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
}
