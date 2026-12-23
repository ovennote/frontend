import { describe, expect, it } from 'vitest'

import { COVER_IMAGE_MAX_BYTES, coverAction, validateCoverImage } from '../pageCover'

const file = (type, size = 100) => ({ type, size })

describe('validateCoverImage', () => {
  it('JPG·PNG 10MB 이하만 통과', () => {
    expect(validateCoverImage(null)).toBe('')
    expect(validateCoverImage(file('image/jpeg'))).toBe('')
    expect(validateCoverImage(file('image/png', COVER_IMAGE_MAX_BYTES))).toBe('')
  })

  it('다른 형식·큰 파일은 안내', () => {
    expect(validateCoverImage(file('image/webp'))).toBe('JPG, PNG 사진만 올릴 수 있어요.')
    expect(validateCoverImage(file('image/gif'))).toBe('JPG, PNG 사진만 올릴 수 있어요.')
    expect(validateCoverImage(file('image/png', COVER_IMAGE_MAX_BYTES + 1))).toBe('사진은 10MB 이하로 올려 주세요.')
  })
})

describe('coverAction', () => {
  it('새 사진을 고르면 올린다 (지우기를 눌렀어도)', () => {
    expect(coverAction({ file: {}, removed: false, hasCover: false })).toBe('upload')
    expect(coverAction({ file: {}, removed: true, hasCover: true })).toBe('upload')
  })

  it('직접 정한 커버가 있을 때만 지운다', () => {
    expect(coverAction({ file: null, removed: true, hasCover: true })).toBe('delete')
    expect(coverAction({ file: null, removed: true, hasCover: false })).toBe(null)
  })

  it('바꾼 게 없으면 아무것도 안 한다', () => {
    expect(coverAction({ file: null, removed: false, hasCover: true })).toBe(null)
  })
})
