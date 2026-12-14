import { describe, expect, it } from 'vitest'

import { fromRecipe, recipeFieldHint, recipeMeta, recipeOptions, recipeSource, recipeStartNote } from '../recipe'

const seed = {
  recipeId: 1,
  title: '기본 마카롱',
  servings: '꼬끄 약 20쌍',
  ovenTemp: 150,
  bakeMinutes: 14,
  ingredientCount: 4,
  stepCount: 6,
  sourceType: 'seed',
  sourceName: '팀 직접 입력',
}
const youtube = { ...seed, recipeId: 7, title: '우유 마카롱', sourceType: 'youtube', sourceName: '한세 HANSE' }
const meal = {
  recipeId: 9,
  title: 'Lemon tart',
  servings: '',
  ovenTemp: null,
  bakeMinutes: null,
  ingredientCount: 0,
  stepCount: 3,
  sourceType: 'themealdb',
  sourceName: 'TheMealDB',
}

describe('recipeSource', () => {
  it('YouTube는 채널명까지 보여 준다', () => {
    expect(recipeSource(youtube)).toBe('YouTube · 한세 HANSE')
    expect(recipeSource(seed)).toBe('팀 직접 입력')
    expect(recipeSource(meal)).toBe('TheMealDB')
    expect(recipeSource(null)).toBe('')
  })
})

describe('recipeOptions', () => {
  it('맨 앞은 빈 노트로 시작', () => {
    expect(recipeOptions([seed, youtube])).toEqual([
      { value: '', label: '빈 노트로 시작' },
      { value: '1', label: '기본 마카롱 · 팀 직접 입력' },
      { value: '7', label: '우유 마카롱 · YouTube · 한세 HANSE' },
    ])
  })
})

describe('recipeMeta', () => {
  it('있는 값만 이어 붙인다', () => {
    expect(recipeMeta(seed)).toBe('꼬끄 약 20쌍 · 150℃ 14분 · 재료 4가지 · 과정 6단계')
    expect(recipeMeta(meal)).toBe('과정 3단계')
    expect(recipeMeta({ ...meal, ovenTemp: 180 })).toBe('180℃ · 과정 3단계')
  })
})

describe('recipeFieldHint', () => {
  it('상태별 안내', () => {
    expect(recipeFieldHint({ menuId: '' })).toContain('메뉴를 고르면')
    expect(recipeFieldHint({ menuId: '1', loading: true })).toContain('불러오는 중')
    expect(recipeFieldHint({ menuId: '1', failed: true })).toContain('불러오지 못했어요')
    expect(recipeFieldHint({ menuId: '1', count: 0 })).toContain('아직 없어요')
    expect(recipeFieldHint({ menuId: '1', count: 3 })).toContain('기본 레시피 3개')
  })
})

describe('fromRecipe', () => {
  it('재료·과정·굽기만 버전 폼 값으로 바꾼다', () => {
    const form = fromRecipe({
      ...seed,
      ingredients: [
        { name: '아몬드가루', amount: 100, unit: 'g' },
        { name: '소금', amount: null, unit: '약간' },
      ],
      steps: ['체친다', '굽는다'],
      bake: { ovenTemp: 150, bakeMinutes: 14, restMinutes: 40, restType: '건조' },
    })
    expect(form).toEqual({
      ingredients: [
        { name: '아몬드가루', amount: '100', unit: 'g' },
        { name: '소금', amount: '', unit: '약간' },
      ],
      steps: '체친다\n굽는다',
      ovenTemp: '150',
      bakeMinutes: '14',
      restType: '건조',
      restMinutes: '40',
    })
  })

  it('굽기 정보가 없으면 비워 둔다', () => {
    const form = fromRecipe({ ...meal, ingredients: [], steps: [], bake: null })
    expect(form.ingredients).toEqual([{ name: '', amount: '', unit: '' }])
    expect(form.ovenTemp).toBe('')
    expect(form.restType).toBe('')
  })
})

describe('recipeStartNote', () => {
  it('제목과 출처를 함께 적는다', () => {
    expect(recipeStartNote(youtube)).toContain('‘우유 마카롱’(YouTube · 한세 HANSE)')
    expect(recipeStartNote(null)).toBe('')
  })
})
