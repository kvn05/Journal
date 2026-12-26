'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="font-serif italic text-ink-muted py-6">
        Nothing written yet. Switch to Write mode to begin today&apos;s page.
      </p>
    );
  }

  return (
    <div className="journal-prose break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
