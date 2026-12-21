import { describe, expect, it } from 'vitest'

import {
  UNGROUPED,
  buildTaxonomy,
  categoryKey,
  groupKey,
  groupsIn,
  menuPath,
  menusIn,
  openKeysFor,
} from '../menuTaxonomy'

// GET /menus/는 분류표 순서로 온다
const MENUS = [
  { menuId: 4, name: '초코칩쿠키', category: '제과', group: '쿠키·구움과자' },
  { menuId: 23, name: '버터쿠키', category: '제과', group: '쿠키·구움과자' },
  { menuId: 8, name: '제누와즈', category: '제과', group: '스펀지·버터 케이크' },
  { menuId: 41, name: '기타', category: '기타', group: '기타' },
  { menuId: 16, name: '식빵', category: '제빵', group: '식빵·테이블빵' },
  { menuId: 50, name: '관리자 메뉴', category: '제빵', group: '' },
]

describe('menuTaxonomy (OVENOTE-173)', () => {
  it('대분류 › 중분류 › 메뉴로 묶고 대분류는 제과·제빵·기타 순서', () => {
    const tree = buildTaxonomy(MENUS)
    expect(tree.map((c) => [c.name, c.count])).toEqual([
      ['제과', 3],
      ['제빵', 2],
      ['기타', 1],
    ])
    expect(tree[0].groups.map((g) => [g.name, g.menus.map((m) => m.name)])).toEqual([
      ['쿠키·구움과자', ['초코칩쿠키', '버터쿠키']],
      ['스펀지·버터 케이크', ['제누와즈']],
    ])
    expect(tree[1].groups.map((g) => g.name)).toEqual(['식빵·테이블빵', UNGROUPED])
    expect(buildTaxonomy(null)).toEqual([])
  })

  it('중분류·메뉴 고르기', () => {
    expect(groupsIn(MENUS, '제과')).toEqual(['쿠키·구움과자', '스펀지·버터 케이크'])
    expect(groupsIn(MENUS, '없음')).toEqual([])
    expect(menusIn(MENUS, '제과', '쿠키·구움과자').map((m) => m.menuId)).toEqual([4, 23])
    expect(menusIn(MENUS, '')).toEqual([])
  })

  it('메뉴의 자리와 열어 둘 토글', () => {
    expect(menuPath(MENUS[1])).toBe('제과 › 쿠키·구움과자 › 버터쿠키')
    expect(menuPath(MENUS[5])).toBe(`제빵 › ${UNGROUPED} › 관리자 메뉴`)
    expect(menuPath(null)).toBe('')
    expect(openKeysFor(MENUS[1])).toEqual([categoryKey('제과'), groupKey('제과', '쿠키·구움과자')])
    expect(openKeysFor(undefined)).toEqual([])
  })
})
