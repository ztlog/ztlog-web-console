/** 공통 응답. 등록·수정·삭제는 data에 처리 결과 문구를 담는다. */
export interface ApiResponse<T> {
  status: number;
  code: 'SUCCESS' | 'FAIL';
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

/** 게시물에 붙은 태그 */
export interface ContentTag {
  tagNo: number;
  tagName: string;
}

/** 게시물 목록 항목·상세 (GET /v1/contents, /v1/contents/{ctntNo}) */
export interface Content {
  ctntNo: number;
  title: string;
  subTitle?: string;
  body?: string;
  cateNo?: number | null;
  tags?: ContentTag[];
  path?: string | null;
  name?: string | null;
  ext?: string | null;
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

/** 게시물 등록·수정 요청 (POST·PUT /v1/contents) */
export interface ContentRequest {
  ctntNo?: number;
  title: string;
  subTitle: string;
  body: string;
  cateNo: number | null;
  tags: { tagNo: number }[];
}

/** 태그 목록 항목 (GET /v1/tags) */
export interface Tag {
  tagNo: number;
  tagName: string;
  /** 이 태그가 붙은 게시물 수 */
  tagCount?: number;
  inpDttm?: string;
  updDttm?: string;
}

/** 태그 상세 (GET /v1/tags/{tagNo}) */
export interface TagDetail {
  tagNo: number;
  tagName: string;
  inpDttm?: string;
  updDttm?: string;
}

/** 태그 등록·수정 요청 (POST·PUT /v1/tags) */
export interface TagRequest {
  tagNo?: number;
  tagName: string;
  sort?: number;
}

/** 대시보드 통계 (GET /v1/main) */
export interface DashboardStats {
  totalPostCount: number;
  totalTagCount: number;
  totalViewCount: number;
  totalCommentCount: number;
}

/** 페이지 목록 응답 (게시물·태그·초안 목록) */
export interface PaginatedResponse<T> {
  /** 이번 페이지의 항목 수 */
  count?: number;
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
  list?: T[];
}

export function pageItems<T>(data: PaginatedResponse<T> | T[]): T[] {
  // 래퍼 없이 배열을 그대로 반환하는 엔드포인트도 있어 배열 응답을 먼저 처리한다.
  if (Array.isArray(data)) return data;
  return data.list ?? [];
}

export function pageTotalElements<T>(data: PaginatedResponse<T>, fallback: number): number {
  // count는 이번 페이지의 항목 수라 전체 개수로 쓰면 안 된다.
  return data.totalCount ?? fallback;
}

export function pageTotalPages<T>(data: PaginatedResponse<T>, itemCount: number): number {
  return (data.totalPages ?? Math.ceil((data.totalCount ?? itemCount) / 10)) || 1;
}

export type ContentSearchType = 'TITLE' | 'CONTENT' | 'TITLE_CONTENT' | 'TAG';

/** 분류 (GET /v1/categories). 목록 응답은 상위 분류 배열이고 하위 분류는 categories에 담긴다. */
export interface Category {
  cateNo: number;
  cateNm: string;
  cateDepth: number;
  /** 등록·수정 요청에만 쓰인다. 목록 응답에는 없다. */
  upperCateNo?: number | null;
  dispOrd?: number;
  useYn: 'Y' | 'N';
  /** 이 분류에 속한 게시물 수 */
  contentCount?: number;
  inpUser?: string;
  inpDttm?: string;
  updDttm?: string;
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
