// 대화로 기록하기 (OVENOTE-165, API 명세 14장 record-draft)
// 챗봇 대화를 저장한 뒤 새 버전 작성 화면으로 넘어가, 요약과 몽실이가 고른 '바꿔 볼 값'을 보여 준다.
// 제안은 사용자가 [적용]을 눌러야 입력칸에 들어간다.
import { VERSION_TEXT_MAX, stepLines } from '@/utils/version'

export const CHAT_MEMO_PREFIX = '몽실이와 나눈 대화: '

// 챗봇 화면 → 기록하기. 참고하던 페이지가 있으면 그 페이지의 새 버전, 없으면 페이지 고르기
export function recordRoute(pageId, sessionId) {
  const query = { chatSessionId: String(sessionId) }
  if (pageId) return { name: 'version-create', params: { pageId: String(pageId) }, query }
  return { name: 'write', query }
}

// 참고하던 페이지 없이 기록하기 → record-page 결과로 갈 곳 (OVENOTE-201, API 명세 14장 record-page)
// 페이지를 정했으면 바로 새 기록, 못 정했으면 페이지 고르기(페이지가 있을 때) 또는 메뉴만 고르는 페이지 만들기
export function recordPageRoute(result, sessionId, hasPages) {
  const query = { chatSessionId: String(sessionId) }
  if (result?.page) {
    return {
      name: 'version-create',
      params: { pageId: String(result.page.pageId) },
      query: { ...query, chatPage: result.created ? 'new' : 'continue' },
    }
  }
  const menuIds = (result?.candidates ?? []).map((m) => m.menuId).join(',')
  const withMenus = menuIds ? { ...query, menuIds } : query
  if (hasPages) return { name: 'write', query: withMenus }
  return { name: 'page-create', query: { next: 'write', ...withMenus } }
}

// 주소의 ?menuIds=4,1 → [4, 1] (대화에 나온 메뉴 후보)
export function chatMenuIdsFrom(query) {
  return String(query?.menuIds ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
}

// 기록 화면 위 안내: 대화로 페이지를 만들었는지, 있던 페이지에 이어 쓰는지
export function chatPageNotice(kind, page) {
  if (!page || !['new', 'continue'].includes(kind)) return ''
  const menu = page.menu?.name ?? ''
  return kind === 'new'
    ? `몽실이와 이야기한 ${menu} 기록을 '${page.title}' 페이지에 새로 시작해요.`
    : `몽실이와 이야기한 ${menu} 기록을 '${page.title}' 페이지에 이어서 써요.`
}

// 저장한 대화 고르기 목록 한 줄의 요약. 길면 자른다
export const CHAT_PICK_SUMMARY_MAX = 60
export function chatPickSummary(summary) {
  const text = String(summary ?? '').trim()
  return text.length <= CHAT_PICK_SUMMARY_MAX ? text : `${text.slice(0, CHAT_PICK_SUMMARY_MAX - 1)}…`
}

// 주소의 ?chatSessionId= → 숫자 또는 null
export function chatSessionIdFrom(query) {
  const id = Number(query?.chatSessionId)
  return Number.isInteger(id) && id > 0 ? id : null
}

// '추가 정보' 칸에 미리 넣을 글. 길이 제한을 넘지 않게 자른다
export function chatMemo(summary) {
  const text = String(summary ?? '').trim()
  if (!text) return ''
  const memo = `${CHAT_MEMO_PREFIX}${text}`
  return memo.length <= VERSION_TEXT_MAX ? memo : `${memo.slice(0, VERSION_TEXT_MAX - 1)}…`
}

function withUnit(value, unit) {
  if (value === null || value === undefined || value === '') return ''
  return `${value}${unit ?? ''}`
}

// 제안 한 줄: { label, before: '175℃' | '없음' | '새 재료', after: '165℃' }
export function formatSuggestion(s) {
  const before = withUnit(s.before, s.beforeUnit)
  return {
    label: s.label,
    before: before || (s.kind === 'ingredient' ? '새 재료' : '없음'),
    after: withUnit(s.after, s.unit),
  }
}

const sameNumber = (a, b) => a !== '' && a !== null && a !== undefined && Number(a) === Number(b)
const findIngredient = (form, name) => form.ingredients.findIndex((i) => i.name.trim() === name)
const isBlankRow = (row) => !row.name.trim() && !String(row.amount ?? '').trim() && !row.unit.trim()

// 이미 칸에 그 값이 들어가 있나 (적용했거나 사용자가 같은 값으로 고친 경우)
export function isSuggestionApplied(form, s) {
  if (s.kind === 'bake') {
    return s.field === 'restType' ? form.restType === s.after : sameNumber(form[s.field], s.after)
  }
  const index = findIngredient(form, s.field)
  if (index < 0) return false
  const row = form.ingredients[index]
  return sameNumber(row.amount, s.after) && row.unit.trim() === (s.unit ?? '')
}

// 제안을 입력칸에 넣는다. 바뀐 칸의 오류 키를 돌려준다(화면이 오류 문구를 지우게)
export function applySuggestion(form, s) {
  if (s.kind === 'bake') {
    form[s.field] = s.field === 'restType' ? s.after : String(s.after)
    return s.field
  }
  const row = { name: s.field, amount: String(s.after), unit: s.unit ?? '' }
  const index = findIngredient(form, s.field)
  if (index >= 0) {
    Object.assign(form.ingredients[index], { amount: row.amount, unit: row.unit })
  } else {
    const blank = form.ingredients.findIndex(isBlankRow) // 비어 있는 줄이 있으면 거기에
    if (blank >= 0) Object.assign(form.ingredients[blank], row)
    else form.ingredients.push(row)
  }
  return 'ingredients'
}

// 대화에서 고른 만드는 순서 (OVENOTE-203). 과정 칸은 한 줄에 한 단계
export const STEPS_REPLACE_CONFIRM = '지금 적힌 과정을 몽실이와 나눈 대화의 순서로 바꿀까요?'

// 과정 칸이 이미 이 순서인가 (넣었거나 같은 내용으로 적은 경우)
export function isStepsApplied(form, steps) {
  const lines = stepLines(form.steps)
  return steps.length > 0 && lines.length === steps.length && lines.every((line, i) => line === steps[i])
}

// 버튼 글자: 넣었으면 '과정에 넣음', 칸이 비었으면 '과정에 넣기', 다른 과정이 있으면 '과정 바꾸기'
export function stepsButtonLabel(form, steps) {
  if (isStepsApplied(form, steps)) return '과정에 넣음'
  return stepLines(form.steps).length ? '과정 바꾸기' : '과정에 넣기'
}

// 과정 칸에 넣는다. 이미 다른 과정이 적혀 있으면 confirm(문구)이 true일 때만. 넣었으면 true
export function applySteps(form, steps, confirm = () => true) {
  if (!steps.length || isStepsApplied(form, steps)) return false
  if (stepLines(form.steps).length && !confirm(STEPS_REPLACE_CONFIRM)) return false
  form.steps = steps.join('\n')
  return true
}

// 제안 상태 안내 한 줄
export function draftStatus({ loading, error, suggestions, baseVersionNo }) {
  if (loading) return '몽실이가 대화에서 바꿔 볼 값을 고르고 있어요…'
  if (error) return error
  if (!suggestions?.length) return '대화에서 숫자로 정한 값이 없어요. 바꾼 부분은 직접 적어 주세요.'
  const base = baseVersionNo ? `ver.${baseVersionNo}와 비교해 ` : ''
  return `${base}바꿔 볼 값을 골랐어요. [적용]을 눌러야 칸에 들어가요.`
}
