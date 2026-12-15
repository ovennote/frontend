import { describe, expect, it } from 'vitest'

import { changeSummary, changedConditions, comparePair, compareRows, ratingBars, versionOptions } from '../compare'

const versions = [
  { versionId: 30, versionNo: 3, isPublic: false },
  { versionId: 10, versionNo: 1, isPublic: true },
  { versionId: 20, versionNo: 2, isPublic: true },
]

describe('comparePair', () => {
  it('쿼리가 없거나 틀리면 최근 두 버전', () => {
    expect(comparePair(versions)).toEqual({ base: 20, target: 30 })
    expect(comparePair(versions, { base: '10', target: '10' })).toEqual({ base: 20, target: 30 })
    expect(comparePair(versions, { base: '10', target: '99' })).toEqual({ base: 20, target: 30 })
  })

  it('쿼리에 맞는 두 버전이면 그대로', () => {
    expect(comparePair(versions, { base: '30', target: '10' })).toEqual({ base: 30, target: 10 })
  })

  it('버전이 2개 미만이면 null', () => {
    expect(comparePair([versions[0]])).toBeNull()
    expect(comparePair()).toBeNull()
  })
})

describe('versionOptions', () => {
  it('버전 번호 순, 상대편 버전 제외, 비공개 표시', () => {
    expect(versionOptions(versions, 20)).toEqual([
      { value: '10', label: 'ver.1' },
      { value: '30', label: 'ver.3 (비공개)' },
    ])
  })
})

describe('compareRows', () => {
  const a = {
    ingredients: [{ name: '설탕', amount: 90, unit: 'g' }, { name: '버터', amount: 100, unit: 'g' }],
    bake: { ovenTemp: 170, bakeMinutes: 12, restMinutes: 20, restType: null },
    environment: null,
    symptoms: [],
    rating: 2,
  }
  const b = {
    ingredients: [{ name: '설탕', amount: 80, unit: 'g' }, { name: '버터', amount: 100, unit: 'g' }, { name: '소금', amount: null, unit: '' }],
    bake: { ovenTemp: 170, bakeMinutes: 12, restMinutes: 30, restType: '휴지' },
    environment: null,
    symptoms: [],
    rating: null,
  }

  it('Figma 순서로 행을 만들고 바뀐 칸을 표시한다', () => {
    const rows = compareRows([a, b], ['ingredients.설탕', 'ingredients.소금', 'bake.restMinutes', 'rating'])
    expect(rows).toEqual([
      { key: 'ingredients.설탕', label: '설탕', values: ['90g', '80g'], changed: true },
      { key: 'ingredients.버터', label: '버터', values: ['100g', '100g'], changed: false },
      { key: 'ingredients.소금', label: '소금', values: ['없음', '적당량'], changed: true },
      { key: 'rest', label: '휴지', values: ['휴지 20분', '휴지 30분'], changed: true },
      { key: 'bake', label: '오븐', values: ['170°C / 12분', '170°C / 12분'], changed: false },
      { key: 'rating', label: '별점', values: ['별 2개', '별점 없음'], changed: true },
    ])
  })

  it('기온·습도, 증상은 하나라도 있을 때만 행이 생긴다', () => {
    const withEnv = { ...b, environment: { temperature: 22, humidity: 60 }, symptoms: [{ name: '너무 퍼짐' }] }
    const keys = compareRows([a, withEnv], ['environment.temperature', 'symptoms'])
    expect(keys.find((r) => r.key === 'environment')).toEqual({
      key: 'environment', label: '기온·습도', values: ['기록 없음', '22°C · 습도 60%'], changed: true,
    })
    expect(keys.find((r) => r.key === 'symptoms').values).toEqual(['없음', '너무 퍼짐'])
  })
})

describe('changeSummary', () => {
  it('바꾼 조건 수에 따라 문장이 바뀐다(결과 칸은 세지 않음)', () => {
    expect(changedConditions(['ingredients.설탕', 'bake.restMinutes', 'bake.restType', 'rating', 'symptoms'])).toEqual([
      '설탕', '휴지 시간',
    ])
    expect(changeSummary(['rating'])).toContain('조건이 같아요')
    expect(changedConditions(['environment.temperature', 'environment.humidity'])).toEqual(['기온·습도'])
    expect(changeSummary(['bake.ovenTemp', 'rating'])).toBe('오븐 온도만 바뀌어서, 결과 차이를 이 변화의 영향으로 보기 좋아요.')
    expect(changeSummary(['ingredients.설탕', 'bake.restMinutes'])).toBe(
      '설탕과 휴지 시간이 함께 바뀌어, 어느 변수의 영향인지 단정하기는 어려워요.',
    )
    expect(changeSummary(['ingredients.버터', 'bake.ovenTemp'])).toBe(
      '버터와 오븐 온도가 함께 바뀌어, 어느 변수의 영향인지 단정하기는 어려워요.',
    )
    expect(changeSummary(['ingredients.설탕', 'ingredients.버터', 'steps'])).toBe(
      '설탕과 버터 등 3가지가 바뀌어, 어느 변수의 영향인지 단정하기는 어려워요.',
    )
  })
})

describe('ratingBars', () => {
  it('별점 비율과 고른 버전 표시', () => {
    expect(ratingBars([{ versionId: 1, versionNo: 1, rating: 2 }, { versionId: 2, versionNo: 2, rating: null }], [2])).toEqual([
      { key: 1, label: 'ver.1', rating: 2, text: '별 2개', percent: 40, selected: false },
      { key: 2, label: 'ver.2', rating: null, text: '별점 없음', percent: 0, selected: true },
    ])
  })
})
