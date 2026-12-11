'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { contentsApi } from '@/lib/api/contents';
import { draftsApi, saveContentDraft, toDraftTags } from '@/lib/api/drafts';
import TipTapEditor from '@/components/TipTapEditor';
import { flattenCategories } from '@/lib/utils/category';
import { markdownToPlainText } from '@/lib/utils/text';
import { useCategoryList } from '@/lib/hooks/useCategoryList';
import { useDraftAutosave, hasUnsavedContent } from '@/lib/hooks/useDraftAutosave';
import AlertMessage from '@/components/AlertMessage';
import DraftRestoreBanner from '@/components/DraftRestoreBanner';
import AutosaveStatus from '@/components/AutosaveStatus';
import PostSettingsDrawer from '@/components/PostSettingsDrawer';
import BlogPreview from '@/components/BlogPreview';
import { Thumbnail, thumbnailFrom, toThumbnailFields } from '@/lib/api/types';

const DRAFT_KEY = 'ztlog:draft:contents:new';

function parseDraftNo(value: string | null): number | null {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : null;
}

export default function PostCreatePage() {
  const draftParam = useSearchParams().get('draft');
  // 같은 경로에서 ?draft 값만 바뀌어도(예: 초안 편집 중 사이드바의 "새 글 작성") 상태가 섞이지 않도록 새로 마운트한다.
  return <PostCreateForm key={draftParam ?? 'new'} initialDraftNo={parseDraftNo(draftParam)} />;
}

function PostCreateForm({ initialDraftNo }: { initialDraftNo: number | null }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  // 부제목은 본문에서 파생되는 값이므로 state로 따로 두지 않고 렌더 시 계산
  const subTitle = useMemo(() => markdownToPlainText(body), [body]);
  const [selectedTags, setSelectedTags] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selectedCateNo, setSelectedCateNo] = useState<number | null>(null);
  const [thumbnail, setThumbnail] = useState<Thumbnail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  // 서버 초안 번호 — 초안 목록에서 열었거나 한 번 임시저장한 뒤에 채워진다.
  const [draftNo, setDraftNo] = useState<number | null>(initialDraftNo);
  const [draftLoading, setDraftLoading] = useState(initialDraftNo !== null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const { categories: allCategories, error: categoryError } = useCategoryList();
  const router = useRouter();
  const { pendingDraft, lastSavedAt, saveDraft, clearDraft, dismissDraft } = useDraftAutosave(
    initialDraftNo !== null ? `ztlog:draft:contents:draft:${initialDraftNo}` : DRAFT_KEY
  );

  useEffect(() => {
    if (initialDraftNo === null) return;
    let cancelled = false;
    draftsApi.getDetail(initialDraftNo)
      .then(res => {
        const draft = res.data;
        if (cancelled || !draft) return;
        // 발행글 수정 초안은 수정 화면에서 연다.
        if (draft.ctntNo) {
          router.replace(`/admin/contents/${draft.ctntNo}?draft=${draft.draftNo}`);
          return;
        }
        setTitle(draft.title ?? '');
        setBody(draft.body ?? '');
        setSelectedCateNo(draft.cateNo ?? null);
        setSelectedTags((draft.tags ?? []).flatMap(t => (t.tagNo ? [t.tagNo] : [])));
        setThumbnail(thumbnailFrom(draft));
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setDraftNo(null);
        setError(e instanceof Error ? e.message : '초안을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setDraftLoading(false);
      });
    return () => { cancelled = true; };
  }, [initialDraftNo, router]);

  // 세션 만료 등으로 작성 내용이 사라지지 않도록 로컬에 자동 임시저장
  useEffect(() => {
    if (draftLoading) return;
    saveDraft({ title, subTitle, body, cateNo: selectedCateNo, tagNos: selectedTags, thumbnail });
  }, [draftLoading, title, subTitle, body, selectedCateNo, selectedTags, thumbnail, saveDraft]);

  // 저장하지 않은 내용이 있는 상태로 탭을 닫거나 이동하면 경고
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
    setBody(pendingDraft.body);
    setSelectedCateNo(pendingDraft.cateNo);
    setSelectedTags(pendingDraft.tagNos);
    setThumbnail(pendingDraft.thumbnail ?? null);
    dismissDraft();
  }

  async function buildDraftRequest(no: number | null) {
    return {
      draftNo: no ?? undefined,
      title: title.trim(),
      subTitle: subTitle.trim(),
      body,
      cateNo: selectedCateNo,
      tags: await toDraftTags(selectedTags),
      // 초안 저장은 보낸 값으로 덮어쓰므로 썸네일이 없으면 null로 비운다.
      ...toThumbnailFields(thumbnail),
    };
  }

  async function saveToServer() {
    if (!hasUnsavedContent(title, body)) {
      setError('임시저장할 내용이 없습니다.');
      return;
    }
    setDraftSaving(true);
    setError('');
    setNotice('');
    try {
      const savedNo = await saveContentDraft(await buildDraftRequest(draftNo));
      setDraftNo(savedNo);
      setNotice('임시저장했습니다. 임시저장 목록에서 이어서 작성할 수 있습니다.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '임시저장 중 오류가 발생했습니다.');
    } finally {
      setDraftSaving(false);
    }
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
        // 서버 초안이 있으면 현재 내용으로 갱신한 뒤 발행한다. 발행하면 백엔드가 초안을 지운다.
        await saveContentDraft(await buildDraftRequest(draftNo));
        await draftsApi.publish(draftNo);
      } else {
        await contentsApi.create({
          title: title.trim(),
          subTitle: subTitle.trim(),
          body,
          cateNo: selectedCateNo,
          tags: selectedTags.map(tagNo => ({ tagNo })),
          ...toThumbnailFields(thumbnail),
        });
      }
      clearDraft();
      router.push('/admin/contents');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '저장 중 오류가 발생했습니다.');
      setDrawerOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="-m-6 p-6 min-h-[calc(100vh-4rem)] bg-card">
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
            disabled={saving || draftSaving || draftLoading}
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
            disabled={saving || draftLoading}
            className="px-4 py-1.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            발행
          </button>
        </div>
      </div>

      <div className={showPreview ? 'grid grid-cols-1 xl:grid-cols-2 gap-10 max-w-[1440px] mx-auto' : 'max-w-[760px] mx-auto'}>
        <div>
          {pendingDraft && (
            <DraftRestoreBanner savedAt={pendingDraft.savedAt} onRestore={restoreDraft} onDiscard={clearDraft} />
          )}

          {error && <AlertMessage message={error} />}
          {notice && (
            <p role="status" className="mb-4 rounded-lg border border-success/20 bg-success/10 px-4 py-3 text-sm text-success">
              {notice}
            </p>
          )}
          {draftLoading && (
            <p role="status" aria-live="polite" className="mb-4 text-sm text-text-light">초안을 불러오는 중...</p>
          )}

          <label htmlFor="title" className="sr-only">제목</label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="제목을 입력하세요"
            maxLength={100}
            disabled={saving}
            className="w-full py-2 bg-transparent text-3xl md:text-4xl leading-normal md:leading-normal font-bold text-text placeholder:text-text-light/60 focus:outline-none disabled:opacity-50"
          />

          <TipTapEditor
            value={body}
            onChange={setBody}
            disabled={saving}
            placeholder="이야기를 들려주세요..."
          />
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
        heading="발행 설정"
        categories={flattenCategories(allCategories)}
        categoryError={categoryError}
        selectedCateNo={selectedCateNo}
        onCateNoChange={setSelectedCateNo}
        selectedTags={selectedTags}
        onTagsChange={setSelectedTags}
        thumbnail={thumbnail}
        onThumbnailChange={setThumbnail}
        onSubmit={submitPost}
        submitLabel="발행"
        saving={saving}
      />
    </div>
  );
}
