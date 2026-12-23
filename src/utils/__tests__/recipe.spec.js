import { describe, expect, it } from 'vitest'

import {
  difficultyLabel,
  fromRecipe,
  parseRecipeQuery,
  recipeBakeLines,
  recipeEmptyText,
  recipeFieldHint,
  recipeMeta,
  recipeOptions,
  recipeResultsTitle,
  recipeSource,
  recipeStartNote,
  recommendReasons,
  safeSourceUrl,
  startRecipeLocation,
  toRecipeQuery,
  withPresetRecipe,
} from '../recipe'

const seed = {
  recipeId: 1,
  title: '기본 마카롱',
  servings: '꼬끄 약 20쌍',
  ovenTemp: 150,
  bakeMinutes: 14,
  ingredientCount: 4,
  stepCount: 6,
  sourceType: 'seed',
  sourceName: 'OVENOTE 제공',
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
    expect(recipeSource(seed)).toBe('OVENOTE 제공')
    expect(recipeSource(meal)).toBe('TheMealDB')
    expect(recipeSource(null)).toBe('')
  })
})

describe('recipeOptions', () => {
  it('맨 앞은 빈 노트로 시작', () => {
    expect(recipeOptions([seed, youtube])).toEqual([
      { value: '', label: '빈 노트로 시작' },
      { value: '1', label: '기본 마카롱 · OVENOTE 제공' },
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

describe('withPresetRecipe', () => {
  it('메뉴 없는 레시피만 목록 끝에 더한다', () => {
    const preset = { ...meal, menuId: null }
    expect(withPresetRecipe([seed], preset)).toEqual([seed, preset])
    expect(withPresetRecipe([seed, preset], preset)).toEqual([seed, preset])
    expect(withPresetRecipe([seed], { ...youtube, menuId: 1 })).toEqual([seed])
    expect(withPresetRecipe([seed], null)).toEqual([seed])
  })
})

describe('검색 주소', () => {
  it('menuId는 숫자만, q는 공백 정리 후 50자까지', () => {
    expect(parseRecipeQuery({ menuId: '3', q: '  버터 ' })).toEqual({ menuId: '3', q: '버터' })
    expect(parseRecipeQuery({ menuId: 'abc', q: ['x'] })).toEqual({ menuId: '', q: '' })
    expect(parseRecipeQuery({ q: 'a'.repeat(60) }).q).toHaveLength(50)
  })

  it('빈 값은 주소에 넣지 않는다', () => {
    expect(toRecipeQuery({ menuId: '', q: '  ' })).toEqual({})
    expect(toRecipeQuery({ menuId: 3, q: ' 버터 ' })).toEqual({ menuId: '3', q: '버터' })
  })
})

describe('검색 결과 문구', () => {
  it('메뉴·검색어에 맞춘 제목', () => {
    expect(recipeResultsTitle({ menuName: '', q: '' })).toBe('전체 기본 레시피')
    expect(recipeResultsTitle({ menuName: '마카롱', q: '' })).toBe('마카롱 기본 레시피')
    expect(recipeResultsTitle({ menuName: '', q: '버터' })).toBe('‘버터’ 검색 결과')
    expect(recipeResultsTitle({ menuName: '마카롱', q: '버터' })).toBe('마카롱에서 ‘버터’ 검색 결과')
  })

  it('결과가 없을 때', () => {
    expect(recipeEmptyText({ q: '버터' })).toContain('검색어')
    expect(recipeEmptyText({ menuId: '1' })).toContain('이 메뉴')
    expect(recipeEmptyText({})).toBe('기본 레시피가 아직 없어요.')
  })
})

describe('recipeBakeLines', () => {
  it('굽기와 휴지를 줄로 나눈다', () => {
    expect(recipeBakeLines({ ovenTemp: 150, bakeMinutes: 14, restMinutes: 40, restType: '건조' })).toEqual([
      '150℃ · 14분',
      '건조 40분',
    ])
  })

  it('빠진 값은 빼고, 휴지 종류가 없으면 휴지', () => {
    expect(recipeBakeLines({ ovenTemp: 180, bakeMinutes: null, restMinutes: 0, restType: null })).toEqual([
      '180℃',
      '휴지 0분',
    ])
    expect(recipeBakeLines(null)).toEqual([])
  })
})

describe('출처 링크·시작 이동', () => {
  it('http(s) 링크만 연다', () => {
    expect(safeSourceUrl('https://www.youtube.com/watch?v=1')).toBe('https://www.youtube.com/watch?v=1')
    expect(safeSourceUrl('javascript:alert(1)')).toBe('')
    expect(safeSourceUrl('')).toBe('')
  })

  it('새 페이지 만들기로 레시피 번호를 넘긴다', () => {
    expect(startRecipeLocation(youtube)).toEqual({ name: 'page-create', query: { recipeId: '7' } })
  })
})

describe('맞춤 레시피 추천 (OVENOTE-111)', () => {
  it('난이도 이름', () => {
    expect(difficultyLabel('easy')).toBe('쉬움')
    expect(difficultyLabel('normal')).toBe('보통')
    expect(difficultyLabel('hard')).toBe('어려움')
    expect(difficultyLabel('')).toBe('')
    expect(difficultyLabel(undefined)).toBe('')
  })

  it('추천 이유를 줄마다 나눈다', () => {
    expect(recommendReasons('피에 없음을 줄이는 마카로나주 연습 · 지금 실력에 맞는 보통 난이도')).toEqual([
      '피에 없음을 줄이는 마카로나주 연습',
      '지금 실력에 맞는 보통 난이도',
    ])
    expect(recommendReasons('새로 도전해 볼 쉬운 레시피')).toEqual(['새로 도전해 볼 쉬운 레시피'])
    expect(recommendReasons('')).toEqual([])
    expect(recommendReasons(null)).toEqual([])
  })
})
