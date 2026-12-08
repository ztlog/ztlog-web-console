'use client';

import type { ComponentProps } from 'react';
import MarkdownPreview from '@uiw/react-markdown-preview';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

type PluginsFilter = NonNullable<ComponentProps<typeof MarkdownPreview>['pluginsFilter']>;

interface BlogPreviewProps {
  title: string;
  /** 마크다운 본문 — 실제 블로그(ztlog-web-ui)와 동일한 렌더러로 그려서 저장 결과를 그대로 미리 본다. */
  markdown: string;
}

// 기본 허용 목록에 밑줄(tiptap-markdown이 <u>로 저장)과 코드 하이라이트(rehype-prism-plus) 토큰 클래스만 추가한다.
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'u'],
  attributes: {
    ...defaultSchema.attributes,
    '*': [...(defaultSchema.attributes?.['*'] ?? []), 'className'],
  },
};

// MarkdownPreview는 rehype-raw를 플러그인 목록 맨 뒤에 붙이므로(본문 속 raw HTML을 그대로 렌더),
// rehypePlugins prop이 아니라 pluginsFilter로 최종 목록 끝에 sanitize를 붙여야 raw HTML까지 걸러진다.
const appendSanitize: PluginsFilter = (type, plugins) =>
  type === 'rehype' ? [...plugins, [rehypeSanitize, sanitizeSchema]] : plugins;

export default function BlogPreview({ title, markdown }: BlogPreviewProps) {
  return (
    <div>
      <p className="mb-3 text-xs font-medium tracking-wider uppercase text-text-light">
        블로그 미리보기 — 실제 렌더러(@uiw/react-markdown-preview) 사용
      </p>
      <div className="blog-preview">
        <h1 className="blog-preview-title">{title.trim() || '제목 없음'}</h1>
        {markdown.trim() ? (
          <MarkdownPreview
            source={markdown}
            disableCopy
            pluginsFilter={appendSanitize}
            wrapperElement={{ 'data-color-mode': 'light' }}
          />
        ) : (
          <p className="blog-preview-empty">본문을 작성하면 미리보기가 표시됩니다.</p>
        )}
      </div>
    </div>
  );
}
