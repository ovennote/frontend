import { describe, expect, it } from 'vitest'

import { followButton, followCounts } from '../follow'

describe('followButton', () => {
  it('팔로우 전·후 문구', () => {
    expect(followButton('민지의 오븐', false)).toEqual({ label: '민지의 오븐 팔로우', ariaLabel: '민지의 오븐 팔로우하기' })
    expect(followButton('민지의 오븐', true)).toEqual({ label: '팔로잉', ariaLabel: '민지의 오븐 팔로우 취소' })
    expect(followButton('', false).label).toBe('이 베이커 팔로우')
  })
})

describe('followCounts', () => {
  it('수가 없으면 0', () => {
    expect(followCounts({ followerCount: 12, followingCount: 18 })).toBe('팔로워 12  ·  팔로잉 18')
    expect(followCounts(null)).toBe('팔로워 0  ·  팔로잉 0')
  })
})
