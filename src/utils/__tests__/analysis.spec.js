import { describe, expect, it } from 'vitest'

import {
  analysisParagraph,
  analysisErrorMessage,
  cleanAnswers,
  existingAnalysisFrom,
  panelState,
  photoFinding,
  recommendationCards,
} from '../analysis'

const err = (status, data) => ({ response: { status, data } })

describe('existingAnalysisFrom', () => {
  it('409 ANALYSIS_ALREADY_EXISTS면 기존 결과를 돌려준다', () => {
    const analysis = { analysisId: 1 }
    expect(existingAnalysisFrom(err(409, { code: 'ANALYSIS_ALREADY_EXISTS', analysis }))).toBe(analysis)
  })

  it('다른 409나 오류는 null', () => {
    expect(existingAnalysisFrom(err(409, { code: 'ANALYSIS_IN_PROGRESS' }))).toBeNull()
    expect(existingAnalysisFrom(err(502, { code: 'LLM_ERROR' }))).toBeNull()
    expect(existingAnalysisFrom(new Error('network'))).toBeNull()
  })
})

describe('analysisErrorMessage', () => {
  it('코드별 안내', () => {
    expect(analysisErrorMessage(err(400, { code: 'SYMPTOM_REQUIRED' }))).toContain('증상')
    expect(analysisErrorMessage(err(409, { code: 'ANALYSIS_IN_PROGRESS' }))).toContain('분석하고 있어요')
    expect(analysisErrorMessage(err(502, { code: 'LLM_ERROR' }))).toContain('실패')
    expect(analysisErrorMessage(err(429, { detail: 'throttled' }))).toContain('1분 뒤')
    expect(analysisErrorMessage(err(400, { answers: ['too long'] }))).toContain('300자')
  })

  it('모르는 오류는 기본 문구', () => {
    expect(analysisErrorMessage(new Error('x'))).toContain('다시 시도')
  })
})

describe('panelState', () => {
  it('상태 우선순위: loading > question > result > idle', () => {
    expect(panelState({ isMine: true, loading: true, analysis: {} })).toBe('loading')
    expect(panelState({ isMine: true, questions: ['q'], analysis: {} })).toBe('question')
    expect(panelState({ isMine: true, analysis: {} })).toBe('result')
    expect(panelState({ isMine: true })).toBe('idle')
  })

  it('남의 글은 결과가 있을 때만 보인다', () => {
    expect(panelState({ isMine: false, analysis: {} })).toBe('result')
    expect(panelState({ isMine: false })).toBe('hidden')
    expect(panelState({ isMine: false, questions: ['q'] })).toBe('hidden')
  })
})

describe('cleanAnswers', () => {
  it('빈칸을 빼고, 다 비면 null', () => {
    expect(cleanAnswers([' 5분 ', '', '  '])).toEqual(['5분'])
    expect(cleanAnswers(['', ' '])).toBeNull()
    expect(cleanAnswers()).toBeNull()
  })
})

describe('recommendationCards', () => {
  const item = {
    versionId: 230,
    versionNo: 2,
    pageId: 41,
    pageTitle: '빵순의 마카롱 연구',
    authorNickname: '빵순',
    menuName: '마카롱',
    symptoms: ['피에 없음', '속 빔'],
    similarity: 0.86,
    solvedInVersionId: 233,
  }

  it('카드에 필요한 값과 두 링크를 만든다', () => {
    expect(recommendationCards({ recommendations: [item] })).toEqual([
      {
        key: 230,
        title: '빵순의 마카롱 연구',
        versionLabel: 'ver.2',
        menuName: '마카롱',
        author: '빵순',
        symptomText: '피에 없음, 속 빔',
        solvedHere: false,
        to: { name: 'version-detail', params: { versionId: 230 } },
        solvedTo: { name: 'version-detail', params: { versionId: 233 } },
      },
    ])
  })

  it('극복 버전이 그 버전 자신이면 극복 링크는 두지 않는다', () => {
    const [card] = recommendationCards({ recommendations: [{ ...item, solvedInVersionId: 230 }] })
    expect(card.solvedTo).toBeNull()
    expect(card.solvedHere).toBe(true)
  })

  it('최대 3개, versionId가 없는 항목은 뺀다', () => {
    const list = [{ pageTitle: 'x' }, null, ...[1, 2, 3, 4].map((id) => ({ ...item, versionId: id }))]
    expect(recommendationCards({ recommendations: list }).map((c) => c.key)).toEqual([1, 2, 3])
  })

  it('값이 비어도 깨지지 않는다', () => {
    const [card] = recommendationCards({ recommendations: [{ versionId: 5 }] })
    expect(card).toMatchObject({ title: '제목 없는 기록', versionLabel: '', symptomText: '', solvedHere: false, solvedTo: null })
  })

  it('추천이 없거나 형식이 다르면 빈 목록', () => {
    expect(recommendationCards(null)).toEqual([])
    expect(recommendationCards({})).toEqual([])
    expect(recommendationCards({ recommendations: 'x' })).toEqual([])
  })
})

describe('analysisParagraph (OVENOTE-171)', () => {
  it('서버 summary가 있으면 그대로', () => {
    expect(analysisParagraph({ summary: '  한 문단이에요.  ', cause: 'x' })).toBe('한 문단이에요.')
    expect(analysisParagraph(null)).toBe('')
  })

  it('summary가 없으면 서버와 같은 틀로 만든다', () => {
    expect(analysisParagraph({ cause: '건조가 짧았어요', improvements: ['건조 30분 → 50분.'] })).toBe(
      '건조가 짧았어요. 다음번에는 ‘건조 30분 → 50분’, 이렇게 바꿔서 해 보는 걸 추천드려요!',
    )
    expect(analysisParagraph({ cause: '온도가 높았어요.', improvements: ['A', 'B'] })).toBe(
      '온도가 높았어요. 다음번에는 ‘A’부터 바꿔서 해 보고, 그래도 아쉬우면 ‘B’도 해 보는 걸 추천드려요!',
    )
    const guess = analysisParagraph({ cause: '반죽이 질었던 것 같아요', improvements: [], isGuess: true })
    expect(guess.startsWith('기록만으로는 확실하지 않지만, 반죽이 질었던 것 같아요. 다음번에는')).toBe(true)
    expect(analysisParagraph({ cause: ' ', improvements: ['A'] })).toBe('')
  })
})

describe('photoFinding (OVENOTE-97)', () => {
  const photos = [
    { imageId: 1, url: 'http://x/a.jpg' },
    { imageId: 2, url: 'http://x/b.jpg' },
  ]

  it('사진에서만 보인 증상과 그때 본 사진을 준다', () => {
    expect(photoFinding({ photoSymptoms: ['꼬끄 갈라짐'], photos })).toEqual({ symptoms: ['꼬끄 갈라짐'], photos })
  })

  it('따로 보인 증상이 없으면 null (사진만 있어도 숨김)', () => {
    expect(photoFinding({ photoSymptoms: [], photos })).toBeNull()
    expect(photoFinding({ photos })).toBeNull()
    expect(photoFinding(null)).toBeNull()
  })

  it('빈 이름·중복은 빼고 최대 2개', () => {
    const out = photoFinding({ photoSymptoms: [' 갈라짐 ', '', null, '갈라짐', '피에 없음', '속 빔'], photos: [] })
    expect(out.symptoms).toEqual(['갈라짐', '피에 없음'])
  })

  it('주소 없는 사진은 빼고, 사진이 지워졌어도 증상은 보여 준다', () => {
    expect(photoFinding({ photoSymptoms: ['갈라짐'], photos: [{ imageId: 3 }, photos[0]] }).photos).toEqual([photos[0]])
    expect(photoFinding({ photoSymptoms: ['갈라짐'], photos: [] })).toEqual({ symptoms: ['갈라짐'], photos: [] })
  })
})
