'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { contentsApi } from '@/lib/api/contents';
import { draftsApi, findEditDraft, parseDraftTime, saveContentDraft, toDraftTags } from '@/lib/api/drafts';
import { Content, ContentDraft, Thumbnail, isDeletedContent, thumbnailFrom, toThumbnailFields } from '@/lib/api/types';
import TipTapEditor from '@/components/TipTapEditor';
import { flattenCategories } from '@/lib/utils/category';
import { markdownToPlainText } from '@/lib/utils/text';
import { useCategoryList } from '@/lib/hooks/useCategoryList';
import { useDraftAutosave, hasUnsavedContent } from '@/lib/hooks/useDraftAutosave';
import AlertMessage from '@/components/AlertMessage';
import ConfirmModal from '@/components/ConfirmModal';
import DraftRestoreBanner from '@/components/DraftRestoreBanner';
import AutosaveStatus from '@/components/AutosaveStatus';
import PostSettingsDrawer from '@/components/PostSettingsDrawer';
import BlogPreview from '@/components/BlogPreview';

export default function PostEditPage() {
  const params = useParams();
  const router = useRouter();
  // 임시저장 목록에서 연 경우 ?draft=번호가 붙는다. 이때는 초안 내용을 바로 채운다.
  const openDraftNo = useSearchParams().get('draft');
  // Number('')는 0이 되어 isNaN 가드를 통과하므로 양의 정수 형태만 허용한다.
  const ctntNo = typeof params.id === 'string' && /^[1-9]\d*$/.test(params.id) ? Number(params.id) : NaN;

  const [post, setPost] = useState<Content | null>(null);
  const [title, setTitle] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [body, setBody] = useState('');
  const [selectedTags, setSelectedTags] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selectedCateNo, setSelectedCateNo] = useState<number | null>(null);
  const [categoryUnknown, setCategoryUnknown] = useState(false);
  const [thumbnail, setThumbnail] = useState<Thumbnail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  // 이 게시물의 서버 수정 초안 — 백엔드가 게시물당 하나만 허용하므로 임시저장은 항상 이 초안을 덮어쓴다.
  const [draftNo, setDraftNo] = useState<number | null>(null);
  const [serverDraft, setServerDraft] = useState<ContentDraft | null>(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { categories: allCategories, error: categoryError } = useCategoryList();
  const { pendingDraft, lastSavedAt, saveDraft, clearDraft, dismissDraft } = useDraftAutosave(`ztlog:draft:contents:edit:${ctntNo}`);

  useEffect(() => {
    if (isNaN(ctntNo)) {
      router.push('/admin/contents');
      return;
    }
    async function loadData() {
      try {
        const contentRes = await contentsApi.getDetail(ctntNo);

        if (contentRes.data) {
          const postData = contentRes.data;
          setPost(postData);
          setTitle(postData.title || '');
          const bodyContent = postData.body || '';
          setBody(bodyContent);
          const subTitleValue = postData.subTitle || markdownToPlainText(bodyContent);
          setSubTitle(subTitleValue);
          const linkedTags = postData.tags || [];
          if (linkedTags.length > 0) {
            setSelectedTags(linkedTags.map(t => t.tagNo));
          }
          // 상세 응답에 cateNo가 없는 서버(백엔드 수정 반영 전)에서는 기존 카테고리를 채울 수 없어 다시 선택하도록 안내한다.
          if (postData.cateNo) setSelectedCateNo(postData.cateNo);
          else setCategoryUnknown(true);
          setThumbnail(thumbnailFrom(postData));
        }

        // 초안 조회 실패(초안 테이블 미적용 서버 등)는 게시물 수정을 막지 않는다.
        const editDraft = await findEditDraft(ctntNo).catch(() => null);
        if (editDraft) {
          setDraftNo(editDraft.draftNo);
          const detail = await draftsApi.getDetail(editDraft.draftNo).then(r => r.data ?? editDraft).catch(() => editDraft);
          if (openDraftNo === String(editDraft.draftNo)) applyDraft(detail);
          else setServerDraft(detail);
        }
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : '오류가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 게시물 번호가 바뀔 때만 다시 불러온다.
  }, [ctntNo]);

  function applyDraft(draft: ContentDraft) {
    setTitle(draft.title ?? '');
    const draftBody = draft.body ?? '';
    setBody(draftBody);
    setSubTitle(draft.subTitle || markdownToPlainText(draftBody));
    if (draft.cateNo) {
      setSelectedCateNo(draft.cateNo);
      setCategoryUnknown(false);
    }
    setSelectedTags((draft.tags ?? []).flatMap(t => (t.tagNo ? [t.tagNo] : [])));
    setThumbnail(thumbnailFrom(draft));
    setServerDraft(null);
  }

  async function discardServerDraft() {
    setConfirmDiscard(false);
    if (draftNo === null) return;
    setError('');
    try {
      await draftsApi.delete(draftNo);
      setDraftNo(null);
      setServerDraft(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '초안 삭제 중 오류가 발생했습니다.');
    }
  }

  // 서버는 썸네일 필드가 null이면 기존 값을 유지하므로, 원래 있던 썸네일을 지웠을 때만 빈 값을 보내 삭제한다.
  function thumbnailRequestFields() {
    return toThumbnailFields(thumbnail, thumbnailFrom(post) !== null);
  }

  async function buildDraftRequest() {
    return {
      draftNo: draftNo ?? undefined,
      ctntNo,
      title: title.trim(),
      subTitle,
      body,
      cateNo: selectedCateNo,
      tags: await toDraftTags(selectedTags),
      ...thumbnailRequestFields(),
    };
  }

  async function saveToServer() {
    setDraftSaving(true);
    setError('');
    setNotice('');
    try {
      const savedNo = await saveContentDraft(await buildDraftRequest());
      setDraftNo(savedNo);
      // 서버 초안을 현재 내용으로 덮어썼으므로 불러오기 안내는 더 필요 없다.
      setServerDraft(null);
      setNotice('임시저장했습니다. 발행 전까지 게시물에는 반영되지 않습니다.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '임시저장 중 오류가 발생했습니다.');
    } finally {
      setDraftSaving(false);
    }
  }

  function handleBodyChange(markdown: string) {
    setBody(markdown);
    setSubTitle(markdownToPlainText(markdown));
  }

  // 게시물 로딩이 끝나고, 복구 여부를 아직 결정하지 않은 임시저장 내용이 없을 때만 자동 임시저장 시작
  // (그렇지 않으면 서버에서 막 불러온 내용이 곧바로 로컬 임시저장 내용을 덮어써 복구할 수 없게 됨)
  useEffect(() => {
    if (loading || pendingDraft) return;
    saveDraft({ title, subTitle, body, cateNo: selectedCateNo, tagNos: selectedTags, thumbnail });
  }, [loading, pendingDraft, title, subTitle, body, selectedCateNo, selectedTags, thumbnail, saveDraft]);

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (saving || !hasUnsavedContent(title, body)) return;
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [title, body, saving]);

  function restoreDraft() {
    if (!pendingDraft) return;
    setTitle(pendingDraft.title);
    setSubTitle(pendingDraft.subTitle);
    setBody(pendingDraft.body);
    setSelectedCateNo(pendingDraft.cateNo);
    setSelectedTags(pendingDraft.tagNos);
    // 썸네일 필드가 생기기 전에 저장된 임시저장이면 현재 썸네일을 그대로 둔다.
    if (pendingDraft.thumbnail !== undefined) setThumbnail(pendingDraft.thumbnail);
    dismissDraft();
  }

  function openPublishSettings() {
    if (!title.trim() || !body.trim()) {
      setError('제목과 내용을 입력해주세요.');
      return;
    }
    setError('');
    setDrawerOpen(true);
  }

  async function submitPost() {
    setSaving(true);
    setError('');
    try {
      if (draftNo !== null) {
        // 수정 초안이 있으면 현재 내용으로 갱신한 뒤 발행한다. 발행하면 백엔드가 초안을 지워 오래된 초안이 남지 않는다.
        await saveContentDraft(await buildDraftRequest());
        await draftsApi.publish(draftNo);
      } else {
        await contentsApi.update({
          ctntNo,
          title: title.trim(),
          subTitle,
          body,
          cateNo: selectedCateNo,
          tags: selectedTags.map(tagNo => ({ tagNo })),
          ...thumbnailRequestFields(),
        });
      }
      clearDraft();
      router.push('/admin/contents');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '수정 중 오류가 발생했습니다.');
      setDrawerOpen(false);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="py-20 text-center text-text-light">
        로딩 중...
      </div>
    );
  }
  if (!post) return null;
  // 목록에서는 링크를 막지만 URL로 직접 들어올 수 있다. 삭제된 글은 저장 요청이 404가 되므로 수정을 막는다.
  const deleted = isDeletedContent(post);

  return (
    <div className="-m-6 p-6 min-h-[calc(100vh-4rem)] bg-card">
      {confirmDiscard && (
        <ConfirmModal
          message="임시저장한 수정 초안을 삭제하시겠습니까?"
          onConfirm={discardServerDraft}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}
      {/* 상단 앱바 */}
      <div className="sticky top-16 z-20 -mx-6 mb-4 flex items-center justify-between gap-4 border-b border-border bg-card/95 px-6 py-3 backdrop-blur">
        <Link
          href="/admin/contents"
          className="flex items-center gap-1 text-sm text-text-light hover:text-text transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          목록
        </Link>
        <div className="flex items-center gap-4">
          <AutosaveStatus lastSavedAt={lastSavedAt} />
          <button
            type="button"
            onClick={saveToServer}
            disabled={saving || draftSaving || deleted}
            className="px-3 py-1.5 rounded-lg font-medium text-sm text-text-light hover:bg-bg hover:text-text transition-colors disabled:opacity-50"
          >
            {draftSaving ? '저장 중...' : '임시저장'}
          </button>
          <button
            type="button"
            onClick={() => setShowPreview(p => !p)}
            aria-pressed={showPreview}
            className={`px-3 py-1.5 rounded-lg font-medium text-sm transition-colors
              ${showPreview ? 'bg-primary/10 text-primary' : 'text-text-light hover:bg-bg hover:text-text'}`}
          >
            미리보기
          </button>
          <button
            type="button"
            onClick={openPublishSettings}
            disabled={saving || deleted}
            className="px-4 py-1.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            수정 완료
          </button>
        </div>
      </div>

      <div className={showPreview ? 'grid grid-cols-1 xl:grid-cols-2 gap-10 max-w-[1440px] mx-auto' : 'max-w-[760px] mx-auto'}>
        <div>
          {serverDraft && !deleted && (
            <DraftRestoreBanner
              source="server"
              savedAt={parseDraftTime(serverDraft.updDttm ?? serverDraft.inpDttm)}
              onRestore={() => applyDraft(serverDraft)}
              onDiscard={() => setConfirmDiscard(true)}
            />
          )}
          {pendingDraft && (
            <DraftRestoreBanner savedAt={pendingDraft.savedAt} onRestore={restoreDraft} onDiscard={clearDraft} />
          )}

          {deleted && <AlertMessage message="삭제된 게시물이라 수정할 수 없습니다." />}
          {error && <AlertMessage message={error} />}
          {notice && (
            <p role="status" className="mb-4 rounded-lg border border-success/20 bg-success/10 px-4 py-3 text-sm text-success">
              {notice}
            </p>
          )}

          <label htmlFor="edit-title" className="sr-only">제목</label>
          <input
            id="edit-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="제목을 입력하세요"
            maxLength={100}
            disabled={saving}
            className="w-full py-2 bg-transparent text-3xl md:text-4xl leading-normal md:leading-normal font-bold text-text placeholder:text-text-light/60 focus:outline-none disabled:opacity-50"
          />

          <TipTapEditor value={body} onChange={handleBodyChange} disabled={saving} />
        </div>

        {showPreview && (
          <div className="xl:border-l xl:border-border xl:pl-10">
            <BlogPreview title={title} markdown={body} />
          </div>
        )}
      </div>

      <PostSettingsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        heading="수정 설정"
        categories={flattenCategories(allCategories)}
        categoryError={categoryError}
        categoryHint={
          categoryUnknown && selectedCateNo === null
            ? '기존 카테고리를 불러오지 못했습니다. 카테고리를 다시 선택해주세요.'
            : undefined
        }
        selectedCateNo={selectedCateNo}
        onCateNoChange={setSelectedCateNo}
        selectedTags={selectedTags}
        onTagsChange={setSelectedTags}
        thumbnail={thumbnail}
        onThumbnailChange={setThumbnail}
        ctntNo={ctntNo}
        onSubmit={submitPost}
        submitLabel="수정 완료"
        saving={saving}
      />
    </div>
  );
}
