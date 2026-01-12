/**
 * Markdown Parser Utility
 * Parses markdown content into structured sections for visual rendering
 */

export interface ParsedSection {
  id: string;
  level: number;
  title: string;
  content: string;
  children: ParsedSection[];
  metadata?: {
    priority?: 'high' | 'medium' | 'low';
    status?: string;
    tags?: string[];
  };
}

export interface ParsedListItem {
  id: string;
  content: string;
  checked?: boolean;
  subItems?: ParsedListItem[];
}

export interface ParsedList {
  type: 'ordered' | 'unordered' | 'checklist';
  items: ParsedListItem[];
}

export interface ParsedCodeBlock {
  language: string;
  code: string;
}

export interface ParsedTable {
  headers: string[];
  rows: string[][];
}

// Generate a unique ID from text
function generateId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50);
}

// Extract metadata from section title (e.g., "[HIGH] Feature Name" or "Feature [PENDING]")
export function extractMetadata(title: string): ParsedSection['metadata'] {
  const metadata: ParsedSection['metadata'] = {};

  // Extract priority
  const priorityMatch = title.match(/\[(HIGH|MEDIUM|LOW)\]/i);
  if (priorityMatch) {
    metadata.priority = priorityMatch[1].toLowerCase() as 'high' | 'medium' | 'low';
  }

  // Extract status
  const statusMatch = title.match(/\[(PENDING|IN_PROGRESS|COMPLETED|DONE|TODO|WIP|BLOCKED)\]/i);
  if (statusMatch) {
    metadata.status = statusMatch[1].toUpperCase();
  }

  // Extract tags (anything in square brackets that's not priority/status)
  const tagMatches = title.match(/\[([^\]]+)\]/g);
  if (tagMatches) {
    const knownLabels = ['HIGH', 'MEDIUM', 'LOW', 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'DONE', 'TODO', 'WIP', 'BLOCKED'];
    const tags = tagMatches
      .map(t => t.slice(1, -1))
      .filter(t => !knownLabels.includes(t.toUpperCase()));
    if (tags.length > 0) {
      metadata.tags = tags;
    }
  }

  return Object.keys(metadata).length > 0 ? metadata : undefined;
}

// Clean title by removing metadata brackets
export function cleanTitle(title: string): string {
  return title
    .replace(/\[(HIGH|MEDIUM|LOW|PENDING|IN_PROGRESS|COMPLETED|DONE|TODO|WIP|BLOCKED)\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Parse markdown content into hierarchical sections
export function parseMarkdownToSections(content: string): ParsedSection[] {
  const lines = content.split('\n');
  const rootSections: ParsedSection[] = [];
  const sectionStack: ParsedSection[] = [];
  let contentBuffer: string[] = [];

  const finalizeSection = () => {
    if (sectionStack.length > 0) {
      const current = sectionStack[sectionStack.length - 1];
      current.content = contentBuffer.join('\n').trim();
    }
    contentBuffer = [];
  };

  for (const line of lines) {
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);

    if (headerMatch) {
      finalizeSection();

      const level = headerMatch[1].length;
      const rawTitle = headerMatch[2];

      const newSection: ParsedSection = {
        id: generateId(rawTitle),
        level,
        title: cleanTitle(rawTitle),
        content: '',
        children: [],
        metadata: extractMetadata(rawTitle),
      };

      // Find the right parent
      while (sectionStack.length > 0 && sectionStack[sectionStack.length - 1].level >= level) {
        sectionStack.pop();
      }

      if (sectionStack.length === 0) {
        rootSections.push(newSection);
      } else {
        sectionStack[sectionStack.length - 1].children.push(newSection);
      }

      sectionStack.push(newSection);
    } else {
      contentBuffer.push(line);
    }
  }

  // Finalize last section
  finalizeSection();

  return rootSections;
}

// Parse lists from content
export function parseLists(content: string): ParsedList[] {
  const lists: ParsedList[] = [];
  const lines = content.split('\n');
  let currentList: ParsedList | null = null;
  let itemCounter = 0;

  for (const line of lines) {
    // Checklist item
    const checklistMatch = line.match(/^(\s*)-\s*\[([ xX])\]\s+(.+)$/);
    if (checklistMatch) {
      if (!currentList || currentList.type !== 'checklist') {
        if (currentList) lists.push(currentList);
        currentList = { type: 'checklist', items: [] };
      }
      currentList.items.push({
        id: `item-${++itemCounter}`,
        content: checklistMatch[3],
        checked: checklistMatch[2].toLowerCase() === 'x',
      });
      continue;
    }

    // Unordered list item
    const ulMatch = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (ulMatch) {
      if (!currentList || currentList.type !== 'unordered') {
        if (currentList) lists.push(currentList);
        currentList = { type: 'unordered', items: [] };
      }
      currentList.items.push({
        id: `item-${++itemCounter}`,
        content: ulMatch[2],
      });
      continue;
    }

    // Ordered list item
    const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
    if (olMatch) {
      if (!currentList || currentList.type !== 'ordered') {
        if (currentList) lists.push(currentList);
        currentList = { type: 'ordered', items: [] };
      }
      currentList.items.push({
        id: `item-${++itemCounter}`,
        content: olMatch[2],
      });
      continue;
    }

    // Non-list line - end current list
    if (line.trim() === '' && currentList) {
      lists.push(currentList);
      currentList = null;
    }
  }

  if (currentList) {
    lists.push(currentList);
  }

  return lists;
}

// Parse code blocks from content
export function parseCodeBlocks(content: string): ParsedCodeBlock[] {
  const blocks: ParsedCodeBlock[] = [];
  const regex = /```(\w*)\n([\s\S]*?)```/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    blocks.push({
      language: match[1] || 'text',
      code: match[2].trim(),
    });
  }

  return blocks;
}

// Parse tables from content
export function parseTables(content: string): ParsedTable[] {
  const tables: ParsedTable[] = [];
  const lines = content.split('\n');
  let currentTable: ParsedTable | null = null;
  let expectingSeparator = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Check if this is a table row
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map(c => c.trim());

      // Check if this is a separator row (|---|---|)
      if (cells.every(c => /^:?-+:?$/.test(c))) {
        expectingSeparator = false;
        continue;
      }

      if (!currentTable) {
        currentTable = { headers: cells, rows: [] };
        expectingSeparator = true;
      } else if (!expectingSeparator) {
        currentTable.rows.push(cells);
      }
    } else {
      // Non-table line - end current table
      if (currentTable && currentTable.rows.length > 0) {
        tables.push(currentTable);
      }
      currentTable = null;
      expectingSeparator = false;
    }
  }

  // Don't forget the last table
  if (currentTable && currentTable.rows.length > 0) {
    tables.push(currentTable);
  }

  return tables;
}

// Check if content contains code blocks
export function hasCodeBlocks(content: string): boolean {
  return /```[\s\S]*?```/.test(content);
}

// Check if content contains tables
export function hasTables(content: string): boolean {
  return /^\|.+\|$/m.test(content);
}

// Get plain text content (strip markdown formatting)
export function stripMarkdown(content: string): string {
  return content
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code
    .replace(/`[^`]+`/g, '')
    // Remove headers
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold/italic
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    // Remove links, keep text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
    // Clean up extra whitespace
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Extract all section titles for table of contents
export function extractTableOfContents(sections: ParsedSection[]): { id: string; title: string; level: number }[] {
  const toc: { id: string; title: string; level: number }[] = [];

  const traverse = (section: ParsedSection) => {
    toc.push({
      id: section.id,
      title: section.title,
      level: section.level,
    });
    section.children.forEach(traverse);
  };

  sections.forEach(traverse);
  return toc;
}

// Count items in sections
export function countSections(sections: ParsedSection[]): number {
  let count = sections.length;
  sections.forEach(s => {
    count += countSections(s.children);
  });
  return count;
}
