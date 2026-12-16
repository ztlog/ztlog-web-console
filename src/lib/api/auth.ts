import { api } from './client';
import { LoginResponse, UserInfo, ApiResponse, PendingUser, ActiveUser, UserGrant } from './types';

export const authApi = {
  login: (userId: string, password: string): Promise<ApiResponse<LoginResponse>> =>
    api.post('/v1/user/login', { userId, password }),

  logout: (): Promise<ApiResponse<void>> =>
    api.post('/v1/user/logout', {}),

  signup: (userId: string, username: string, password: string): Promise<ApiResponse<void>> =>
    api.post('/v1/user/signup', { userId, username, password }),

  /** 승인 대기(PENDING) 사용자 목록 — 페이징 없이 배열로 반환된다. */
  getPendingUsers: (): Promise<ApiResponse<PendingUser[]>> =>
    api.get('/v1/user/pending'),

  /** 비밀번호 변경 — 변경되면 서버가 기존 리프레시 토큰을 무효화한다. */
  changePassword: (currentPassword: string, newPassword: string): Promise<ApiResponse<void>> =>
    api.patch('/v1/user/password', { currentPassword, newPassword }),

  /** 가입 신청(PENDING) 계정을 승인한다. */
  approve: (userNo: number): Promise<ApiResponse<void>> =>
    api.patch(`/v1/user/${userNo}/approve`, {}),

  /** 가입 신청(PENDING) 계정을 거절한다. 계정이 삭제되어 같은 ID로 다시 가입할 수 있다. */
  reject: (userNo: number): Promise<ApiResponse<void>> =>
    api.delete(`/v1/user/${userNo}/reject`),

  /** 승인된(ACTIVE) 사용자 목록 — 페이징 없이 배열로 반환된다. */
  getActiveUsers: (): Promise<ApiResponse<ActiveUser[]>> =>
    api.get('/v1/user/list'),

  /** 사용자 권한을 바꾼다. */
  changeGrant: (userNo: number, grant: UserGrant): Promise<ApiResponse<void>> =>
    api.patch(`/v1/user/${userNo}/grant`, { grant }),

  withdraw: (): Promise<ApiResponse<void>> =>
    api.delete('/v1/user/withdraw'),

  getUserInfo: (): Promise<ApiResponse<UserInfo>> =>
    api.get('/v1/user/info')
};
