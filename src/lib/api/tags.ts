import { api } from './client';
import { Tag, TagDetail, TagRequest, ApiResponse, PaginatedResponse, pageItems } from './types';

export const tagsApi = {
  getList: (page: number = 1): Promise<ApiResponse<PaginatedResponse<Tag>>> =>
    api.get('/v1/tags', { page }),

  /** 태그 목록은 페이지 단위로 내려오므로 모든 페이지를 불러와 합친다. */
  getAll: async (): Promise<Tag[]> => {
    const firstRes = await tagsApi.getList(1);
    const firstData = firstRes.data;
    const firstList = firstData ? pageItems(firstData) : [];
    const totalPages = firstData?.totalPages ?? 1;
    if (totalPages <= 1) return firstList;

    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => tagsApi.getList(i + 2))
    );
    return [...firstList, ...rest.flatMap(res => (res.data ? pageItems(res.data) : []))];
  },

  getDetail: (tagNo: number): Promise<ApiResponse<TagDetail>> =>
    api.get(`/v1/tags/${tagNo}`),

  create: (data: TagRequest): Promise<ApiResponse<string>> =>
    api.post('/v1/tags', data),

  update: (data: TagRequest): Promise<ApiResponse<string>> =>
    api.put('/v1/tags', data),

  delete: (tagNo: number): Promise<ApiResponse<string>> =>
    api.delete(`/v1/tags/${tagNo}`)
};
