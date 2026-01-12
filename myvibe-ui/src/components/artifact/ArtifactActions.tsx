'use client';

import { useState } from 'react';
import { Copy, Download, Expand, Check, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ArtifactActionsProps {
  content?: string;
  title?: string;
  onCopy?: () => void;
  onExport?: () => void;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
  disabled?: boolean;
  showExpand?: boolean;
  compact?: boolean;
}

export function ArtifactActions({
  content,
  title = 'artifact',
  onCopy,
  onExport,
  onExpandAll,
  onCollapseAll,
  disabled = false,
  showExpand = true,
  compact = false,
}: ArtifactActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (content) {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    onCopy?.();
  };

  const handleExport = () => {
    if (content) {
      const blob = new Blob([content], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    onExport?.();
  };

  if (compact) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={disabled}>
            <MoreHorizontal className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="w-4 h-4 mr-2 text-green-500" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 mr-2" />
                Copy
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </DropdownMenuItem>
          {showExpand && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onExpandAll}>
                <Expand className="w-4 h-4 mr-2" />
                Expand All
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onCollapseAll}>
                <Expand className="w-4 h-4 mr-2 rotate-180" />
                Collapse All
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={handleCopy}
        disabled={disabled}
        className="h-8 px-2"
      >
        {copied ? (
          <Check className="w-4 h-4 text-green-500" />
        ) : (
          <Copy className="w-4 h-4" />
        )}
        <span className="ml-1 text-xs">{copied ? 'Copied!' : 'Copy'}</span>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleExport}
        disabled={disabled}
        className="h-8 px-2"
      >
        <Download className="w-4 h-4" />
        <span className="ml-1 text-xs">Export</span>
      </Button>
      {showExpand && (onExpandAll || onCollapseAll) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 px-2">
              <Expand className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onExpandAll}>Expand All</DropdownMenuItem>
            <DropdownMenuItem onClick={onCollapseAll}>Collapse All</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

// Simple copy button for inline use
export function CopyButton({
  content,
  size = 'sm',
}: {
  content: string;
  size?: 'sm' | 'default';
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      variant="ghost"
      size={size === 'sm' ? 'sm' : 'default'}
      onClick={handleCopy}
      className={size === 'sm' ? 'h-6 w-6 p-0' : ''}
    >
      {copied ? (
        <Check className={size === 'sm' ? 'w-3 h-3 text-green-500' : 'w-4 h-4 text-green-500'} />
      ) : (
        <Copy className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />
      )}
    </Button>
  );
}
