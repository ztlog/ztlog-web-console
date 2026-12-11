import { api } from './client';
import { Tag, TagDetail, TagRequest, ApiResponse, PaginatedResponse } from './types';

export const tagsApi = {
  getList: (page: number = 1): Promise<ApiResponse<PaginatedResponse<Tag>>> =>
    api.get('/v1/tags', { page }),

  getDetail: (tagNo: number): Promise<ApiResponse<TagDetail>> =>
    api.get(`/v1/tags/${tagNo}`),

  create: (data: TagRequest): Promise<ApiResponse<string>> =>
    api.post('/v1/tags', data),

  update: (data: TagRequest): Promise<ApiResponse<string>> =>
    api.put('/v1/tags', data),

  delete: (tagNo: number): Promise<ApiResponse<string>> =>
    api.delete(`/v1/tags/${tagNo}`)
};
