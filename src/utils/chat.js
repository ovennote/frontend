// 베이킹 챗봇 화면 도우미 (OVENOTE-109, API 명세 14장)
import { recipeBakeLines } from '@/utils/recipe'

export const CHAT_CONTENT_MAX = 1000 // 서버와 같은 길이 제한

// Figma: v2 · chat 'Tags' — 누르면 입력칸에 질문 첫머리를 채운다(바로 보내지 않음)
export const QUICK_PROMPTS = [
  { label: '반죽 상태 질문', text: '지금 반죽 상태가 괜찮은지 봐 주세요. 반죽이 ' },
  { label: '지난 기록 비교', text: '지난 기록과 비교해서 이번에는 무엇을 바꾸면 좋을까요?' },
  { label: '다음 단계 확인', text: '지금 다음 단계로 넘어가도 될까요? ' },
]

export const CHAT_NOTICE = '답변은 입력한 기록을 참고한 제안입니다. 반죽과 굽는 상태를 직접 확인해 주세요.'

// SSE 글 덩어리를 이벤트로 나눈다. 아직 덜 온 마지막 덩어리는 rest로 돌려줘 다음 조각과 이어 붙인다
export function parseSse(buffer) {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n')
  const rest = blocks.pop() ?? ''
  const events = []
  for (const block of blocks) {
    let event = 'message'
    const data = []
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim()
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
    }
    if (!data.length) continue
    try {
      events.push({ event, data: JSON.parse(data.join('\n')) })
    } catch {
      // 모양이 깨진 덩어리는 건너뛴다
    }
  }
  return { events, rest }
}

// 첫 인사 (Figma 몽실이 말풍선). 기록 화면에서 열었으면 그 기록을 같이 본다고 알려 준다
export function chatGreeting(nickname, version) {
  const name = nickname ? `${nickname}님, ` : ''
  if (version) {
    return `${name}${version.pageTitle} ver.${version.versionNo} 기록을 같이 보고 있어요. 만드는 중 궁금한 걸 물어보세요.`
  }
  return `${name}오늘은 어떤 베이킹을 하고 계세요? 이전 기록과 오븐 메모를 함께 살펴볼게요.`
}

// '함께 참고하는 기록'의 버전 두 줄: ['최근 버전 ver.3', '175℃ · 12분 · 휴지 30분']
export function referenceLines(version, { picked = false } = {}) {
  if (!version) return []
  const label = `${picked ? '보고 있는 기록' : '최근 버전'} ver.${version.versionNo}`
  const bake = recipeBakeLines(version.bake).join(' · ')
  return bake ? [label, bake] : [label]
}

// '나의 오븐 메모' 줄들. 저장한 적이 없으면 빈 목록
export function ovenNoteLines(oven) {
  if (!oven?.updatedAt) return []
  const lines = []
  if (oven.ovenType) lines.push(oven.ovenType)
  const offset = Number(oven.tempOffset) || 0
  if (offset > 0) lines.push(`표기보다 ${offset}℃ 높음`)
  else if (offset < 0) lines.push(`표기보다 ${-offset}℃ 낮음`)
  else lines.push('표기 온도와 같음')
  if (oven.memo?.trim()) lines.push(oven.memo.trim())
  return lines
}

// 참고할 베이킹 페이지 선택지. 목록 밖의 페이지(예: 51번째)를 보고 있으면 맨 위에 더한다
export function pageOptions(pages, current) {
  const options = [{ value: '', label: '선택하지 않음' }]
  if (current && !pages.some((p) => p.pageId === current.pageId)) {
    options.push({ value: String(current.pageId), label: current.title })
  }
  for (const p of pages) options.push({ value: String(p.pageId), label: p.title })
  return options
}

// 보낼 수 있는 질문인지. 오류 문구 또는 ''
export function validateQuestion(text) {
  const trimmed = (text ?? '').trim()
  if (!trimmed) return '질문을 적어 주세요.'
  if (trimmed.length > CHAT_CONTENT_MAX) return `질문은 ${CHAT_CONTENT_MAX}자까지 보낼 수 있어요.`
  return ''
}

// 대화창이 맨 아래 근처인지 (OVENOTE-160). 맨 아래를 보고 있을 때만 새 글이 오면 따라 내려가고,
// 위로 올려 지난 대화를 읽는 중이면 그 자리에 둔다
export const SCROLL_STICK_GAP = 48 // px

export function isNearBottom({ scrollTop, scrollHeight, clientHeight }, gap = SCROLL_STICK_GAP) {
  return scrollHeight - scrollTop - clientHeight <= gap
}

// 대화 저장·초기화 (OVENOTE-163). 페이지를 나가면 대화는 화면에서 사라지고, 저장한 대화만 요약으로 대시보드에 남는다
export const CHAT_RESET_NOTICE = '페이지를 나가면 대화가 초기화돼요. 남기고 싶은 대화는 저장해 두세요.'
export const CHAT_LEAVE_CONFIRM = '저장하지 않은 대화는 사라져요. 그래도 나갈까요?'
export const CHAT_RESET_CONFIRM = '저장하지 않은 대화는 사라져요. 새 대화를 시작할까요?'

// 마지막으로 저장했을 때보다 화면의 대화가 늘었으면 '저장 안 됨'
// (보내다 실패한 글은 화면에서 빠지므로 개수만 비교해도 된다)
export function hasUnsavedChat(messageCount, savedMessageCount) {
  return messageCount > 0 && messageCount !== savedMessageCount
}

// 저장 버튼 옆 상태 한 줄
export function chatSaveStatus({ messageCount, savedMessageCount, saving }) {
  if (saving) return '몽실이가 대화를 요약하고 있어요…'
  if (!messageCount) return '질문을 보내면 저장할 수 있어요.'
  if (!savedMessageCount) return '아직 저장하지 않은 대화예요.'
  if (messageCount === savedMessageCount) return '저장했어요. 대시보드에서 다시 볼 수 있어요.'
  return '저장한 뒤 새로 나눈 이야기가 있어요. 다시 저장하면 요약이 바뀌어요.'
}
