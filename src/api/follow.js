import client from './client'

// API 명세서 2. 팔로우
export const followApi = {
  // { isFollowing, followerCount, followingCount } — 비로그인이면 isFollowing은 false
  state: (userId) => client.get(`/users/${userId}/follow/`).then((r) => r.data),

  // 같은 모양을 돌려준다. 두 번 눌러도 에러 없이 지금 상태를 준다
  follow: (userId) => client.post(`/users/${userId}/follow/`).then((r) => r.data),
  unfollow: (userId) => client.delete(`/users/${userId}/follow/`).then((r) => r.data),

  // { items: [{ userId, nickname, profileImageUrl, isFollowing }], page, size, total }
  followers: (userId, { page = 1, size = 20 } = {}) =>
    client.get(`/users/${userId}/followers/`, { params: { page, size } }).then((r) => r.data),
  followings: (userId, { page = 1, size = 20 } = {}) =>
    client.get(`/users/${userId}/followings/`, { params: { page, size } }).then((r) => r.data),
}
