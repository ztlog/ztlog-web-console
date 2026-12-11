'use client';

import { useEffect, useState } from 'react';
import { statsApi, ViewRankingItem, DailyGrowthItem, CommentStatsSummary } from '@/lib/api/stats';
import AlertMessage from '@/components/AlertMessage';

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function getSevenDaysAgo() {
  return new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type ActionStatus = 'idle' | 'loading' | 'success' | 'error';

const ACTION_LABELS: Record<ActionStatus, string> = {
  idle: '',
  loading: '실행 중...',
  success: '완료',
  error: '오류 발생',
};

function actionButtonClass(status: ActionStatus) {
  const base = 'px-4 py-2.5 rounded-lg text-sm font-medium transition-colors border';
  if (status === 'success') return `${base} bg-success/10 text-success border-success/30`;
  if (status === 'error') return `${base} bg-danger/10 text-danger border-danger/30`;
  return `${base} bg-primary/10 text-primary border-primary/30 hover:bg-primary/20 disabled:opacity-50`;
}

const VIEW_RANKING_COLUMNS: (keyof ViewRankingItem)[] = ['rankNo', 'ctntNo', 'ctntTitle', 'viewCnt'];
const DAILY_GROWTH_COLUMNS: (keyof DailyGrowthItem)[] = ['statDate', 'totalViewCnt', 'dailyGrowth'];

const COLUMN_LABELS: Record<string, string> = {
  rankNo: '순위',
  ctntNo: '번호',
  ctntTitle: '제목',
  viewCnt: '누적 조회수',
  statDate: '날짜',
  totalViewCnt: '조회수 합계',
  dailyGrowth: '전일 대비',
};

function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'number') {
    // 전일 대비 증가량은 부호를 붙여 증가/감소를 구분한다.
    if (key === 'dailyGrowth' && value > 0) return `+${value.toLocaleString()}`;
    return value.toLocaleString();
  }
  return String(value);
}

/** 백엔드 목록 응답이 배열 또는 { list } / { content } 래퍼로 올 수 있어 방어적으로 꺼낸다. */
function listFrom<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const d = data as { list?: T[]; content?: T[] } | null | undefined;
  return d?.list ?? d?.content ?? [];
}

interface DataTableProps<T extends object> {
  rows: T[];
  columns?: string[];
  loading?: boolean;
}

function DataTable<T extends object>({ rows, columns, loading }: DataTableProps<T>) {
  if (loading || rows.length === 0) {
    return (
      <div className="tbl-empty" role="status" aria-live="polite">
        {loading ? '조회 중...' : '데이터가 없습니다.'}
      </div>
    );
  }
  const records = rows as ReadonlyArray<Record<string, unknown>>;
  const keys = columns ? columns.filter(k => k in records[0]) : Object.keys(records[0]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            {keys.map(k => (
              <th key={k} scope="col" className="tbl-th">{COLUMN_LABELS[k] ?? k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((row, i) => (
            <tr key={i} className="tbl-tr">
              {keys.map(k => (
                <td key={k} className="tbl-td">
                  {formatCell(k, row[k])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StatsPage() {
  const [viewRanking, setViewRanking] = useState<ViewRankingItem[]>([]);
  const [dailyGrowth, setDailyGrowth] = useState<DailyGrowthItem[]>([]);
  const [commentStats, setCommentStats] = useState<CommentStatsSummary | null>(null);
  const [targetCtntNo, setTargetCtntNo] = useState('');
  const [startDate, setStartDate] = useState(getSevenDaysAgo);
  const [endDate, setEndDate] = useState(getToday);
  const [loading, setLoading] = useState(true);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionStatus, setActionStatus] = useState<Record<string, ActionStatus>>({});

  // 처음 진입할 때만 불러온다. 기간을 바꾼 뒤에는 '조회' 버튼으로 다시 불러오므로 startDate·endDate를 의존성에 넣지 않는다.
  useEffect(() => {
    loadInitialData();
    loadDailyGrowth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadInitialData() {
    setLoading(true);
    setError('');
    try {
      const [rankingRes, commentRes] = await Promise.allSettled([
        statsApi.getViewRanking(),
        statsApi.getCurrentComments(),
      ]);

      if (rankingRes.status === 'fulfilled') {
        setViewRanking(listFrom<ViewRankingItem>(rankingRes.value?.data));
      }

      if (commentRes.status === 'fulfilled') {
        setCommentStats(commentRes.value?.data ?? null);
      }

      const failed = [rankingRes, commentRes].find(r => r.status === 'rejected');
      if (failed && failed.status === 'rejected') {
        setError(failed.reason instanceof Error ? failed.reason.message : '통계를 불러오지 못했습니다.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  async function loadDailyGrowth() {
    setDailyLoading(true);
    try {
      const res = await statsApi.getDailyGrowth(startDate, endDate);
      setDailyGrowth(listFrom<DailyGrowthItem>(res?.data));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '오류가 발생했습니다.');
    } finally {
      setDailyLoading(false);
    }
  }

  async function runAction(key: string, fn: () => Promise<unknown>) {
    setActionStatus(prev => ({ ...prev, [key]: 'loading' }));
    setError('');
    try {
      await fn();
      setActionStatus(prev => ({ ...prev, [key]: 'success' }));
    } catch (e: unknown) {
      setActionStatus(prev => ({ ...prev, [key]: 'error' }));
      setError(e instanceof Error ? e.message : '집계 실행 중 오류가 발생했습니다.');
    } finally {
      setTimeout(() => setActionStatus(prev => ({ ...prev, [key]: 'idle' })), 3000);
    }
  }

  const parsedCtntNo = Number(targetCtntNo);
  const hasCtntNo = targetCtntNo.trim() !== '' && Number.isInteger(parsedCtntNo) && parsedCtntNo > 0;

  const globalActions = [
    { key: 'collectDailyStats', label: '일별 통계 기록', fn: () => statsApi.collectDailyStats() },
    { key: 'collectViewRawLogs', label: '조회수 로우 데이터 추출', fn: () => statsApi.collectViewRawLogs(startDate, endDate) },
  ];

  // 백엔드가 게시물 한 건 단위로만 처리하므로 ctntNo가 있어야 실행할 수 있다.
  const postActions = [
    { key: 'syncTotalViews', label: '누적 조회수 업데이트', fn: () => statsApi.syncTotalViews(parsedCtntNo) },
    { key: 'syncCommentStats', label: '댓글 수 업데이트', fn: () => statsApi.syncCommentStats(parsedCtntNo) },
  ];

  function renderActionButton({ key, label, fn }: { key: string; label: string; fn: () => Promise<unknown> }, disabled = false) {
    const status = actionStatus[key] ?? 'idle';
    return (
      <button
        key={key}
        onClick={() => runAction(key, fn)}
        disabled={disabled || status === 'loading'}
        className={actionButtonClass(status)}
      >
        {status === 'idle' ? label : ACTION_LABELS[status]}
      </button>
    );
  }

  if (loading) {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">통계</h1>
          <p className="page-subtitle">블로그 통계 데이터를 확인하세요</p>
        </div>
        <div role="status" aria-live="polite" className="flex items-center justify-center py-20">
          <div className="text-text-light">로딩 중...</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">통계</h1>
        <p className="page-subtitle">블로그 통계 데이터를 확인하세요</p>
      </div>

      {error && <AlertMessage message={error} />}

      {/* 집계 실행 액션 */}
      <div className="card p-6 mb-6">
        <h2 className="card-title mb-4">통계 집계 실행</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {globalActions.map(action => renderActionButton(action))}
        </div>
        <p className="text-xs text-text-light mt-2">로우 데이터 추출은 아래 일별 성장 통계의 조회 기간을 사용합니다.</p>

        <div className="border-t border-border mt-5 pt-5">
          <h3 className="text-sm font-medium text-text mb-3">게시물별 갱신</h3>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label htmlFor="stats-ctnt-no" className="text-sm text-text-light shrink-0">게시물 번호</label>
            <input
              id="stats-ctnt-no"
              type="number"
              min={1}
              inputMode="numeric"
              value={targetCtntNo}
              onChange={e => setTargetCtntNo(e.target.value)}
              placeholder="예: 12"
              className="input-date sm:w-32"
            />
            {postActions.map(action => renderActionButton(action, !hasCtntNo))}
          </div>
        </div>
      </div>

      {/* 일별 성장 통계 */}
      <div className="card mb-6">
        <div className="card-header">
          <h2 className="card-title">일별 성장 통계</h2>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="input-date"
            />
            <span className="text-text-light text-sm">~</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="input-date"
            />
            <button onClick={loadDailyGrowth} disabled={dailyLoading} className="btn-primary">
              {dailyLoading ? '조회 중...' : '조회'}
            </button>
          </div>
        </div>
        <DataTable rows={dailyGrowth} columns={DAILY_GROWTH_COLUMNS} loading={dailyLoading} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 조회수 랭킹 */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">조회수 통계 현황</h2>
            <button onClick={loadInitialData} className="btn-ghost">새로고침</button>
          </div>
          <DataTable rows={viewRanking} columns={VIEW_RANKING_COLUMNS} />
        </div>

        {/* 댓글 통계 */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">댓글 통계</h2>
            <button onClick={loadInitialData} className="btn-ghost">새로고침</button>
          </div>
          {commentStats ? (
            <dl className="grid grid-cols-3 divide-x divide-border">
              {[
                { label: '전체 댓글 수', value: commentStats.totalCommentCnt },
                { label: '최다 댓글 수', value: commentStats.maxCommentCnt },
                { label: '댓글 있는 게시물', value: commentStats.contentCount },
              ].map(({ label, value }) => (
                <div key={label} className="px-6 py-5">
                  <dt className="text-sm text-text-light">{label}</dt>
                  <dd className="text-2xl font-bold text-text mt-1">{(value ?? 0).toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="tbl-empty" role="status">데이터가 없습니다.</div>
          )}
        </div>
      </div>
    </div>
  );
}
