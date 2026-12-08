import { api } from './client';
import { ApiResponse } from './types';

/** GET /stats/views/ranking 항목 (백엔드 ViewRankingResDto) */
export interface ViewRankingItem {
  rankNo?: number;
  ctntNo: number;
  ctntTitle?: string;
  viewCnt?: number;
}

/** GET /stats/daily-growth 항목 (백엔드 DailyGrowthResDto) */
export interface DailyGrowthItem {
  statDate?: string;
  totalViewCnt?: number;
  /** 전일 대비 조회수 증가량 — 조회 구간 첫날은 null */
  dailyGrowth?: number | null;
}

/** GET /stats/comments/current 응답 (백엔드 CommentStatsResDto) — 목록이 아닌 단일 요약 객체 */
export interface CommentStatsSummary {
  totalCommentCnt?: number;
  maxCommentCnt?: number;
  contentCount?: number;
}

export const statsApi = {
  getViewRanking: (): Promise<ApiResponse<ViewRankingItem[]>> =>
    api.get('/v1/stats/views/ranking'),

  getDailyGrowth: (startDate: string, endDate: string): Promise<ApiResponse<DailyGrowthItem[]>> =>
    api.get('/v1/stats/daily-growth', { startDate, endDate }),

  getCurrentComments: (): Promise<ApiResponse<CommentStatsSummary>> =>
    api.get('/v1/stats/comments/current'),

  /** 게시물 한 건의 누적 조회수를 Search Console 기준으로 다시 계산한다. ctntNo 필수. */
  syncTotalViews: (ctntNo: number): Promise<ApiResponse<string>> =>
    api.post('/v1/stats/views/total', { ctntNo }),

  collectViewRawLogs: (startDate: string, endDate: string): Promise<ApiResponse<string>> =>
    api.post('/v1/stats/views/raw', { startDate, endDate }),

  collectDailyStats: (): Promise<ApiResponse<string[]>> =>
    api.post('/v1/stats/daily', {}),

  /** 게시물 한 건의 댓글 수를 Giscus에서 가져와 갱신한다. ctntNo 필수. */
  syncCommentStats: (ctntNo: number): Promise<ApiResponse<string>> =>
    api.post('/v1/stats/comments/sync', { ctntNo }),
};
