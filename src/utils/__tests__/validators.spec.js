import { describe, expect, it } from 'vitest'

import {
  hasErrors,
  validateEmail,
  validateNickname,
  validatePassword,
  validatePasswordConfirm,
  validateSignup,
} from '../validators'

describe('validators', () => {
  it('닉네임: 필수, 공백만 X, 20자 이하', () => {
    expect(validateNickname('')).toBeTruthy()
    expect(validateNickname('   ')).toBeTruthy()
    expect(validateNickname('가'.repeat(21))).toBeTruthy()
    expect(validateNickname('가'.repeat(20))).toBe('')
  })

  it('이메일 형식', () => {
    expect(validateEmail('')).toBeTruthy()
    expect(validateEmail('baker')).toBeTruthy()
    expect(validateEmail('baker@oven')).toBeTruthy()
    expect(validateEmail(' baker@oven.kr ')).toBe('')
  })

  it('비밀번호: 8자 이상, 숫자만 X (Django 기본 검증기와 맞춤)', () => {
    expect(validatePassword('')).toBeTruthy()
    expect(validatePassword('abc1234')).toBeTruthy()
    expect(validatePassword('12345678')).toBeTruthy()
    expect(validatePassword('macaron12')).toBe('')
  })

  it('비밀번호 확인 일치', () => {
    expect(validatePasswordConfirm('macaron12', '')).toBeTruthy()
    expect(validatePasswordConfirm('macaron12', 'macaron13')).toBeTruthy()
    expect(validatePasswordConfirm('macaron12', 'macaron12')).toBe('')
  })

  it('필수 약관은 둘 다 동의해야 한다', () => {
    const base = { nickname: '도연', email: 'a@b.kr', password: 'macaron12', passwordConfirm: 'macaron12' }
    expect(validateSignup({ ...base, agreeTerms: true, agreePrivacy: false }).agreements).toBeTruthy()
    expect(hasErrors(validateSignup({ ...base, agreeTerms: true, agreePrivacy: true }))).toBe(false)
  })
})
