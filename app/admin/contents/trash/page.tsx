'use client';

import { useEffect, useRef, useState } from 'react';
import Pagination from '@/components/Pagination';
import ConfirmModal from '@/components/ConfirmModal';
import AlertMessage from '@/components/AlertMessage';
import { contentsApi } from '@/lib/api/contents';
import { ApiError } from '@/lib/api/client';
import { Content, pageItems, pageTotalElements, pageTotalPages } from '@/lib/api/types';
import { useCategoryList } from '@/lib/hooks/useCategoryList';
import { flattenCategories } from '@/lib/utils/category';

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : '오류가 발생했습니다.';
}

function formatDate(value?: string): string {
  return value ? new Date(value).toLocaleString('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }) : '-';
}

interface RestoreCategoryModalProps {
  post: Content;
  categories: ReturnType<typeof flattenCategories>;
  categoryError: string;
  onConfirm: (cateNo: number) => void;
  onCancel: () => void;
}

/** 원래 카테고리가 삭제된 글을 복구할 때 새 카테고리를 고른다. */
function RestoreCategoryModal({ post, categories, categoryError, onConfirm, onCancel }: RestoreCategoryModalProps) {
  const [cateNo, setCateNo] = useState('');
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    selectRef.current?.focus();
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} aria-hidden="true" />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-category-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (cateNo) onConfirm(Number(cateNo));
        }}
        className="relative w-full max-w-sm p-6 mx-4 border rounded-lg shadow-xl bg-card border-border"
      >
        <h2 id="restore-category-title" className="mb-1 text-sm font-semibold text-text">복구할 카테고리 선택</h2>
        <p className="mb-4 text-sm text-text-light">
          &lsquo;{post.title}&rsquo;의 카테고리가 삭제되었습니다. 복구할 카테고리를 선택하세요.
        </p>
        <label htmlFor="restore-category" className="sr-only">카테고리</label>
        <select
          id="restore-category"
          ref={selectRef}
          value={cateNo}
          onChange={(e) => setCateNo(e.target.value)}
          className="w-full px-3 py-2 mb-5 text-sm border rounded-lg outline-none border-border text-text bg-bg"
        >
          <option value="" disabled>{categoryError ? '카테고리를 불러오지 못했습니다' : '카테고리를 선택하세요'}</option>
          {categories.map(cat => (
            <option key={cat.cateNo} value={cat.cateNo}>
              {'  '.repeat(cat._depth)}{cat.cateNm}
            </option>
          ))}
        </select>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm transition-colors border rounded-lg border-border text-text-light hover:bg-bg"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={!cateNo}
            className="px-4 py-2 text-sm text-white transition-colors rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
          >
            복구
          </button>
        </div>
      </form>
    </div>
  );
}

export default function TrashListPage() {
  const [posts, setPosts] = useState<Content[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyNo, setBusyNo] = useState<number | null>(null);
  const [confirmPurge, setConfirmPurge] = useState<Content | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Content | null>(null);
  const { categories, error: categoryError } = useCategoryList();

  // 복구·완전 삭제 후 같은 페이지를 다시 불러올 때 올린다.
  const [reloadKey, setReloadKey] = useState(0);

  // 로딩·오류 초기화는 목록을 바꾸는 쪽(페이지 변경, 복구·삭제)에서 한다. effect 안에서는 응답이 온 뒤에만 상태를 바꾼다.
  useEffect(() => {
    let cancelled = false;
    contentsApi.getTrashList(currentPage)
      .then(res => {
        if (cancelled) return;
        const data = res.data;
        const list = data ? pageItems(data) : [];
        setPosts(list);
        setTotalCount(data ? pageTotalElements(data, list.length) : 0);
        setTotalPages(data ? pageTotalPages(data, list.length) : 1);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setPosts([]);
        setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [currentPage, reloadKey]);

  function changePage(page: number) {
    if (page === currentPage) return;
    setLoading(true);
    setError('');
    setNotice('');
    setCurrentPage(page);
  }

  /** 처리한 글이 목록에서 빠지므로 다시 불러온다. 마지막 항목이었다면 앞 페이지로 이동한다. */
  function reloadAfterRemoval() {
    setLoading(true);
    if (posts.length === 1 && currentPage > 1) setCurrentPage(currentPage - 1);
    else setReloadKey(k => k + 1);
  }

  async function restore(post: Content, cateNo?: number) {
    setRestoreTarget(null);
    setError('');
    setNotice('');
    setBusyNo(post.ctntNo);
    try {
      await contentsApi.restore(post.ctntNo, cateNo);
      setNotice(`'${post.title}' 게시물을 복구했습니다.`);
      reloadAfterRemoval();
    } catch (e: unknown) {
      // 원래 카테고리가 삭제된 글은 400으로 거절되므로 카테고리를 골라 다시 요청한다.
      if (e instanceof ApiError && e.status === 400 && cateNo === undefined) {
        setRestoreTarget(post);
      } else {
        setError('복구 실패: ' + errorMessage(e));
        if (e instanceof ApiError && e.status === 404) reloadAfterRemoval();
      }
    } finally {
      setBusyNo(null);
    }
  }

  async function purge(post: Content) {
    setConfirmPurge(null);
    setError('');
    setNotice('');
    setBusyNo(post.ctntNo);
    try {
      await contentsApi.deletePermanently(post.ctntNo);
      setNotice(`'${post.title}' 게시물을 완전히 삭제했습니다.`);
      reloadAfterRemoval();
    } catch (e: unknown) {
      setError('완전 삭제 실패: ' + errorMessage(e));
      if (e instanceof ApiError && e.status === 404) reloadAfterRemoval();
    } finally {
      setBusyNo(null);
    }
  }

  return (
    <div>
      {confirmPurge && (
        <ConfirmModal
          message={`'${confirmPurge.title}' 게시물을 완전히 삭제하시겠습니까?\n본문과 태그 연결, 조회수·댓글 통계가 함께 삭제되며 되돌릴 수 없습니다.`}
          onConfirm={() => purge(confirmPurge)}
          onCancel={() => setConfirmPurge(null)}
        />
      )}
      {restoreTarget && (
        <RestoreCategoryModal
          post={restoreTarget}
          categories={flattenCategories(categories)}
          categoryError={categoryError}
          onConfirm={(cateNo) => restore(restoreTarget, cateNo)}
          onCancel={() => setRestoreTarget(null)}
        />
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">휴지통</h1>
        <p className="mt-1 text-sm text-text-light">삭제된 게시물 {totalCount}개 · 복구하거나 완전히 삭제할 수 있습니다. 삭제한 지 30일이 지나면 자동으로 완전 삭제됩니다.</p>
      </div>

      {error && <AlertMessage message={error} />}
      {notice && (
        <p role="status" className="px-4 py-3 mb-4 text-sm border rounded-lg bg-primary/10 border-primary/30 text-primary">{notice}</p>
      )}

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
                  <th scope="col" className="w-10 px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">No</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">제목</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">작성자</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">삭제일</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">액션</th>
                </tr>
              </thead>
              <tbody>
                {posts.map(post => (
                  <tr key={post.ctntNo} className="transition-colors border-b border-border last:border-b-0 hover:bg-bg/50">
                    <td className="px-6 py-3.5 text-sm text-text-light">{post.ctntNo}</td>
                    <td className="px-6 py-3.5">
                      <span className="text-sm font-medium text-text">{post.title}</span>
                      {(post.tags?.length ?? 0) > 0 && (
                        <ul className="flex flex-wrap gap-1 mt-1.5" aria-label={`${post.title} 태그`}>
                          {post.tags!.map(tag => (
                            <li key={tag.tagNo} className="px-2 py-0.5 rounded-full text-xs bg-bg text-text-light">#{tag.tagName}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-text-light">{post.inpUser || '-'}</td>
                    <td className="px-6 py-3.5 text-sm text-text-light">{formatDate(post.updDttm)}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3 text-sm">
                        <button
                          type="button"
                          onClick={() => restore(post)}
                          disabled={busyNo !== null}
                          aria-label={`${post.title} 복구`}
                          className="text-primary hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          복구
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPurge(post)}
                          disabled={busyNo !== null}
                          aria-label={`${post.title} 완전 삭제`}
                          className="transition-colors text-text-light hover:text-danger disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          완전 삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {posts.length === 0 && (
            <div className="p-12 text-center">
              <p className="text-text-light">휴지통이 비어 있습니다.</p>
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
