import { describe, expect, it } from 'vitest'

import { emptyPages, isMyProfile, pagesTitle, profileCounts, withFollowState } from '../userProfile'

const minji = {
  userId: 2,
  nickname: '민지의 오븐',
  bio: '',
  followerCount: 12,
  followingCount: 18,
  pageCount: 3,
  isFollowing: false,
}

describe('profileCounts', () => {
  it('페이지·팔로워·팔로잉 수를 Figma 형식으로 잇는다', () => {
    expect(profileCounts(minji)).toBe('베이킹 페이지 3  ·  팔로워 12  ·  팔로잉 18')
  })

  it('값이 없으면 0', () => {
    expect(profileCounts(null)).toBe('베이킹 페이지 0  ·  팔로워 0  ·  팔로잉 0')
  })
})

describe('isMyProfile', () => {
  it('로그인한 내 userId와 같을 때만 true', () => {
    expect(isMyProfile(minji, { userId: 2 })).toBe(true)
    expect(isMyProfile(minji, { userId: 1 })).toBe(false)
    expect(isMyProfile(minji, null)).toBe(false)
    expect(isMyProfile(null, { userId: 2 })).toBe(false)
  })
})

describe('pagesTitle · emptyPages', () => {
  it('내 프로필이면 "나의", 남이면 "공개한"', () => {
    expect(pagesTitle(true)).toBe('나의 베이킹 페이지')
    expect(pagesTitle(false)).toBe('공개한 베이킹 페이지')
  })

  it('남에게는 공개한 페이지가 없다고 안내한다', () => {
    expect(emptyPages(false).title).toBe('아직 공개한 베이킹 페이지가 없어요.')
    expect(emptyPages(true).title).toBe('아직 베이킹 페이지가 없어요.')
  })
})

describe('withFollowState', () => {
  it('팔로우 응답으로 상태와 수를 바꾸고 나머지는 둔다', () => {
    const next = withFollowState(minji, { isFollowing: true, followerCount: 13, followingCount: 18 })
    expect(next).toEqual({ ...minji, isFollowing: true, followerCount: 13 })
    expect(minji.isFollowing).toBe(false)
  })

  it('프로필이 없으면 그대로', () => {
    expect(withFollowState(null, { isFollowing: true })).toBeNull()
  })
})
