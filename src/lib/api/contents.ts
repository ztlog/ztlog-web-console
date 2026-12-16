import { api } from './client';
import { Content, ContentRequest, ApiResponse, PaginatedResponse, ContentSearchType } from './types';

/** 목록·검색 필터. cateNo는 하위 카테고리 글 포함, tagNo는 해당 태그가 달린 글만. */
export interface ContentListFilter {
  cateNo?: number | null;
  tagNo?: number | null;
}

function filterParams(filter?: ContentListFilter): Record<string, number> {
  const params: Record<string, number> = {};
  if (filter?.cateNo) params.cateNo = filter.cateNo;
  if (filter?.tagNo) params.tagNo = filter.tagNo;
  return params;
}

export const contentsApi = {
  getList: (page: number = 1, filter?: ContentListFilter): Promise<ApiResponse<PaginatedResponse<Content>>> =>
    api.get('/v1/contents', { page, ...filterParams(filter) }),

  getDetail: (ctntNo: number): Promise<ApiResponse<Content>> =>
    api.get(`/v1/contents/${ctntNo}`),

  create: (data: ContentRequest): Promise<ApiResponse<string>> =>
    api.post('/v1/contents', data),

  update: (data: ContentRequest): Promise<ApiResponse<string>> =>
    api.put('/v1/contents', data),

  delete: (ctntNo: number): Promise<ApiResponse<string>> =>
    api.delete(`/v1/contents/${ctntNo}`),

  search: (type: ContentSearchType, param: string, page: number = 1, filter?: ContentListFilter): Promise<ApiResponse<PaginatedResponse<Content>>> =>
    api.get('/v1/contents/search', { type, param, page, ...filterParams(filter) }),
};
