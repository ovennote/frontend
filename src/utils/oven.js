// 오븐 성향 입력값 (API 명세 3. 오븐 성향 메모 / ERD 2. OvenProfile)
// ovenType은 서버에서 자유 문자열(30자)이지만, 화면에서는 고르기 쉽게 목록으로 받는다.
export const OVEN_TYPES = ['컨벡션 오븐', '전기 오븐', '가스 오븐', '광파 오븐', '기타']

export const OVEN_TYPE_OPTIONS = [
  { value: '', label: '선택하지 않음' },
  ...OVEN_TYPES.map((type) => ({ value: type, label: type })),
]

export const TEMP_OFFSET_LIMIT = 50 // 서버와 같은 범위(±50℃)
export const OVEN_MEMO_MAX = 500

// 입력칸은 문자열이라 숫자로 바꿔 검사한다. 비워 두면 0(차이 없음)
export function parseTempOffset(value) {
  const v = String(value ?? '').trim()
  if (!v) return 0
  return /^[+-]?\d+$/.test(v) ? Number(v) : NaN
}

export function validateTempOffset(value) {
  const n = parseTempOffset(value)
  if (Number.isNaN(n)) return '숫자로 입력해 주세요. 낮으면 -를 붙여요. (예: -5)'
  if (Math.abs(n) > TEMP_OFFSET_LIMIT) return `-${TEMP_OFFSET_LIMIT}~${TEMP_OFFSET_LIMIT}℃ 사이로 입력해 주세요.`
  return ''
}

// 화면 값 → 서버 요청 본문
export function toOvenPayload(form) {
  return {
    ovenType: form.ovenType.trim(),
    tempOffset: parseTempOffset(form.tempOffset),
    memo: form.memo.trim(),
  }
}

// 서버 값 → 화면 값. 목록에 없는 종류(예전에 직접 입력한 값)도 사라지지 않게 그대로 둔다
export function fromOven(oven) {
  return {
    ovenType: oven?.ovenType ?? '',
    tempOffset: oven?.tempOffset ? String(oven.tempOffset) : '',
    memo: oven?.memo ?? '',
  }
}
