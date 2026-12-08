import { api } from './client';
import { tagsApi } from './tags';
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

/**
 * 초안 태그 요청을 만든다.
 * 백엔드는 초안 태그를 태그명으로 중복 제거하므로 태그명이 비면 첫 태그만 남는다. 태그 번호마다 이름을 조회해 채운다.
 */
export async function toDraftTags(tagNos: number[]): Promise<ContentDraftRequest['tags']> {
  const details = await Promise.all(tagNos.map(tagNo => tagsApi.getDetail(tagNo).then(res => res.data?.tagName).catch(() => undefined)));
  // 이름을 못 찾은 태그(그사이 삭제된 태그 등)는 뺀다. 번호만 보내면 발행 때 엉뚱한 이름의 새 태그가 생길 수 있다.
  return tagNos.flatMap((tagNo, i) => {
    const tagName = details[i];
    return tagName ? [{ tagNo, tagName }] : [];
  }).map((tag, sort) => ({ ...tag, sort }));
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

/**
 * 초안을 저장하고 초안 번호를 반환한다.
 * 생성 API는 응답 data로 초안 번호를 준다. 번호가 없는 응답(이전 버전 서버)이면 목록(초안 번호 내림차순)에서 다시 찾는다.
 */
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
