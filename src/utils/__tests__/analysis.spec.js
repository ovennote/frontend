import { describe, expect, it } from 'vitest'

import {
  analysisErrorMessage,
  cleanAnswers,
  AI_PHOTO_COUNT,
  analysisPhotos,
  evidenceLines,
  requestPhotoHint,
  existingAnalysisFrom,
  panelState,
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

describe('evidenceLines', () => {
  it('증상·참고자료·추정 안내 순서', () => {
    const version = { symptoms: [{ name: '너무 퍼짐' }, { name: '딱딱함' }] }
    const analysis = { sources: [{ id: 'R1', title: '쿠키가 퍼지는 이유…' }], isGuess: true }
    expect(evidenceLines(version, analysis)).toEqual([
      '기록에 남긴 증상: 너무 퍼짐, 딱딱함',
      '참고자료: 쿠키가 퍼지는 이유…',
      '기록만으로는 원인을 좁히기 어려워 추정한 결과예요.',
    ])
  })

  it('비어 있으면 빈 목록', () => {
    expect(evidenceLines({ symptoms: [] }, { sources: [] })).toEqual([])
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

describe('AI가 함께 본 사진 (OVENOTE-93)', () => {
  const photo = (imageId) => ({ imageId, url: `/media/p${imageId}.jpg` })

  it('모양이 맞는 사진만', () => {
    expect(analysisPhotos({ photos: [photo(1), { imageId: '2', url: 'x' }, { imageId: 3, url: '' }, null] })).toEqual([
      photo(1),
    ])
    expect(analysisPhotos({})).toEqual([])
    expect(analysisPhotos(null)).toEqual([])
  })

  it('판단 근거에 사진 줄은 증상 다음', () => {
    const version = { symptoms: [{ name: '피에 없음' }] }
    const analysis = { photos: [photo(1), photo(2)], sources: [{ id: 'R1', title: '마카로나주' }] }
    expect(evidenceLines(version, analysis)).toEqual([
      '기록에 남긴 증상: 피에 없음',
      '완성 사진 2장도 함께 봤어요.',
      '참고자료: 마카로나주',
    ])
  })

  it('분석 요청 전 안내는 앞 2장까지만 센다', () => {
    expect(AI_PHOTO_COUNT).toBe(2)
    expect(requestPhotoHint({ images: [photo(1)] })).toBe('완성 사진 1장도 함께 살펴봐요.')
    expect(requestPhotoHint({ images: [photo(1), photo(2), photo(3)] })).toBe('완성 사진 2장도 함께 살펴봐요.')
    expect(requestPhotoHint({ images: [] })).toContain('올려 두면')
    expect(requestPhotoHint({})).toContain('올려 두면')
  })
})
