// 팔로우 버튼 문구. Figma: v2 · recipe 'Action / 민지의 오븐 팔로우'
export function followButton(nickname, isFollowing) {
  const name = nickname || '이 베이커'
  return isFollowing
    ? { label: '팔로잉', ariaLabel: `${name} 팔로우 취소` }
    : { label: `${name} 팔로우`, ariaLabel: `${name} 팔로우하기` }
}

// Figma: v2 · profile '팔로워 12  ·  팔로잉 18'
export function followCounts(state) {
  return `팔로워 ${state?.followerCount ?? 0}  ·  팔로잉 ${state?.followingCount ?? 0}`
}
