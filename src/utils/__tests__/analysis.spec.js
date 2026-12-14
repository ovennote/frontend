import { describe, expect, it } from 'vitest'

import {
  analysisErrorMessage,
  cleanAnswers,
  evidenceLines,
  existingAnalysisFrom,
  panelState,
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
