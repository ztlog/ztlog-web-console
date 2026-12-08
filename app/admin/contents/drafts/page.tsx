'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import ConfirmModal from '@/components/ConfirmModal';
import AlertMessage from '@/components/AlertMessage';
import { draftsApi, parseDraftTime } from '@/lib/api/drafts';
import { ContentDraft, ContentDraftType, pageItems, pageTotalElements, pageTotalPages } from '@/lib/api/types';

const TABS: { type: ContentDraftType; label: string }[] = [
  { type: 'NEW', label: '새 글' },
  { type: 'EDIT', label: '발행글 수정' },
];

function draftHref(draft: ContentDraft): string {
  return draft.ctntNo
    ? `/admin/contents/${draft.ctntNo}?draft=${draft.draftNo}`
    : `/admin/contents/new?draft=${draft.draftNo}`;
}

function formatDraftTime(draft: ContentDraft): string {
  const value = draft.updDttm ?? draft.inpDttm;
  if (!value) return '-';
  return new Date(parseDraftTime(value)).toLocaleString('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export default function DraftListPage() {
  const [type, setType] = useState<ContentDraftType>('NEW');
  const [drafts, setDrafts] = useState<ContentDraft[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  // 삭제 후 같은 페이지를 다시 불러올 때 올린다.
  const [reloadKey, setReloadKey] = useState(0);

  // 로딩·오류 초기화는 목록을 바꾸는 쪽(탭·페이지 변경, 삭제)에서 한다. effect 안에서는 응답이 온 뒤에만 상태를 바꾼다.
  useEffect(() => {
    let cancelled = false;
    draftsApi.getList(type, currentPage)
      .then(res => {
        if (cancelled) return;
        const data = res.data;
        const list = data ? pageItems(data) : [];
        setDrafts(list);
        setTotalCount(data ? pageTotalElements(data, list.length) : 0);
        setTotalPages(data ? pageTotalPages(data, list.length) : 1);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setDrafts([]);
        setError(e instanceof Error ? e.message : '임시저장 목록을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [type, currentPage, reloadKey]);

  function changeTab(next: ContentDraftType) {
    if (next === type) return;
    setLoading(true);
    setError('');
    setType(next);
    setCurrentPage(1);
  }

  function changePage(page: number) {
    if (page === currentPage) return;
    setLoading(true);
    setError('');
    setCurrentPage(page);
  }

  async function deleteDraft(draftNo: number) {
    setConfirmDelete(null);
    setError('');
    try {
      await draftsApi.delete(draftNo);
      setLoading(true);
      // 마지막 항목을 지워 빈 페이지가 되면 앞 페이지로 이동한다.
      if (drafts.length === 1 && currentPage > 1) setCurrentPage(currentPage - 1);
      else setReloadKey(k => k + 1);
    } catch (e: unknown) {
      setError('삭제 실패: ' + (e instanceof Error ? e.message : '오류가 발생했습니다.'));
    }
  }

  return (
    <div>
      {confirmDelete !== null && (
        <ConfirmModal
          message="임시저장한 초안을 삭제하시겠습니까?"
          onConfirm={() => deleteDraft(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">임시저장 글</h1>
          <p className="mt-1 text-sm text-text-light">총 {totalCount}개의 초안</p>
        </div>
        <Link
          href="/admin/contents/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors"
        >
          새 글 작성
        </Link>
      </div>

      <div role="tablist" aria-label="초안 유형" className="mb-4 flex gap-1 border-b border-border">
        {TABS.map(tab => (
          <button
            key={tab.type}
            type="button"
            role="tab"
            aria-selected={type === tab.type}
            onClick={() => changeTab(tab.type)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors
              ${type === tab.type ? 'border-primary text-primary' : 'border-transparent text-text-light hover:text-text'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <AlertMessage message={error} />}

      {loading ? (
        <div role="status" aria-live="polite" className="flex items-center justify-center py-20">
          <div className="text-text-light">로딩 중...</div>
        </div>
      ) : (
        <div className="border rounded-lg shadow-sm bg-card border-border">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">제목</th>
                  {type === 'EDIT' && (
                    <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">원본 게시물</th>
                  )}
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">저장일</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">액션</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map(draft => {
                  const title = draft.title?.trim() || '(제목 없음)';
                  return (
                    <tr key={draft.draftNo} className="transition-colors border-b border-border last:border-b-0 hover:bg-bg/50">
                      <td className="px-6 py-3.5">
                        <Link href={draftHref(draft)} className="text-sm font-medium transition-colors text-text hover:text-primary">
                          {title}
                        </Link>
                      </td>
                      {type === 'EDIT' && (
                        <td className="px-6 py-3.5 text-sm text-text-light">
                          {draft.originTitle ?? `#${draft.ctntNo}`}
                        </td>
                      )}
                      <td className="px-6 py-3.5 text-sm text-text-light">{formatDraftTime(draft)}</td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3 text-sm">
                          <Link href={draftHref(draft)} className="text-primary hover:underline">이어서 작성</Link>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(draft.draftNo)}
                            aria-label={`${title} 초안 삭제`}
                            className="text-text-light hover:text-danger transition-colors"
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {drafts.length === 0 && (
            <div className="p-12 text-center">
              <p className="text-text-light">임시저장한 초안이 없습니다.</p>
            </div>
          )}

          <div className="px-6 py-4 border-t border-border">
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={changePage} />
          </div>
        </div>
      )}
    </div>
  );
}
