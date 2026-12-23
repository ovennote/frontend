// 페이지 대표(커버) 사진 (OVENOTE-67·69, BE OVENOTE-16 `POST·DELETE /pages/{id}/cover/`)
// 서버와 같은 규칙(JPG·PNG, 10MB 이하). 서버가 최종 판단하지만 큰 파일을 올리기 전에 미리 알려준다
export const COVER_IMAGE_TYPES = ['image/jpeg', 'image/png']
export const COVER_IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const COVER_HINT = '선택 항목이에요. JPG·PNG, 10MB 이하. 안 고르면 최근 기록 사진이나 메뉴 사진을 써요.'

export const COVER_UPLOAD_FAILED = '페이지는 만들었지만 대표 사진을 올리지 못했어요. 페이지 수정에서 다시 올려 주세요.'

export function validateCoverImage(file) {
  if (!file) return ''
  if (!COVER_IMAGE_TYPES.includes(file.type)) return 'JPG, PNG 사진만 올릴 수 있어요.'
  if (file.size > COVER_IMAGE_MAX_BYTES) return '사진은 10MB 이하로 올려 주세요.'
  return ''
}

// 수정 폼에서 저장할 때 커버에 할 일: 새 사진을 골랐으면 'upload', 직접 정한 커버를 지웠으면 'delete', 아니면 null
export function coverAction({ file, removed, hasCover }) {
  if (file) return 'upload'
  if (removed && hasCover) return 'delete'
  return null
}
