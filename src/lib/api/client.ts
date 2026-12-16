const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/admin/api';

const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const BEARER_PREFIX = 'Bearer ';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY) || null;
}

function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY) || null;
}

export function saveTokens(accessToken: string, refreshToken?: string | null): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/**
 * 백엔드는 액세스 토큰이 만료된 요청에 Refresh 헤더가 있으면 같은 요청 안에서 토큰을 재발급하고,
 * 새 토큰을 응답 헤더(Authorization: Bearer ..., Refresh: ...)로 내려준다. 이를 저장해 다음 요청부터 쓴다.
 */
function storeReissuedTokens(response: Response): void {
  if (typeof window === 'undefined') return;
  const authHeader = response.headers.get('Authorization');
  if (!authHeader?.startsWith(BEARER_PREFIX)) return;
  saveTokens(authHeader.slice(BEARER_PREFIX.length), response.headers.get('Refresh'));
}

export class AuthExpiredError extends Error {
  constructor() {
    super('인증이 만료되었습니다. 다시 로그인해주세요.');
    this.name = 'AuthExpiredError';
  }
}

/** 서버가 오류 상태로 응답한 경우. 상태 코드로 분기해야 할 때 쓴다. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

interface RequestOptions extends RequestInit {
  headers?: Record<string, string>;
}

export async function apiClient<T = unknown>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const token = getAccessToken();
  const refreshToken = getRefreshToken();
  const headers: Record<string, string> = {
    // FormData는 브라우저가 boundary를 포함한 multipart Content-Type을 직접 붙여야 하므로 지정하지 않는다.
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json;charset=UTF-8' }),
    ...options.headers
  };

  if (token) {
    headers['Authorization'] = `${BEARER_PREFIX}${token}`;
  }
  if (refreshToken) {
    headers['Refresh'] = refreshToken;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  storeReissuedTokens(response);

  if (response.status === 401) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new AuthExpiredError();
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new ApiError(response.status, errorData?.message || `API 오류 (${response.status})`);
  }

  return response.json();
}

export const api = {
  get: <T = unknown>(endpoint: string, params?: Record<string, string | number | boolean>): Promise<T> => {
    const url = params
      ? `${endpoint}?${new URLSearchParams(
          Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
        ).toString()}`
      : endpoint;
    return apiClient<T>(url);
  },
  post: <T = unknown>(endpoint: string, data: unknown): Promise<T> =>
    apiClient<T>(endpoint, { method: 'POST', body: JSON.stringify(data) }),
  put: <T = unknown>(endpoint: string, data: unknown): Promise<T> =>
    apiClient<T>(endpoint, { method: 'PUT', body: JSON.stringify(data) }),
  patch: <T = unknown>(endpoint: string, data: unknown): Promise<T> =>
    apiClient<T>(endpoint, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T = unknown>(endpoint: string): Promise<T> =>
    apiClient<T>(endpoint, { method: 'DELETE' }),
  /** multipart/form-data 업로드 */
  upload: <T = unknown>(endpoint: string, formData: FormData): Promise<T> =>
    apiClient<T>(endpoint, { method: 'POST', body: formData })
};
