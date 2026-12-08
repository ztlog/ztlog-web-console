export interface ApiResponse<T> {
  code: string;
  message?: string;
  data?: T;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
}

export interface UserInfo {
  userId: string;
  username: string;
  grant: string;
  inpDttm: string;
  updDttm: string;
}

/** 가입 신청 후 승인 대기(PENDING) 중인 사용자 */
export interface PendingUser {
  userNo: number;
  userId: string;
  username: string;
  inpDttm?: string;
}

export interface Content {
  ctntNo: number;
  title: string;
  subTitle?: string;
  /** 본문 필드 — 백엔드에 따라 body 또는 content로 반환될 수 있음 */
  body?: string;
  content?: string;
  cateNo?: number | null;
  /** 태그 필드 — 백엔드에 따라 tags 또는 tagList로 반환될 수 있음 */
  tags?: { tagNo: number }[];
  tagList?: { tagNo: number }[];
  /** 소프트 삭제 여부 — 목록·검색은 서버가 삭제된 글을 제외하지만 상세 조회는 삭제된 글도 내려준다 */
  deletedYn?: 'Y' | 'N';
  inpUser?: string;
  inpDttm?: string;
  updDttm?: string;
}

/** 삭제된 게시물은 백엔드 JPA 조회(@SoftDelete)에서 제외돼 수정·삭제 요청이 404가 된다. */
export function isDeletedContent(content: Pick<Content, 'deletedYn'>): boolean {
  return content.deletedYn === 'Y';
}

export interface Tag {
  tagNo: number;
  tagName: string;
  sort?: number;
}

export interface DashboardStats {
  totalPosts?: number;
  totalViews?: number;
  totalComments?: number;
  totalTags?: number;
}

export interface PaginatedResponse<T> {
  content?: T[];
  list?: T[];
  totalPages?: number;
  totalElements?: number;
  count?: number;
  totalCount?: number;
  page?: number;
}

export function pageItems<T>(data: PaginatedResponse<T> | T[]): T[] {
  // 래퍼 없이 배열을 그대로 반환하는 엔드포인트도 있어 배열 응답을 먼저 처리한다.
  if (Array.isArray(data)) return data;
  return data.content ?? data.list ?? [];
}

export function pageTotalElements<T>(data: PaginatedResponse<T>, fallback: number): number {
  // 백엔드의 count는 페이지 크기 상수(PAGE_LIST_SIZE)라 전체 개수로 쓰면 안 된다.
  return data.totalElements ?? data.totalCount ?? fallback;
}

export function pageTotalPages<T>(data: PaginatedResponse<T>, itemCount: number): number {
  return (data.totalPages ?? Math.ceil((data.totalElements ?? itemCount) / 10)) || 1;
}

export type ContentSearchType = 'TITLE' | 'CONTENT' | 'TITLE_CONTENT' | 'TAG';

export interface Category {
  cateNo: number;
  cateNm: string;
  cateDepth: number;
  upperCateNo?: number | null;
  dispOrd?: number;
  useYn: 'Y' | 'N';
  categories?: Category[];
}

/** 초안 유형 — NEW: 신규 글 초안, EDIT: 발행글 수정 초안 */
export type ContentDraftType = 'NEW' | 'EDIT';

export interface ContentDraft {
  draftNo: number;
  /** 발행글 수정 초안이면 원본 게시물 번호, 신규 글 초안이면 null */
  ctntNo?: number | null;
  /** 수정 초안의 원본 게시물 제목 */
  originTitle?: string | null;
  title?: string | null;
  subTitle?: string | null;
  body?: string | null;
  cateNo?: number | null;
  tags?: { tagNo?: number | null; tagName: string }[];
  inpUser?: string;
  inpDttm?: string;
  updDttm?: string;
}

/** 초안 저장 요청 — 임시저장은 미완성 내용을 허용하고 필수값 검증은 발행 시점에 한다. */
export interface ContentDraftRequest {
  draftNo?: number;
  ctntNo?: number | null;
  title: string;
  subTitle: string;
  body: string;
  cateNo: number | null;
  tags: { tagNo: number; tagName: string; sort: number }[];
}
