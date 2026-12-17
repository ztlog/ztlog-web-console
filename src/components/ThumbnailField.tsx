'use client';

import { useRef, useState } from 'react';
import { filesApi, validateImageFile, IMAGE_UPLOAD_ACCEPT } from '@/lib/api/files';
import { Thumbnail } from '@/lib/api/types';

interface ThumbnailFieldProps {
  value: Thumbnail | null;
  onChange: (value: Thumbnail | null) => void;
  /** 수정 중인 게시물 번호 — 업로드한 파일을 게시물과 연결할 때 쓴다. */
  ctntNo?: number;
  disabled?: boolean;
  labelId?: string;
}

function extensionOf(fileName: string): string {
  return fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase() : '';
}

/** 게시물 대표 이미지(썸네일)를 업로드·변경·삭제한다. */
export default function ThumbnailField({ value, onChange, ctntNo, disabled = false, labelId }: ThumbnailFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  // 이미지를 불러오지 못한 URL. 썸네일이 바뀌면 자연히 다시 표시를 시도한다.
  const [brokenPath, setBrokenPath] = useState<string | null>(null);
  const busy = disabled || uploading;

  async function upload(file: File) {
    const invalid = validateImageFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError('');
    setUploading(true);
    try {
      const res = await filesApi.uploadImage(file, { ctntNo });
      const path = res.data?.filePath;
      if (!path) throw new Error('업로드 응답에 이미지 주소가 없습니다.');
      const name = res.data?.fileName || file.name;
      onChange({ path, name, ext: res.data?.fileExt || extensionOf(name) });
    } catch (e) {
      setError(e instanceof Error ? `이미지 업로드에 실패했습니다. (${e.message})` : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
    }
  }

  const buttonClass =
    'px-3 py-1.5 text-sm border border-border rounded-lg bg-white transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2';

  return (
    <div role="group" aria-labelledby={labelId}>
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={e => {
          const file = e.target.files?.[0];
          // 같은 파일을 다시 고를 수 있도록 값을 비운다.
          e.target.value = '';
          if (file) upload(file);
        }}
      />

      {value ? (
        <div className="space-y-2">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-bg">
            {brokenPath === value.path ? (
              <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-text-light">
                이미지를 불러오지 못했습니다
              </div>
            ) : (
              // 업로드 이미지는 외부(S3) URL이라 next/image 최적화 대상이 아니다.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value.path}
                alt="대표 이미지 미리보기"
                className="h-full w-full object-cover"
                onError={() => setBrokenPath(value.path)}
              />
            )}
          </div>
          <p className="truncate text-xs text-text-light" title={value.name}>{value.name || value.path}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className={`${buttonClass} text-text hover:bg-bg`}
            >
              {uploading ? '업로드 중...' : '변경'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                onChange(null);
              }}
              disabled={busy}
              className={`${buttonClass} text-danger hover:bg-danger/5`}
            >
              삭제
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-bg/50 text-sm text-text-light transition-colors hover:border-primary hover:text-primary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0-12l-4 4m4-4l4 4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {uploading ? '업로드 중...' : '대표 이미지 업로드'}
        </button>
      )}

      <p role={error ? 'alert' : undefined} className={`mt-1.5 text-xs ${error ? 'text-danger' : 'text-text-light'}`}>
        {error || '선택 사항 · JPG, PNG, GIF, WebP · 최대 10MB'}
      </p>
    </div>
  );
}
