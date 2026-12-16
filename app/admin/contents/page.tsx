'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import ConfirmModal from '@/components/ConfirmModal';
import { contentsApi } from '@/lib/api/contents';
import { tagsApi } from '@/lib/api/tags';
import AlertMessage from '@/components/AlertMessage';
import { Content, ContentSearchType, Tag, isDeletedContent, pageItems, pageTotalElements, pageTotalPages } from '@/lib/api/types';
import DeletedBadge from '@/components/DeletedBadge';
import { useCategoryList } from '@/lib/hooks/useCategoryList';
import { flattenCategories } from '@/lib/utils/category';

const SEARCH_TYPES: ContentSearchType[] = ['TITLE_CONTENT', 'TITLE', 'CONTENT', 'TAG'];

function parseSearchType(value: string | null): ContentSearchType {
  return SEARCH_TYPES.includes(value as ContentSearchType) ? (value as ContentSearchType) : 'TITLE_CONTENT';
}

function parsePage(value: string | null): number {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : 1;
}

function parseNo(value: string | null): number | null {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : null;
}

/** 목록 URL 조건. cate·tag는 번호로 거르는 필터라 검색어와 함께 쓸 수 있다. */
interface ListQuery {
  type: ContentSearchType;
  q: string;
  cateNo: number | null;
  tagNo: number | null;
  page?: number;
}

/** 목록 조회 결과. 어떤 조회 조건(key)의 결과인지 함께 저장해, 조건이 바뀌면 로딩 중으로 본다. */
interface ListResult {
  key: string;
  posts: Content[];
  totalCount: number;
  totalPages: number;
  error: string;
}

export default function PostsListPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  // 검색 조건은 URL(?type=&q=&cate=&tag=&page=)이 기준이다. 헤더 검색·필터·태그 클릭·페이지 이동 모두 URL을 바꿔 다시 조회한다.
  const appliedQuery = (searchParams.get('q') ?? '').trim();
  const appliedType = parseSearchType(searchParams.get('type'));
  const appliedCateNo = parseNo(searchParams.get('cate'));
  const appliedTagNo = parseNo(searchParams.get('tag'));
  const currentPage = parsePage(searchParams.get('page'));
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${appliedType}|${appliedQuery}|${appliedCateNo}|${appliedTagNo}|${currentPage}|${reloadKey}`;
  const applied: ListQuery = { type: appliedType, q: appliedQuery, cateNo: appliedCateNo, tagNo: appliedTagNo };

  // 입력 중인 검색어·검색 조건. URL이 바뀌면(헤더 검색, 뒤로 가기 등) 그 값으로 맞춘다.
  const [searchQuery, setSearchQuery] = useState(appliedQuery);
  const [searchType, setSearchType] = useState<ContentSearchType>(appliedType);
  const [syncedUrl, setSyncedUrl] = useState(`${appliedType}|${appliedQuery}`);
  if (syncedUrl !== `${appliedType}|${appliedQuery}`) {
    setSyncedUrl(`${appliedType}|${appliedQuery}`);
    setSearchQuery(appliedQuery);
    setSearchType(appliedType);
  }

  const [result, setResult] = useState<ListResult | null>(null);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [tagsError, setTagsError] = useState('');
  const { categories, error: categoryError } = useCategoryList();
  const flatCategories = flattenCategories(categories);
  const [deleteError, setDeleteError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const loading = result?.key !== requestKey;
  const posts = loading ? [] : result.posts;
  const totalCount = result?.totalCount ?? 0;
  const totalPages = result?.totalPages ?? 1;
  const error = deleteError || (!loading ? result.error : '');

  useEffect(() => {
    let cancelled = false;
    const filter = { cateNo: appliedCateNo, tagNo: appliedTagNo };
    const request = appliedQuery
      ? contentsApi.search(appliedType, appliedQuery, currentPage, filter)
      : contentsApi.getList(currentPage, filter);
    request
      .then(res => {
        if (cancelled) return;
        const postList = res.data ? pageItems(res.data) : [];
        setResult({
          key: requestKey,
          posts: postList,
          totalCount: res.data ? pageTotalElements(res.data, postList.length) : 0,
          totalPages: res.data ? pageTotalPages(res.data, postList.length) : 1,
          error: '',
        });
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setResult({ key: requestKey, posts: [], totalCount: 0, totalPages: 1, error: e instanceof Error ? e.message : '오류가 발생했습니다.' });
      });
    return () => { cancelled = true; };
  }, [appliedType, appliedQuery, appliedCateNo, appliedTagNo, currentPage, requestKey]);

  // 태그 필터 드롭다운에 쓸 전체 태그 목록
  useEffect(() => {
    let cancelled = false;
    tagsApi.getAll()
      .then(tags => { if (!cancelled) setAllTags(tags); })
      .catch((e: unknown) => { if (!cancelled) setTagsError(e instanceof Error ? e.message : '태그 목록을 불러오지 못했습니다.'); });
    return () => { cancelled = true; };
  }, []);

  function navigate({ type, q, cateNo, tagNo, page = 1 }: ListQuery) {
    const params = new URLSearchParams();
    const query = q.trim();
    if (query) {
      params.set('type', type);
      params.set('q', query);
    }
    if (cateNo) params.set('cate', String(cateNo));
    if (tagNo) params.set('tag', String(tagNo));
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    setDeleteError('');
    router.push(qs ? `/admin/contents?${qs}` : '/admin/contents');
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate({ ...applied, type: searchType, q: searchQuery });
  }

  /** 태그 칩 클릭. 이미 적용된 태그를 다시 누르면 필터를 해제한다. */
  function toggleTagFilter(tagNo: number) {
    navigate({ ...applied, tagNo: appliedTagNo === tagNo ? null : tagNo });
  }

  function resetSearch() {
    setSearchQuery('');
    setSearchType('TITLE_CONTENT');
    navigate({ type: 'TITLE_CONTENT', q: '', cateNo: null, tagNo: null });
  }

  const filtered = !!(appliedQuery || appliedCateNo || appliedTagNo);
  const appliedCateName = flatCategories.find(c => c.cateNo === appliedCateNo)?.cateNm;
  const appliedTagName = allTags.find(t => t.tagNo === appliedTagNo)?.tagName;
  const filterLabel = [
    appliedCateNo && `${appliedCateName ?? `#${appliedCateNo}`} 카테고리`,
    appliedTagNo && `#${appliedTagName ?? appliedTagNo} 태그`,
    appliedQuery && `'${appliedQuery}' 검색`,
  ].filter(Boolean).join(' · ');

  async function deletePost(ctntNo: number) {
    setDeleteError('');
    try {
      await contentsApi.delete(ctntNo);
      setReloadKey(k => k + 1);
    } catch (e: unknown) {
      setDeleteError('삭제 실패: ' + (e instanceof Error ? e.message : '오류가 발생했습니다.'));
    } finally {
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      {confirmDelete !== null && (
        <ConfirmModal
          message="정말 삭제하시겠습니까?"
          onConfirm={() => deletePost(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">게시물 관리</h1>
          <p className="mt-1 text-sm text-text-light">
            {filtered ? `${filterLabel} 결과 ${totalCount}개` : `총 ${totalCount}개의 게시물`}
          </p>
        </div>
        <Link
          href="/admin/contents/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium
            hover:bg-primary-hover transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          새 글 작성
        </Link>
      </div>

      {/* Search */}
      <div className="mb-6 border rounded-lg shadow-sm bg-card border-border">
        <form onSubmit={handleSearch} className="flex gap-2 p-4">
          <label htmlFor="post-search-type" className="sr-only">검색 조건</label>
          <select
            id="post-search-type"
            value={searchType}
            onChange={(e) => setSearchType(e.target.value as ContentSearchType)}
            className="px-3 py-2 text-sm border rounded-lg outline-none border-border text-text bg-bg"
          >
            <option value="TITLE_CONTENT">제목+내용</option>
            <option value="TITLE">제목</option>
            <option value="CONTENT">내용</option>
            <option value="TAG">태그명</option>
          </select>
          <div className="flex items-center flex-1 min-w-0 px-3 py-2 border rounded-lg bg-bg border-border">
            <label htmlFor="post-search-query" className="sr-only">검색어</label>
            <svg
              className="flex-shrink-0 w-4 h-4 mr-2 text-text-light"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              id="post-search-query"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchType === 'TAG' ? '태그명 일부를 입력하세요...' : '검색어를 입력하세요...'}
              className="w-full text-sm bg-transparent border-none outline-none text-text"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white transition-colors rounded-lg bg-primary hover:bg-primary-hover"
          >
            검색
          </button>
          {(searchQuery || filtered) && (
            <button
              type="button"
              onClick={resetSearch}
              className="px-4 py-2 text-sm transition-colors border rounded-lg border-border text-text-light hover:bg-bg"
            >
              초기화
            </button>
          )}
        </form>
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          <label htmlFor="post-filter-cate" className="sr-only">카테고리 필터</label>
          <select
            id="post-filter-cate"
            value={appliedCateNo ?? ''}
            onChange={(e) => navigate({ ...applied, cateNo: parseNo(e.target.value) })}
            className="px-3 py-2 text-sm border rounded-lg outline-none border-border text-text bg-bg"
          >
            <option value="">{categoryError ? '카테고리를 불러오지 못했습니다' : '전체 카테고리'}</option>
            {appliedCateNo && !appliedCateName && <option value={appliedCateNo}>#{appliedCateNo}</option>}
            {flatCategories.map(cat => (
              <option key={cat.cateNo} value={cat.cateNo}>
                {'\u00a0\u00a0'.repeat(cat._depth)}{cat.cateNm}
              </option>
            ))}
          </select>
          <label htmlFor="post-filter-tag" className="sr-only">태그 필터</label>
          <select
            id="post-filter-tag"
            value={appliedTagNo ?? ''}
            onChange={(e) => navigate({ ...applied, tagNo: parseNo(e.target.value) })}
            className="px-3 py-2 text-sm border rounded-lg outline-none border-border text-text bg-bg"
          >
            <option value="">{tagsError ? '태그 목록을 불러오지 못했습니다' : '전체 태그'}</option>
            {/* URL로 들어온 태그가 목록에 없더라도(삭제된 태그 등) 현재 조건을 보여준다. */}
            {appliedTagNo && !appliedTagName && <option value={appliedTagNo}>#{appliedTagNo}</option>}
            {allTags.map(tag => (
              <option key={tag.tagNo} value={tag.tagNo}>
                {tag.tagName}{tag.tagCount !== undefined ? ` (${tag.tagCount})` : ''}
              </option>
            ))}
          </select>
        </div>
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
                  <th scope="col" className="w-10 px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">No</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">제목</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">작성자</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">작성일</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">수정일</th>
                  <th scope="col" className="px-6 py-3 text-xs font-medium tracking-wider text-left uppercase text-text-light">액션</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => {
                  const deleted = isDeletedContent(post);
                  return (
                  <tr
                    key={post.ctntNo}
                    className={`transition-colors border-b border-border last:border-b-0 hover:bg-bg/50 ${deleted ? 'bg-bg/40' : ''}`}
                  >
                    <td className="px-6 py-3.5 text-sm text-text-light">{post.ctntNo}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        {deleted ? (
                          <span className="text-sm font-medium text-text-light line-through">{post.title}</span>
                        ) : (
                          <Link
                            href={`/admin/contents/${post.ctntNo}`}
                            className="text-sm font-medium transition-colors text-text hover:text-primary"
                          >
                            {post.title}
                          </Link>
                        )}
                        {deleted && <DeletedBadge />}
                      </div>
                      {(post.tags?.length ?? 0) > 0 && (
                        <ul className="flex flex-wrap gap-1 mt-1.5" aria-label={`${post.title} 태그`}>
                          {post.tags!.map(tag => {
                            const active = appliedTagNo === tag.tagNo;
                            return (
                              <li key={tag.tagNo}>
                                <button
                                  type="button"
                                  onClick={() => toggleTagFilter(tag.tagNo)}
                                  aria-pressed={active}
                                  title={active ? '태그 필터 해제' : `'${tag.tagName}' 태그로 필터`}
                                  className={`px-2 py-0.5 rounded-full text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1
                                    ${active ? 'bg-primary text-white' : 'bg-primary/10 text-primary hover:bg-primary/20'}`}
                                >
                                  #{tag.tagName}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="text-sm text-text-light">{post.inpUser || '-'}</span>
                    </td>
                    <td className="px-6 py-3.5 text-sm text-text-light">
                      {post.inpDttm ? new Date(post.inpDttm).toLocaleDateString('ko-KR') : '-'}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-text-light">
                      {post.updDttm ? new Date(post.updDttm).toLocaleDateString('ko-KR') : '-'}
                    </td>
                    <td className="px-6 py-3.5">
                      {deleted ? (
                        // 삭제된 글은 수정·재삭제 요청이 모두 404가 되므로 액션을 노출하지 않는다.
                        <span className="text-sm text-text-light" aria-label="삭제된 게시물은 수정할 수 없습니다">-</span>
                      ) : (
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/contents/${post.ctntNo}`}
                          aria-label={`${post.title} 수정`}
                          title="수정"
                          className="p-1.5 text-text-light hover:text-primary transition-colors rounded-lg hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </Link>
                        <button
                          onClick={() => setConfirmDelete(post.ctntNo)}
                          aria-label={`${post.title} 삭제`}
                          title="삭제"
                          className="p-1.5 text-text-light hover:text-danger transition-colors rounded-lg hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-danger focus-visible:outline-offset-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {posts.length === 0 && (
            <div className="p-12 text-center">
              <p className="text-text-light">게시물이 없습니다.</p>
            </div>
          )}

          <div className="px-6 py-4 border-t border-border">
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={(page) => navigate({ ...applied, page })} />
          </div>
        </div>
      )}
    </div>
  );
}
