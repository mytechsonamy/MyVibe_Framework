'use client';

import { useEffect, useRef } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-python';
import { CopyButton } from './ArtifactActions';
import { cn } from '@/lib/utils';

interface CodeBlockRendererProps {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
  maxHeight?: string;
  className?: string;
}

// Map common language aliases
const languageMap: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  cs: 'csharp',
  py: 'python',
  md: 'markdown',
};

export function CodeBlockRenderer({
  code,
  language = 'text',
  showLineNumbers = true,
  maxHeight = '400px',
  className,
}: CodeBlockRendererProps) {
  const codeRef = useRef<HTMLElement>(null);

  // Normalize language name
  const normalizedLang = languageMap[language.toLowerCase()] || language.toLowerCase();

  useEffect(() => {
    if (codeRef.current) {
      Prism.highlightElement(codeRef.current);
    }
  }, [code, normalizedLang]);

  const lines = code.split('\n');

  return (
    <div className={cn('relative group rounded-lg overflow-hidden', className)}>
      {/* Language label and copy button */}
      <div className="absolute top-0 right-0 left-0 flex justify-between items-center px-3 py-1.5 bg-gray-800 border-b border-gray-700 z-10">
        <span className="text-xs text-gray-400 font-mono">{normalizedLang}</span>
        <CopyButton content={code} size="sm" />
      </div>

      {/* Code block */}
      <div
        className="overflow-auto bg-gray-900 pt-10"
        style={{ maxHeight }}
      >
        <div className="flex">
          {/* Line numbers */}
          {showLineNumbers && (
            <div className="flex-shrink-0 select-none text-right pr-3 pl-3 py-3 text-gray-500 bg-gray-900/50 border-r border-gray-700/50">
              {lines.map((_, i) => (
                <div key={i} className="text-xs font-mono leading-5">
                  {i + 1}
                </div>
              ))}
            </div>
          )}

          {/* Code content */}
          <pre className="flex-1 p-3 m-0 overflow-x-auto">
            <code
              ref={codeRef}
              className={`language-${normalizedLang} text-sm font-mono leading-5`}
            >
              {code}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}

// Inline code component
export function InlineCode({ children }: { children: string }) {
  return (
    <code className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-800 text-sm font-mono">
      {children}
    </code>
  );
}

// Simple code display without syntax highlighting
export function SimpleCodeBlock({
  code,
  maxHeight = '300px',
}: {
  code: string;
  maxHeight?: string;
}) {
  return (
    <div className="relative group">
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <CopyButton content={code} />
      </div>
      <pre
        className="p-4 rounded-lg bg-gray-900 text-gray-100 text-sm font-mono overflow-auto"
        style={{ maxHeight }}
      >
        {code}
      </pre>
    </div>
  );
}
