import { describe, expect, it } from 'vitest'

import {
  defaultPageTitle,
  formatDate,
  menuOptions,
  pageChanges,
  statusLabel,
  toCreatePayload,
  validatePageForm,
} from '../bakingPage'

describe('bakingPage utils', () => {
  it('메뉴 옵션: 첫 칸은 안내, 값은 문자열 menuId', () => {
    const options = menuOptions([
      { menuId: 1, name: '마카롱', category: '제과' },
      { menuId: 2, name: '식빵', category: '' },
    ])
    expect(options).toEqual([
      { value: '', label: '메뉴를 골라 주세요' },
      { value: '1', label: '마카롱 · 제과' },
      { value: '2', label: '식빵' },
    ])
  })

  it('기본 제목', () => {
    expect(defaultPageTitle('초코칩 쿠키')).toBe('나의 초코칩 쿠키 연구')
    expect(defaultPageTitle('')).toBe('')
  })

  it('생성 폼 검사: 메뉴·제목 필수, 길이 제한', () => {
    expect(validatePageForm({ menuId: '', title: ' ', goal: '' })).toEqual({
      menuId: '메뉴를 골라 주세요.',
      title: '페이지 제목을 입력해 주세요.',
      goal: '',
    })
    const tooLong = validatePageForm({ menuId: '1', title: 'x'.repeat(101), goal: 'y'.repeat(201) })
    expect(tooLong.title).toContain('100자')
    expect(tooLong.goal).toContain('200자')
    expect(validatePageForm({ menuId: '1', title: '도전기', goal: '' })).toEqual({ menuId: '', title: '', goal: '' })
  })

  it('생성 요청 본문: menuId 숫자, 앞뒤 공백 제거', () => {
    expect(toCreatePayload({ menuId: '3', title: ' 도전기 ', goal: ' 피에 ' })).toEqual({
      menuId: 3,
      title: '도전기',
      goal: '피에',
    })
  })

  it('생성 요청 본문: 시작할 레시피를 골랐으면 baseRecipeId(숫자)', () => {
    expect(toCreatePayload({ menuId: '3', title: '도전기', goal: '', recipeId: '17' })).toEqual({
      menuId: 3,
      title: '도전기',
      goal: '',
      baseRecipeId: 17,
    })
    expect(toCreatePayload({ menuId: '3', title: '도전기', goal: '', recipeId: '' })).not.toHaveProperty('baseRecipeId')
  })

  it('수정: 바뀐 항목만', () => {
    const page = { title: '도전기', goal: '', status: 'ing' }
    expect(pageChanges(page, { title: '도전기 ', goal: '', status: 'ing' })).toEqual({})
    expect(pageChanges(page, { title: '새 제목', goal: '피에', status: 'done' })).toEqual({
      title: '새 제목',
      goal: '피에',
      status: 'done',
    })
  })

  it('상태 이름과 날짜 표시', () => {
    expect(statusLabel('ing')).toBe('진행 중')
    expect(statusLabel('done')).toBe('완료')
    expect(formatDate('2026-12-10T10:30:00+09:00')).toMatch(/^2026\.12\.(09|10)$/)
    expect(formatDate('')).toBe('')
    expect(formatDate('not-a-date')).toBe('')
  })
})
