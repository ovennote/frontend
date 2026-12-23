// 버전 AI 분석 카드(OVENOTE-91) 화면 로직. API 명세 8-1

export const MAX_ANSWER_LENGTH = 300

// 이미 분석한 글이면 서버가 409와 함께 기존 결과를 준다 → 오류가 아니라 결과로 보여 준다
export function existingAnalysisFrom(error) {
  const data = error?.response?.data
  if (error?.response?.status === 409 && data?.code === 'ANALYSIS_ALREADY_EXISTS' && data.analysis) {
    return data.analysis
  }
  return null
}

const ERROR_MESSAGES = {
  SYMPTOM_REQUIRED: '분석하려면 실패 증상 태그와 증상 설명을 먼저 적어 주세요.',
  ANALYSIS_IN_PROGRESS: '분석하고 있어요. 잠시 뒤 새로고침해 주세요.',
  LLM_ERROR: 'AI 분석에 실패했어요. 잠시 뒤 다시 시도해 주세요.',
}

export function analysisErrorMessage(error) {
  const status = error?.response?.status
  const data = error?.response?.data
  if (data?.code && ERROR_MESSAGES[data.code]) return ERROR_MESSAGES[data.code]
  if (status === 429) return '분석 요청이 너무 잦아요. 1분 뒤에 다시 시도해 주세요.'
  if (Array.isArray(data?.answers)) return '답변은 300자 이내로 적어 주세요.'
  if (data?.message) return data.message
  return 'AI 분석에 실패했어요. 잠시 뒤 다시 시도해 주세요.'
}

// 화면 상태: idle(분석 전) · loading · question(되묻기) · result. 남의 글은 결과가 있을 때만 보인다
export function panelState({ isMine, analysis, questions, loading }) {
  if (loading) return 'loading'
  if (isMine && questions?.length) return 'question'
  if (analysis) return 'result'
  return isMine ? 'idle' : 'hidden'
}

// 한 문단 (OVENOTE-171): 서버가 만든 summary(API 명세 8-1, OVENOTE-170)를 그대로 쓴다.
// 서버가 아직 summary를 주지 않으면(배포 전 등) 같은 규칙으로 화면에서 만든다 — backend ai/paragraph.py와 같은 문장 틀
const GUESS_LEAD = '기록만으로는 확실하지 않지만, '
const SENTENCE_ENDS = ['.', '!', '?', '…']

export function analysisParagraph(analysis) {
  if (!analysis) return ''
  const summary = String(analysis.summary ?? '').trim()
  if (summary) return summary
  let cause = String(analysis.cause ?? '').split(/\s+/).filter(Boolean).join(' ')
  if (!cause) return ''
  if (!SENTENCE_ENDS.some((end) => cause.endsWith(end))) cause += '.'
  if (analysis.isGuess) cause = GUESS_LEAD + cause
  const changes = (analysis.improvements ?? [])
    .map((i) => String(i ?? '').split(/\s+/).filter(Boolean).join(' ').replace(/[.。\s]+$/, ''))
    .filter(Boolean)
  let tail
  if (!changes.length) {
    tail = '다음번에는 다른 조건은 그대로 두고 한 번 더 구워 보면서 같은 결과가 나오는지 확인해 보는 걸 추천드려요!'
  } else if (changes.length === 1) {
    tail = `다음번에는 ‘${changes[0]}’, 이렇게 바꿔서 해 보는 걸 추천드려요!`
  } else {
    tail = `다음번에는 ‘${changes[0]}’부터 바꿔서 해 보고, 그래도 아쉬우면 ‘${changes[1]}’도 해 보는 걸 추천드려요!`
  }
  return `${cause} ${tail}`
}

// 답변 입력값 정리: 빈칸은 빼고, 하나도 없으면 null
export function cleanAnswers(values) {
  const answers = (values ?? []).map((v) => String(v ?? '').trim()).filter(Boolean)
  return answers.length ? answers : null
}

// 같은 실패를 극복한 남의 공개 글(OVENOTE-120). API 명세 8-1 recommendations
// 사진 소견 (OVENOTE-97): AI가 사진에서만 본 증상(photoSymptoms, 태그에 없는 메뉴 증상)과 그때 본 사진.
// 따로 보인 증상이 없으면(사진이 없거나, 이 기능 전에 한 분석이면) 칸을 숨긴다 — 사진만 다시 보여 주지 않는다(OVENOTE-174)
export const MAX_PHOTO_SYMPTOMS = 2

export function photoFinding(analysis) {
  const seen = new Set()
  const symptoms = []
  for (const raw of analysis?.photoSymptoms ?? []) {
    const name = String(raw ?? '').trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    symptoms.push(name)
  }
  if (!symptoms.length) return null
  const photos = (analysis.photos ?? []).filter((p) => p?.url).slice(0, 2)
  return { symptoms: symptoms.slice(0, MAX_PHOTO_SYMPTOMS), photos }
}

export const MAX_RECOMMENDATIONS = 3

// 서버 항목 → 카드. 링크할 수 없는 항목은 빼고, 극복 버전이 비슷한 버전 자신이면 링크를 하나만 둔다
export function recommendationCards(analysis) {
  const items = Array.isArray(analysis?.recommendations) ? analysis.recommendations : []
  return items
    .filter((item) => Number.isInteger(item?.versionId))
    .slice(0, MAX_RECOMMENDATIONS)
    .map((item) => {
      const solvedId = Number.isInteger(item.solvedInVersionId) ? item.solvedInVersionId : null
      return {
        key: item.versionId,
        title: item.pageTitle || '제목 없는 기록',
        versionLabel: Number.isInteger(item.versionNo) ? `ver.${item.versionNo}` : '',
        menuName: item.menuName || '',
        author: item.authorNickname || '',
        symptomText: (item.symptoms ?? []).filter(Boolean).join(', '),
        to: { name: 'version-detail', params: { versionId: item.versionId } },
        solvedHere: solvedId === item.versionId,
        solvedTo:
          solvedId && solvedId !== item.versionId ? { name: 'version-detail', params: { versionId: solvedId } } : null,
      }
    })
}
