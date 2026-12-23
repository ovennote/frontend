import { describe, expect, it } from 'vitest'

import { DEFAULT_PAGE_SIZE, pageCount, pageWindow, parsePaging, rangeText, toPagingQuery } from '../paging'

describe('parsePaging', () => {
  it('기본은 1쪽, 30개', () => {
    expect(parsePaging({})).toEqual({ page: 1, size: 30 })
    expect(DEFAULT_PAGE_SIZE).toBe(30)
  })

  it('30·60·90만 받고 잘못된 값은 기본값', () => {
    expect(parsePaging({ page: '3', size: '60' })).toEqual({ page: 3, size: 60 })
    expect(parsePaging({ size: '90' }).size).toBe(90)
    expect(parsePaging({ page: '0', size: '50' })).toEqual({ page: 1, size: 30 })
    expect(parsePaging({ page: '-2', size: 'abc' })).toEqual({ page: 1, size: 30 })
    expect(parsePaging({ page: '2.5' }).page).toBe(1)
    expect(parsePaging({ page: ['4', '5'] }).page).toBe(4)
  })
})

describe('toPagingQuery', () => {
  it('기본값은 주소에 남기지 않는다', () => {
    expect(toPagingQuery({ page: 1, size: 30 })).toEqual({ page: undefined, size: undefined })
    expect(toPagingQuery({ page: 2, size: 90 })).toEqual({ page: '2', size: '90' })
  })
})

describe('pageCount', () => {
  it('남는 항목도 한 쪽으로 센다', () => {
    expect(pageCount(0, 30)).toBe(0)
    expect(pageCount(30, 30)).toBe(1)
    expect(pageCount(31, 30)).toBe(2)
    expect(pageCount(132, 60)).toBe(3)
  })
})

describe('pageWindow', () => {
  it('쪽이 적으면 모두 보여 준다', () => {
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('처음·끝·지금 쪽 앞뒤만 남기고 사이는 …', () => {
    expect(pageWindow(6, 20)).toEqual([1, '…', 5, 6, 7, '…', 20])
    expect(pageWindow(1, 20)).toEqual([1, 2, '…', 20])
    expect(pageWindow(20, 20)).toEqual([1, '…', 19, 20])
  })

  it('한 칸만 비면 … 대신 번호', () => {
    expect(pageWindow(4, 10)).toEqual([1, 2, 3, 4, 5, '…', 10])
    expect(pageWindow(7, 10)).toEqual([1, '…', 6, 7, 8, 9, 10])
  })

  it('쪽이 없으면 빈 줄', () => {
    expect(pageWindow(1, 0)).toEqual([])
  })
})

describe('rangeText', () => {
  it('지금 보는 범위와 전체 개수', () => {
    expect(rangeText({ page: 1, size: 30, total: 132 })).toBe('1–30 / 132개')
    expect(rangeText({ page: 5, size: 30, total: 132 })).toBe('121–132 / 132개')
    expect(rangeText({ page: 1, size: 30, total: 0 })).toBe('0개')
  })
})
