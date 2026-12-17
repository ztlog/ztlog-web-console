'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { contentsApi } from '@/lib/api/contents';
import { Content, isDeletedContent, pageItems } from '@/lib/api/types';

export interface PickedContent {
  ctntNo: number;
  title: string;
}

interface ContentPickerProps {
  value: PickedContent | null;
  onChange: (value: PickedContent | null) => void;
  label?: string;
  disabled?: boolean;
}

const SEARCH_DELAY_MS = 300;
const MAX_RESULTS = 10;

/**
 * 게시물을 제목으로 검색해 하나 고르는 콤보박스.
 * 숫자만 입력하면 그 번호의 게시물도 후보에 넣어 번호로도 고를 수 있다.
 */
export default function ContentPicker({ value, onChange, label = '게시물', disabled = false }: ContentPickerProps) {
  const inputId = useId();
  const listboxId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PickedContent[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      const ctntNo = /^\d+$/.test(q) ? Number(q) : null;
      const [searchRes, detailRes] = await Promise.allSettled([
        contentsApi.search('TITLE', q, 1),
        ctntNo ? contentsApi.getDetail(ctntNo) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const found: PickedContent[] = [];
      const add = (c: Content | null | undefined) => {
        if (!c || isDeletedContent(c) || found.some(f => f.ctntNo === c.ctntNo)) return;
        found.push({ ctntNo: c.ctntNo, title: c.title });
      };
      if (detailRes.status === 'fulfilled') add(detailRes.value?.data);
      if (searchRes.status === 'fulfilled' && searchRes.value.data) {
        pageItems(searchRes.value.data).forEach(add);
      }
      if (searchRes.status === 'rejected' && found.length === 0) {
        setError(searchRes.reason instanceof Error ? searchRes.reason.message : '검색에 실패했습니다.');
      }
      setResults(found.slice(0, MAX_RESULTS));
      setActiveIndex(found.length > 0 ? 0 : -1);
      setLoading(false);
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // 바깥을 누르면 목록을 닫는다.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function handleQueryChange(next: string) {
    setQuery(next);
    setOpen(true);
    if (!next.trim()) {
      setResults([]);
      setActiveIndex(-1);
      setLoading(false);
      setError('');
    }
  }

  function select(item: PickedContent) {
    onChange(item);
    setQuery('');
    setResults([]);
    setOpen(false);
    setActiveIndex(-1);
  }

  function clear() {
    onChange(null);
    // 선택을 지우면 입력창이 다시 나타나므로 렌더링 뒤에 포커스를 옮긴다.
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex(i => (results.length === 0 ? -1 : (i + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex(i => (results.length === 0 ? -1 : (i - 1 + results.length) % results.length));
    } else if (e.key === 'Enter') {
      if (open && activeIndex >= 0 && results[activeIndex]) {
        e.preventDefault();
        select(results[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  }

  if (value) {
    return (
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm text-text-light shrink-0">{label}</span>
        <span className="inline-flex items-center gap-2 min-w-0 px-3 py-1.5 rounded-lg border border-border bg-bg text-sm text-text">
          <span className="text-text-light shrink-0">#{value.ctntNo}</span>
          <span className="truncate max-w-[16rem]" title={value.title}>{value.title}</span>
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            aria-label={`선택한 게시물 ${value.title} 지우기`}
            className="shrink-0 text-text-light hover:text-text disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </span>
      </div>
    );
  }

  const showList = open && query.trim() !== '';
  const activeId = activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
      <label htmlFor={inputId} className="text-sm text-text-light shrink-0">{label}</label>
      <div className="relative w-full sm:w-72">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-activedescendant={showList ? activeId : undefined}
          autoComplete="off"
          value={query}
          onChange={e => handleQueryChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="제목 또는 번호로 검색"
          className="input-date w-full"
        />
        {showList && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label="게시물 검색 결과"
            className="absolute left-0 right-0 top-full mt-1 z-20 max-h-72 overflow-y-auto bg-card rounded-lg shadow-lg border border-border py-1"
          >
            {loading && results.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-sm text-text-light">검색 중...</li>
            ) : error ? (
              <li role="presentation" className="px-3 py-2 text-sm text-danger">{error}</li>
            ) : results.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-sm text-text-light">검색 결과가 없습니다.</li>
            ) : (
              results.map((item, i) => (
                <li
                  key={item.ctntNo}
                  id={`${listboxId}-opt-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  // mousedown에서 선택해 입력창 blur보다 먼저 처리한다.
                  onMouseDown={e => {
                    e.preventDefault();
                    select(item);
                  }}
                  onMouseEnter={() => setActiveIndex(i)}
                  className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer ${i === activeIndex ? 'bg-primary/10 text-text' : 'text-text'}`}
                >
                  <span className="text-text-light shrink-0">#{item.ctntNo}</span>
                  <span className="truncate">{item.title}</span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
