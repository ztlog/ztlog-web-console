'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Thumbnail } from '@/lib/api/types';

export interface PostDraft {
  title: string;
  subTitle: string;
  body: string;
  cateNo: number | null;
  tagNos: number[];
  /** 대표 이미지 — 이 필드가 생기기 전에 저장된 임시저장에는 없다. */
  thumbnail?: Thumbnail | null;
  savedAt: number;
}

const DEBOUNCE_MS = 3000;

function readDraft(storageKey: string): PostDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    // 손상된 데이터나 접근 불가 환경(프라이빗 모드 등)은 조용히 무시
    return null;
  }
}

function isMeaningful(title: string, body: string): boolean {
  const trimmedBody = body.trim();
  return title.trim() !== '' || (trimmedBody !== '' && trimmedBody !== '<p></p>');
}

/**
 * 게시물 작성/수정 중 내용을 브라우저 localStorage에 자동 임시저장한다.
 * 세션 만료로 강제 로그아웃되거나 탭이 실수로 닫혀도 마지막 입력 내용을 복구할 수 있게 한다.
 */
export function useDraftAutosave(storageKey: string) {
  // 복구할 초안은 storageKey별로 처음 렌더링할 때 읽는다. 키가 바뀌면(다른 글로 이동) 다시 읽는다.
  // 관리 화면은 AuthProvider가 마운트된 뒤에만 그려지므로 서버 렌더링 결과와 어긋나지 않는다.
  const [draftState, setDraftState] = useState(() => ({ key: storageKey, draft: readDraft(storageKey) }));
  if (draftState.key !== storageKey) {
    setDraftState({ key: storageKey, draft: readDraft(storageKey) });
  }
  const pendingDraft = draftState.key === storageKey ? draftState.draft : null;
  const setPendingDraft = useCallback(
    (draft: PostDraft | null) => setDraftState((prev) => ({ ...prev, draft })),
    []
  );
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const saveDraft = useCallback((draft: Omit<PostDraft, 'savedAt'>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        if (!isMeaningful(draft.title, draft.body)) return;
        const savedAt = Date.now();
        localStorage.setItem(storageKey, JSON.stringify({ ...draft, savedAt }));
        setLastSavedAt(savedAt);
      } catch {
        // localStorage 용량 초과 등은 조용히 무시 — 임시저장은 부가 기능이지 필수 경로가 아님
      }
    }, DEBOUNCE_MS);
  }, [storageKey]);

  const clearDraft = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setPendingDraft(null);
    setLastSavedAt(null);
  }, [storageKey, setPendingDraft]);

  const dismissDraft = useCallback(() => {
    setPendingDraft(null);
  }, [setPendingDraft]);

  return { pendingDraft, lastSavedAt, saveDraft, clearDraft, dismissDraft };
}

export function hasUnsavedContent(title: string, body: string): boolean {
  return isMeaningful(title, body);
}
