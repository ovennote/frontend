// 남의 베이킹 프로필 화면(OVENOTE-57) 문구. Figma v2 · profile '팔로워 12  ·  팔로잉 18' 형식을 따른다

export function profileCounts(profile) {
  return [
    `베이킹 페이지 ${profile?.pageCount ?? 0}`,
    `팔로워 ${profile?.followerCount ?? 0}`,
    `팔로잉 ${profile?.followingCount ?? 0}`,
  ].join('  ·  ')
}

export function isMyProfile(profile, me) {
  return Boolean(profile && me && profile.userId === me.userId)
}

// 닉네임을 넣으면 모바일에서 제목이 길게 꺾여서, 남에게는 '공개한'으로만 구분한다
export function pagesTitle(isMe) {
  return isMe ? '나의 베이킹 페이지' : '공개한 베이킹 페이지'
}

// 남에게는 공개 버전이 있는 페이지만 보이므로 빈 문구도 '공개한'으로 다르게 쓴다
export function emptyPages(isMe) {
  return isMe
    ? { title: '아직 베이킹 페이지가 없어요.', lead: '구워 보고 싶은 메뉴로 첫 페이지를 만들어 보세요.' }
    : { title: '아직 공개한 베이킹 페이지가 없어요.', lead: '공개한 기록이 생기면 여기에 모여요.' }
}

// 팔로우·언팔로우 응답 { isFollowing, followerCount, followingCount }을 프로필에 합친다
export function withFollowState(profile, state) {
  return profile ? { ...profile, ...state } : profile
}
