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

/** 사용자 권한 (백엔드 UserRole) */
export type UserGrant = 'ADMIN' | 'USER';

/** 승인된(ACTIVE) 사용자 (GET /v1/user/list) */
export interface ActiveUser {
  userNo: number;
  userId: string;
  username: string;
  grant: string;
  inpDttm?: string;
}

/** 알림 종류 (가입 신청 / 새 댓글 / 통계 배치 실패) */
export type NotiType = 'SIGNUP' | 'COMMENT' | 'BATCH';

/** 알림 (GET /v1/noti 목록 항목) */
export interface Noti {
  notiNo: number;
  notiType: NotiType;
  message: string;
  /** 클릭 시 이동할 어드민 경로 */
  link?: string | null;
  readYn: 'Y' | 'N';
  /** yyyy-MM-dd HH:mm:ss */
  inpDttm: string;
}

/** 알림 목록 응답 (GET /v1/noti) */
export interface NotiList {
  /** 안 읽은 알림 수 (목록에 없는 오래된 알림 포함) */
  unreadCount: number;
  /** 최근 알림 (최신순) */
  list: Noti[];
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
  /** 소프트 삭제 여부 — 목록·검색은 삭제된 글을 제외하고, 휴지통 목록과 상세 조회는 'Y'로 내려준다 */
  deletedYn?: 'Y' | 'N';
  inpUser?: string;
  inpDttm?: string;
  updDttm?: string;
}

/** 삭제된 게시물은 백엔드 JPA 조회(@SoftDelete)에서 제외돼 수정·삭제 요청이 404가 된다. */
export function isDeletedContent(content: Pick<Content, 'deletedYn'>): boolean {
  return content.deletedYn === 'Y';
}

/** 게시물 대표 이미지(썸네일). 게시물·초안 응답과 요청의 path·name·ext 필드에 대응한다. */
export interface Thumbnail {
  /** 이미지 URL */
  path: string;
  /** 원본 파일명 */
  name: string;
  ext: string;
}

/** 썸네일 요청 필드. 등록·수정에서 null은 기존 값 유지, 빈 문자열은 삭제를 뜻한다. */
export interface ThumbnailFields {
  path: string | null;
  name: string | null;
  ext: string | null;
}

/** 응답의 path·name·ext에서 썸네일을 꺼낸다. path가 비어 있으면 썸네일이 없는 것으로 본다. */
export function thumbnailFrom(src: { path?: string | null; name?: string | null; ext?: string | null } | null | undefined): Thumbnail | null {
  if (!src?.path) return null;
  return { path: src.path, name: src.name ?? '', ext: src.ext ?? '' };
}

/**
 * 요청에 넣을 썸네일 필드를 만든다.
 * 서버는 null이면 기존 썸네일을 유지하므로, 기존 썸네일을 지울 때(clearIfNone)는 빈 문자열을 보낸다.
 */
export function toThumbnailFields(thumbnail: Thumbnail | null, clearIfNone = false): ThumbnailFields {
  if (thumbnail) return { path: thumbnail.path, name: thumbnail.name, ext: thumbnail.ext };
  return clearIfNone ? { path: '', name: '', ext: '' } : { path: null, name: null, ext: null };
}

/** 게시물 등록·수정 요청 (POST·PUT /v1/contents) */
export interface ContentRequest extends Partial<ThumbnailFields> {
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
  path?: string | null;
  name?: string | null;
  ext?: string | null;
  inpUser?: string;
  inpDttm?: string;
  updDttm?: string;
}

/** 초안 저장 요청 — 임시저장은 미완성 내용을 허용하고 필수값 검증은 발행 시점에 한다. */
export interface ContentDraftRequest extends Partial<ThumbnailFields> {
  draftNo?: number;
  ctntNo?: number | null;
  title: string;
  subTitle: string;
  body: string;
  cateNo: number | null;
  tags: { tagNo: number; tagName?: string; sort: number }[];
}
