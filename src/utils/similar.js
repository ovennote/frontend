// '나와 비슷한 실패' (OVENOTE-157, API 명세 11장). Figma 시안이 없어 '같은 실패를 극복한 기록' 카드 톤을 따른다
export const SIMILAR_PAGE_SIZE = 6

// 서버 항목 → 카드
export function similarCard(item) {
  const solvedId = Number.isInteger(item.solvedInVersionId) ? item.solvedInVersionId : null
  return {
    key: item.versionId,
    title: item.pageTitle || item.menuName || '제목 없는 기록',
    versionLabel: Number.isInteger(item.versionNo) ? `ver.${item.versionNo}` : '',
    menuName: item.menuName || '',
    author: item.author?.nickname || '',
    photo: item.thumbnailUrl || '',
    symptoms: (item.symptoms ?? []).filter(Boolean),
    text: (item.resultText ?? '').trim(),
    overcome: Boolean(item.overcomeBadge),
    to: { name: 'version-detail', params: { versionId: item.versionId } },
    solvedHere: solvedId === item.versionId,
    solvedTo: solvedId && solvedId !== item.versionId ? { name: 'version-detail', params: { versionId: solvedId } } : null,
  }
}

// 이어서 받을 쪽이 남았나
export function hasMore(loaded, total) {
  return loaded < (total ?? 0)
}

// 결과 위 한 줄 안내. method='text'면 색인이 꺼져 글자 비교로 찾았다는 뜻이라 말을 조금 낮춘다
export function resultsNote({ total = 0, method = 'meaning', overcomeOnly = false } = {}) {
  if (!total) {
    return overcomeOnly
      ? '아직 같은 실패를 극복한 기록이 없어요. 극복 전 기록까지 넓혀 볼까요?'
      : '아직 비슷한 실패를 남긴 베이커가 없어요. 기록이 쌓이면 다시 찾아 보세요.'
  }
  const what = overcomeOnly ? '극복한 기록' : '기록'
  return method === 'text'
    ? `증상 설명이 비슷한 ${what} ${total}개를 찾았어요.`
    : `비슷한 실패를 겪은 ${what} ${total}개를 찾았어요.`
}
