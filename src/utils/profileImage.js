// 프로필 사진 검사 — 서버(OVENOTE-48)와 같은 규칙. 서버가 최종 판단하지만, 큰 파일을 올리기 전에 미리 알려준다
export const PROFILE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export function validateProfileImage(file) {
  if (!file) return ''
  if (!PROFILE_IMAGE_TYPES.includes(file.type)) return 'JPG, PNG, WEBP 사진만 올릴 수 있어요.'
  if (file.size > PROFILE_IMAGE_MAX_BYTES) return '사진은 5MB 이하로 올려 주세요.'
  return ''
}
