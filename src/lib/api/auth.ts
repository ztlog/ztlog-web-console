import { api } from './client';
import { LoginResponse, UserInfo, ApiResponse } from './types';

export const authApi = {
  login: (userId: string, password: string): Promise<ApiResponse<LoginResponse>> =>
    api.post('/v1/user/login', { userId, password }),

  logout: (): Promise<ApiResponse<void>> =>
    api.post('/v1/user/logout', {}),

  signup: (userId: string, username: string, password: string): Promise<ApiResponse<void>> =>
    api.post('/v1/user/signup', { userId, username, password }),

  /** 가입 신청(PENDING) 계정을 승인한다. */
  approve: (userNo: number): Promise<ApiResponse<void>> =>
    api.patch(`/v1/user/${userNo}/approve`, {}),

  withdraw: (): Promise<ApiResponse<void>> =>
    api.delete('/v1/user/withdraw'),

  getUserInfo: (): Promise<ApiResponse<UserInfo>> =>
    api.get('/v1/user/info')
};
