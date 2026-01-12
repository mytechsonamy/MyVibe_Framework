'use client';

import { useState, useMemo } from 'react';
import { LayoutGrid, List, FileText, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  CollapsibleSection,
  getPriorityBadge,
  getStatusBadge,
} from './CollapsibleSection';
import { ArtifactActions } from './ArtifactActions';
import { CodeBlockRenderer } from './CodeBlockRenderer';
import {
  parseMarkdownToSections,
  parseLists,
  parseCodeBlocks,
  parseTables,
  extractTableOfContents,
  ParsedSection,
  ParsedList,
  ParsedCodeBlock,
  ParsedTable,
  hasCodeBlocks,
  hasTables,
} from '@/lib/markdown/parser';
import { cn } from '@/lib/utils';

type ViewMode = 'cards' | 'outline' | 'raw';

interface ArtifactRendererProps {
  content: string;
  title?: string;
  className?: string;
  defaultViewMode?: ViewMode;
  showTableOfContents?: boolean;
  maxHeight?: string;
}

export function ArtifactRenderer({
  content,
  title = 'Artifact',
  className,
  defaultViewMode = 'cards',
  showTableOfContents = true,
  maxHeight,
}: ArtifactRendererProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  // Parse content
  const sections = useMemo(() => parseMarkdownToSections(content), [content]);
  const tableOfContents = useMemo(() => extractTableOfContents(sections), [sections]);

  // Initialize expanded sections on first render
  useMemo(() => {
    const allIds = new Set(tableOfContents.map((t) => t.id));
    setExpandedSections(allIds);
  }, [tableOfContents]);

  const handleExpandAll = () => {
    setExpandedSections(new Set(tableOfContents.map((t) => t.id)));
  };

  const handleCollapseAll = () => {
    setExpandedSections(new Set());
  };

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className={cn('flex gap-4', className)}>
      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4 p-2 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-600">View:</span>
            <div className="flex bg-white rounded-md border">
              <Button
                variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('cards')}
                className="rounded-r-none"
              >
                <LayoutGrid className="w-4 h-4 mr-1" />
                Cards
              </Button>
              <Button
                variant={viewMode === 'outline' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('outline')}
                className="rounded-none border-x"
              >
                <List className="w-4 h-4 mr-1" />
                Outline
              </Button>
              <Button
                variant={viewMode === 'raw' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('raw')}
                className="rounded-l-none"
              >
                <FileText className="w-4 h-4 mr-1" />
                Raw
              </Button>
            </div>
          </div>
          <ArtifactActions
            content={content}
            title={title}
            onExpandAll={handleExpandAll}
            onCollapseAll={handleCollapseAll}
            showExpand={viewMode === 'cards'}
          />
        </div>

        {/* Content Area */}
        <ScrollArea
          className="rounded-lg border"
          style={{ maxHeight: maxHeight || 'calc(100vh - 250px)' }}
        >
          <div className="p-4">
            {viewMode === 'cards' && (
              <CardsView
                sections={sections}
                expandedSections={expandedSections}
                onToggle={(id) => {
                  const next = new Set(expandedSections);
                  if (next.has(id)) {
                    next.delete(id);
                  } else {
                    next.add(id);
                  }
                  setExpandedSections(next);
                }}
              />
            )}
            {viewMode === 'outline' && <OutlineView sections={sections} />}
            {viewMode === 'raw' && <RawView content={content} />}
          </div>
        </ScrollArea>
      </div>

      {/* Table of Contents Sidebar */}
      {showTableOfContents && viewMode !== 'raw' && tableOfContents.length > 1 && (
        <div className="w-64 flex-shrink-0 hidden lg:block">
          <Card className="sticky top-4">
            <CardContent className="p-4">
              <h3 className="font-semibold text-sm mb-3 text-gray-600">
                Contents ({tableOfContents.length})
              </h3>
              <nav className="space-y-1">
                {tableOfContents.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => scrollToSection(item.id)}
                    className={cn(
                      'block w-full text-left text-sm py-1 px-2 rounded hover:bg-gray-100 transition-colors truncate',
                      item.level === 1 && 'font-medium',
                      item.level === 2 && 'pl-4 text-gray-600',
                      item.level >= 3 && 'pl-6 text-gray-500 text-xs'
                    )}
                  >
                    {item.title}
                  </button>
                ))}
              </nav>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// Cards View - Main visual mode
function CardsView({
  sections,
  expandedSections,
  onToggle,
}: {
  sections: ParsedSection[];
  expandedSections: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <SectionCard
          key={section.id}
          section={section}
          expandedSections={expandedSections}
          onToggle={onToggle}
        />
      ))}
      {sections.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No structured content found</p>
          <p className="text-sm">Try switching to Raw view</p>
        </div>
      )}
    </div>
  );
}

// Individual section card
function SectionCard({
  section,
  expandedSections,
  onToggle,
}: {
  section: ParsedSection;
  expandedSections: Set<string>;
  onToggle: (id: string) => void;
}) {
  const badges: Array<{ text: string; variant?: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = [];

  // Add priority badge
  const priorityBadge = getPriorityBadge(section.metadata?.priority);
  if (priorityBadge) {
    badges.push(priorityBadge);
  }

  // Add status badge
  const statusBadge = getStatusBadge(section.metadata?.status);
  if (statusBadge) {
    badges.push(statusBadge);
  }

  // Add tag badges
  if (section.metadata?.tags) {
    section.metadata.tags.forEach((tag) => {
      badges.push({ text: tag, className: 'bg-blue-100 text-blue-700' });
    });
  }

  return (
    <div id={section.id}>
      <CollapsibleSection
        title={section.title}
        badges={badges}
        level={section.level}
        defaultOpen={expandedSections.has(section.id)}
        itemCount={section.children.length > 0 ? section.children.length : undefined}
      >
        {/* Section content */}
        {section.content && (
          <SectionContent content={section.content} />
        )}

        {/* Nested sections */}
        {section.children.length > 0 && (
          <div className="mt-4 space-y-3">
            {section.children.map((child) => (
              <SectionCard
                key={child.id}
                section={child}
                expandedSections={expandedSections}
                onToggle={onToggle}
              />
            ))}
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
}

// Content renderer for a section
function SectionContent({ content }: { content: string }) {
  const codeBlocks = useMemo(() => parseCodeBlocks(content), [content]);
  const tables = useMemo(() => parseTables(content), [content]);
  const lists = useMemo(() => parseLists(content), [content]);

  // Remove code blocks and tables from content for plain text
  let plainContent = content;
  codeBlocks.forEach((block) => {
    plainContent = plainContent.replace(`\`\`\`${block.language}\n${block.code}\n\`\`\``, '');
  });

  // Split into paragraphs
  const paragraphs = plainContent
    .split('\n\n')
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('|'));

  return (
    <div className="space-y-4">
      {/* Plain text paragraphs */}
      {paragraphs.map((para, i) => (
        <p key={i} className="text-sm text-gray-700 leading-relaxed">
          {formatInlineMarkdown(para)}
        </p>
      ))}

      {/* Lists */}
      {lists.map((list, i) => (
        <ListRenderer key={`list-${i}`} list={list} />
      ))}

      {/* Tables */}
      {tables.map((table, i) => (
        <TableRenderer key={`table-${i}`} table={table} />
      ))}

      {/* Code blocks */}
      {codeBlocks.map((block, i) => (
        <CodeBlockRenderer
          key={`code-${i}`}
          code={block.code}
          language={block.language}
        />
      ))}
    </div>
  );
}

// List renderer
function ListRenderer({ list }: { list: ParsedList }) {
  const ListTag = list.type === 'ordered' ? 'ol' : 'ul';

  return (
    <ListTag
      className={cn(
        'text-sm space-y-1 pl-5',
        list.type === 'ordered' ? 'list-decimal' : 'list-disc'
      )}
    >
      {list.items.map((item) => (
        <li key={item.id} className="text-gray-700">
          {list.type === 'checklist' ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={item.checked}
                readOnly
                className="rounded border-gray-300"
              />
              <span className={cn(item.checked && 'line-through text-gray-400')}>
                {formatInlineMarkdown(item.content)}
              </span>
            </label>
          ) : (
            formatInlineMarkdown(item.content)
          )}
        </li>
      ))}
    </ListTag>
  );
}

// Table renderer
function TableRenderer({ table }: { table: ParsedTable }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            {table.headers.map((header, i) => (
              <th
                key={i}
                className="px-4 py-2 text-left font-medium text-gray-700 border-b"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i} className="hover:bg-gray-50">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-2 border-b border-gray-100">
                  {formatInlineMarkdown(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Outline View - Tree structure
function OutlineView({ sections }: { sections: ParsedSection[] }) {
  return (
    <div className="space-y-1">
      {sections.map((section) => (
        <OutlineItem key={section.id} section={section} depth={0} />
      ))}
      {sections.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <List className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No outline structure found</p>
        </div>
      )}
    </div>
  );
}

function OutlineItem({
  section,
  depth,
}: {
  section: ParsedSection;
  depth: number;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasChildren = section.children.length > 0;

  return (
    <div>
      <div
        className={cn(
          'flex items-center gap-1 py-1 px-2 rounded hover:bg-gray-50 cursor-pointer',
          depth > 0 && 'ml-4'
        )}
        onClick={() => hasChildren && setIsExpanded(!isExpanded)}
        id={section.id}
      >
        {hasChildren ? (
          <ChevronRight
            className={cn(
              'w-4 h-4 text-gray-400 transition-transform',
              isExpanded && 'rotate-90'
            )}
          />
        ) : (
          <span className="w-4" />
        )}
        <span
          className={cn(
            'text-sm',
            depth === 0 && 'font-semibold',
            depth === 1 && 'font-medium',
            depth >= 2 && 'text-gray-600'
          )}
        >
          {section.title}
        </span>
        {section.metadata?.priority && (
          <Badge
            variant="outline"
            className={cn(
              'text-xs ml-2',
              getPriorityBadge(section.metadata.priority)?.className
            )}
          >
            {section.metadata.priority.toUpperCase()}
          </Badge>
        )}
      </div>
      {hasChildren && isExpanded && (
        <div>
          {section.children.map((child) => (
            <OutlineItem key={child.id} section={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

// Raw View - Plain text fallback
function RawView({ content }: { content: string }) {
  // Check if content has code blocks for syntax highlighting
  if (hasCodeBlocks(content)) {
    return (
      <CodeBlockRenderer
        code={content}
        language="markdown"
        maxHeight="none"
      />
    );
  }

  return (
    <pre className="text-sm font-mono whitespace-pre-wrap text-gray-700 p-4 bg-gray-50 rounded-lg overflow-auto">
      {content}
    </pre>
  );
}

// Helper function to format inline markdown
function formatInlineMarkdown(text: string): React.ReactNode {
  // Handle bold
  let result = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Handle italic
  result = result.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Handle inline code
  result = result.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 bg-gray-100 rounded text-sm font-mono">$1</code>');
  // Handle links
  result = result.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2" class="text-blue-600 hover:underline" target="_blank" rel="noopener">$1</a>'
  );

  // Return as dangerouslySetInnerHTML if there are any HTML tags
  if (result !== text) {
    return <span dangerouslySetInnerHTML={{ __html: result }} />;
  }

  return text;
}

// Export sub-components for flexibility
export { CardsView, OutlineView, RawView, SectionCard, SectionContent };
