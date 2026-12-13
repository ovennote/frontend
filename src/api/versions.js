import client from './client'

// API 명세서 4. 증상 태그, 6. 버전 게시글
export const versionsApi = {
  // [{ symptomId, name, description }]
  listSymptoms: (menuId) => client.get(`/menus/${menuId}/symptoms/`).then((r) => r.data),

  // VersionRequest → VersionDetail (versionNo는 서버가 매김)
  createVersion: (pageId, body) => client.post(`/pages/${pageId}/versions/`, body).then((r) => r.data),

  getVersion: (versionId) => client.get(`/versions/${versionId}/`).then((r) => r.data),

  // 전체 교체(PUT): VersionRequest를 모두 보낸다
  updateVersion: (versionId, body) => client.put(`/versions/${versionId}/`, body).then((r) => r.data),

  setVisibility: (versionId, isPublic) =>
    client.patch(`/versions/${versionId}/visibility/`, { isPublic }).then((r) => r.data.isPublic),

  deleteVersion: (versionId) => client.delete(`/versions/${versionId}/`),

  // 글을 쓰기 전에 먼저 올린다 → [{ imageId, url }]. 받은 imageId를 imageIds로 보내면 글에 붙는다
  uploadImages: (files) => {
    const body = new FormData()
    for (const file of files) body.append('images[]', file)
    return client
      .post('/images/', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data)
  },
}
