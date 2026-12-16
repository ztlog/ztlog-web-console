import { api } from './client';
import { ApiResponse, NotiList } from './types';

export const notiApi = {
  /** 로그인한 사용자의 최근 알림과 안 읽은 수 */
  getList: (): Promise<ApiResponse<NotiList>> =>
    api.get('/v1/noti'),

  read: (notiNo: number): Promise<ApiResponse<string>> =>
    api.patch(`/v1/noti/${notiNo}/read`, {}),

  readAll: (): Promise<ApiResponse<string>> =>
    api.patch('/v1/noti/read', {}),
};
