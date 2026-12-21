import { describe, expect, it } from 'vitest'

import { routes } from '@/router/routes'

import {
  EXPLORE_SUB_ITEMS,
  NAV_ITEMS,
  TAB_ITEMS,
  WRITE_ITEM,
  activeExploreSub,
  activeNavKey,
  backCrumb,
  exploreSubLink,
} from '../nav'

const routeNames = new Set(routes.map((r) => r.name))

describe('nav', () => {
  it('메뉴·탭이 가리키는 화면이 모두 라우터에 있다', () => {
    for (const item of [...NAV_ITEMS, WRITE_ITEM, ...TAB_ITEMS]) {
      expect(routeNames.has(item.to.name), item.label).toBe(true)
    }
  })

  it('메뉴 key마다 그 메뉴에 불이 들어오는 라우트가 있다', () => {
    const navKeys = new Set(routes.map((r) => r.meta?.nav).filter(Boolean))
    for (const item of [...NAV_ITEMS, ...TAB_ITEMS]) {
      expect(navKeys.has(item.key), item.key).toBe(true)
    }
  })

  it('GNB 메뉴 순서는 Figma 그대로', () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual(['레시피 탐색', '나의 연구실', 'AI 베이킹', '대시보드', '레시피북'])
  })

  it('활성 메뉴는 meta.nav', () => {
    expect(activeNavKey({ meta: { nav: 'lab' } })).toBe('lab')
    expect(activeNavKey({ meta: {} })).toBe('')
    expect(activeNavKey(undefined)).toBe('')
  })

  it('이전 버튼은 링크가 있는 마지막 경로', () => {
    const lab = { label: '나의 연구실', to: { name: 'lab' } }
    expect(backCrumb([lab, { label: '새로운 베이킹 페이지' }])).toBe(lab)
    expect(backCrumb([{ label: 'MY LAB' }])).toBeNull()
    expect(backCrumb()).toBeNull()
  })

  it('레시피 탐색 서브 메뉴 (OVENOTE-167): 탐색 화면이면 필터는 두고 범위만 바꾼다', () => {
    expect(EXPLORE_SUB_ITEMS.map((i) => i.key)).toEqual(['all', 'following', 'recipes'])
    const onExplore = { name: 'explore', query: { type: 'following', category: '제과', menu: '3' } }
    expect(exploreSubLink('all', onExplore)).toEqual({ name: 'explore', query: { category: '제과', menu: '3' } })
    expect(exploreSubLink('following', { name: 'home', query: { x: '1' } })).toEqual({
      name: 'explore',
      query: { type: 'following' },
    })
    expect(exploreSubLink('recipes', onExplore)).toEqual({ name: 'recipes' })
    for (const key of ['all', 'following', 'recipes']) {
      expect(routeNames.has(exploreSubLink(key, onExplore).name)).toBe(true)
    }
  })

  it('서브 메뉴에서 불이 들어올 항목', () => {
    expect(activeExploreSub({ name: 'explore', query: {} })).toBe('all')
    expect(activeExploreSub({ name: 'explore', query: { type: 'following' } })).toBe('following')
    expect(activeExploreSub({ name: 'recipe-detail', query: {} })).toBe('recipes')
    expect(activeExploreSub({ name: 'home', query: {} })).toBe('')
  })
})
