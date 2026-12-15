// 레시피 포크(내 레시피로 가져오기, OVENOTE-127) 문구. Figma: v2 · recipe / v2 · publiccookie
// '가져오면 “민지의 오븐님 레시피에서 시작” 출처가 함께 표시돼요.'

export function forkSource(forkedFrom) {
  return forkedFrom?.authorNickname ? `${forkedFrom.authorNickname}님 레시피에서 시작` : ''
}

export function forkNote(nickname) {
  return `가져오면 “${nickname}님 레시피에서 시작” 출처가 함께 표시돼요.`
}

// 남의 페이지에서 가져올 버전: 보이는 버전 중 마지막(남에게는 공개 버전만 내려온다). Figma '최종 ver.4'
export function forkTargetVersionId(page) {
  return page?.versions?.at(-1)?.versionId ?? null
}

// 가져온 페이지의 ver.1 작성 화면 안내. 원본을 못 불러오면(비공개 전환·삭제) 빈 기록으로 시작
export function forkStartNote(forkedFrom, loaded) {
  const name = forkedFrom?.authorNickname || '원본'
  return loaded
    ? `${name}님 레시피에서 재료·과정·굽기 조건을 불러왔어요. 내 오븐에 맞게 고쳐 주세요.`
    : `${name}님의 원본 기록을 지금은 볼 수 없어 빈 기록으로 시작해요.`
}
