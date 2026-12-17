import { api } from './client';
import { ApiResponse, ContentDraft, ContentDraftRequest, ContentDraftType, PaginatedResponse, pageItems, pageTotalPages } from './types';

export const draftsApi = {
  getList: (type: ContentDraftType, page: number = 1): Promise<ApiResponse<PaginatedResponse<ContentDraft>>> =>
    api.get('/v1/contents/drafts', { type, page }),

  getDetail: (draftNo: number): Promise<ApiResponse<ContentDraft>> =>
    api.get(`/v1/contents/drafts/${draftNo}`),

  /** 생성된 초안 번호를 data로 반환한다. */
  create: (data: ContentDraftRequest): Promise<ApiResponse<number>> =>
    api.post('/v1/contents/drafts', data),

  update: (data: ContentDraftRequest): Promise<ApiResponse<void>> =>
    api.put('/v1/contents/drafts', data),

  delete: (draftNo: number): Promise<ApiResponse<void>> =>
    api.delete(`/v1/contents/drafts/${draftNo}`),

  publish: (draftNo: number): Promise<ApiResponse<void>> =>
    api.post(`/v1/contents/drafts/${draftNo}/publish`, {}),
};

/** 초안 태그 요청을 만든다. 태그명은 서버가 태그 번호로 채우고, 없는 태그 번호는 서버가 뺀다. */
export function toDraftTags(tagNos: number[]): ContentDraftRequest['tags'] {
  return tagNos.map((tagNo, sort) => ({ tagNo, sort }));
}

/** 수정 중인 게시물의 서버 초안을 찾는다. 백엔드가 게시물당 수정 초안을 하나만 허용하므로 첫 일치 항목을 반환한다. */
export async function findEditDraft(ctntNo: number): Promise<ContentDraft | null> {
  let page = 1;
  let totalPages = 1;
  do {
    const res = await draftsApi.getList('EDIT', page);
    if (!res.data) return null;
    const items = pageItems(res.data);
    const found = items.find(d => d.ctntNo === ctntNo);
    if (found) return found;
    totalPages = pageTotalPages(res.data, items.length);
    page++;
  } while (page <= totalPages);
  return null;
}

export async function saveContentDraft(data: ContentDraftRequest): Promise<number> {
  if (data.draftNo) {
    await draftsApi.update(data);
    return data.draftNo;
  }
  const created = await draftsApi.create(data);
  const createdNo = Number(created.data);
  if (Number.isInteger(createdNo) && createdNo > 0) return createdNo;
  if (data.ctntNo) {
    const found = await findEditDraft(data.ctntNo);
    if (found) return found.draftNo;
  } else {
    const res = await draftsApi.getList('NEW', 1);
    const latest = res.data ? pageItems(res.data)[0] : undefined;
    if (latest) return latest.draftNo;
  }
  throw new Error('임시저장은 되었지만 초안 번호를 확인하지 못했습니다. 임시저장 목록에서 다시 열어주세요.');
}

/** 백엔드 일시 문자열("yyyy-MM-dd HH:mm:ss")을 밀리초로 바꾼다. 공백 구분 형식은 일부 브라우저(Safari)가 파싱하지 못한다. */
export function parseDraftTime(value?: string): number {
  const time = value ? new Date(value.replace(' ', 'T')).getTime() : NaN;
  return Number.isNaN(time) ? Date.now() : time;
}
