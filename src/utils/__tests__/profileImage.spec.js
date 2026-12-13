import { describe, expect, it } from 'vitest'

import { PROFILE_IMAGE_MAX_BYTES, validateProfileImage } from '../profileImage'

const file = (type, size = 1000) => ({ type, size })

describe('validateProfileImage', () => {
  it('JPG·PNG·WEBP 5MB 이하만 통과', () => {
    expect(validateProfileImage(file('image/jpeg'))).toBe('')
    expect(validateProfileImage(file('image/png'))).toBe('')
    expect(validateProfileImage(file('image/webp', PROFILE_IMAGE_MAX_BYTES))).toBe('')
  })

  it('다른 형식이나 큰 파일은 막는다', () => {
    expect(validateProfileImage(file('image/gif'))).not.toBe('')
    expect(validateProfileImage(file('application/pdf'))).not.toBe('')
    expect(validateProfileImage(file('image/png', PROFILE_IMAGE_MAX_BYTES + 1))).not.toBe('')
  })

  it('파일을 고르지 않았으면 오류 없음', () => {
    expect(validateProfileImage(null)).toBe('')
  })
})
