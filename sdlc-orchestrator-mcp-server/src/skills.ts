/**
 * SDLC Skill System
 *
 * Skills are reusable knowledge units loaded from project-specific markdown files.
 * Each skill provides patterns, examples, and constraints for a specific capability.
 * Skills are matched to tasks based on agent type and task description keywords.
 */

import * as fs from 'fs';
import * as path from 'path';
import { AgentType } from './agents.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Skill {
  name: string;
  agentTypes: AgentType[];
  category: string;
  description: string;
  patterns: string[];
  codeExamples: string;
  constraints: string[];
  architectureRef?: string;
  dependencies?: string[];
  filePath: string;
}

export interface SkillMatch {
  taskId: string;
  agentType: AgentType;
  skills: Skill[];
  contextPrompt: string;
}

// ---------------------------------------------------------------------------
// Skill Loader
// ---------------------------------------------------------------------------

/**
 * Parse a skill markdown file into a Skill object.
 *
 * Expected format:
 *   # Skill: {name}
 *   ## Metadata        — table with Agent Types, Category
 *   ## Description      — free text
 *   ## Patterns         — bullet list
 *   ## Architecture Reference — single line
 *   ## Code Examples    — fenced code block(s)
 *   ## Constraints      — bullet list
 *   ## Dependencies     — bullet list of other skill names
 */
function parseSkillMarkdown(content: string, filePath: string): Skill | null {
  try {
    // Name from header
    const nameMatch = content.match(/^#\s+Skill:\s+(.+)$/m);
    const name = nameMatch ? nameMatch[1].trim() : path.basename(filePath, '.md');

    // Metadata table
    const metadataMatch = content.match(/## Metadata[\s\S]*?\|[\s\S]*?\|[\s\S]*?\|([\s\S]*?)(?=##|$)/);
    const metadata: Record<string, string> = {};
    if (metadataMatch) {
      const rows = metadataMatch[1].split('\n').filter(line => line.includes('|'));
      for (const row of rows) {
        const cells = row.split('|').map(c => c.trim()).filter(c => c);
        if (cells.length >= 2) {
          const key = cells[0].replace(/\*\*/g, '').toLowerCase().trim();
          metadata[key] = cells[1].replace(/`/g, '').trim();
        }
      }
    }

    // Agent types
    const agentTypesRaw = metadata['agent types'] || metadata['agenttypes'] || '';
    const agentTypes = agentTypesRaw
      .split(/[,;]/)
      .map(t => t.trim())
      .filter(Boolean) as AgentType[];

    const category = metadata['category'] || 'general';

    // Description
    const descMatch = content.match(/## Description\s*\n([\s\S]*?)(?=##|$)/);
    const description = descMatch ? descMatch[1].trim() : '';

    // Patterns (bullet list)
    const patternsMatch = content.match(/## Patterns\s*\n([\s\S]*?)(?=##|$)/);
    const patterns: string[] = [];
    if (patternsMatch) {
      for (const line of patternsMatch[1].split('\n')) {
        const m = line.match(/^[-*]\s+(.+)$/);
        if (m) patterns.push(m[1].trim());
      }
    }

    // Architecture Reference
    const archMatch = content.match(/## Architecture Reference\s*\n(.+)/);
    const architectureRef = archMatch ? archMatch[1].trim() : undefined;

    // Code Examples (everything between ## Code Examples and next ##)
    const examplesMatch = content.match(/## Code Examples\s*\n([\s\S]*?)(?=##|$)/);
    const codeExamples = examplesMatch ? examplesMatch[1].trim() : '';

    // Constraints (bullet list)
    const constraintsMatch = content.match(/## Constraints\s*\n([\s\S]*?)(?=##|$)/);
    const constraints: string[] = [];
    if (constraintsMatch) {
      for (const line of constraintsMatch[1].split('\n')) {
        const m = line.match(/^[-*]\s+(.+)$/);
        if (m) constraints.push(m[1].trim());
      }
    }

    // Dependencies (bullet list of other skill names)
    const depsMatch = content.match(/## Dependencies\s*\n([\s\S]*?)(?=##|$)/);
    const dependencies: string[] = [];
    if (depsMatch) {
      for (const line of depsMatch[1].split('\n')) {
        const m = line.match(/^[-*]\s+(.+)$/);
        if (m) dependencies.push(m[1].trim());
      }
    }

    if (agentTypes.length === 0) {
      return null;
    }

    return {
      name,
      agentTypes,
      category,
      description,
      patterns,
      codeExamples,
      constraints,
      architectureRef,
      dependencies: dependencies.length > 0 ? dependencies : undefined,
      filePath,
    };
  } catch (error) {
    console.error(`Failed to parse skill file ${filePath}:`, error);
    return null;
  }
}

/**
 * Load all skill definitions from a project's docs/skills directory.
 */
export function loadProjectSkills(workspacePath: string): Skill[] {
  const skills: Skill[] = [];
  const skillsDir = path.join(workspacePath, 'docs', 'skills');

  if (!fs.existsSync(skillsDir)) {
    return skills;
  }

  let files: string[];
  try {
    files = fs.readdirSync(skillsDir);
  } catch {
    return skills;
  }

  for (const file of files) {
    if (!file.endsWith('.md') || file === 'README.md') continue;

    const filePath = path.join(skillsDir, file);
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const skill = parseSkillMarkdown(content, filePath);
      if (skill) {
        skills.push(skill);
      }
    } catch {
      // skip unreadable files
    }
  }

  return skills;
}

// ---------------------------------------------------------------------------
// Skill Matcher
// ---------------------------------------------------------------------------

/**
 * Score how well a skill matches a task.
 * Returns 0 if incompatible, higher = better match.
 */
function scoreSkillMatch(
  skill: Skill,
  agentType: AgentType,
  taskDescription: string,
  taskTitle: string
): number {
  // Must be compatible with the agent type
  if (!skill.agentTypes.includes(agentType)) {
    return 0;
  }

  let score = 1; // base score for agent type match
  const text = `${taskTitle} ${taskDescription}`.toLowerCase();
  const skillWords = skill.name.split('-');

  // Keyword matching: skill name tokens vs task text
  for (const word of skillWords) {
    if (text.includes(word.toLowerCase())) {
      score += 2;
    }
  }

  // Description keyword matching
  const descWords = skill.description.toLowerCase().split(/\s+/);
  for (const word of descWords) {
    if (word.length > 4 && text.includes(word)) {
      score += 1;
    }
  }

  // Category bonus if task text mentions it
  if (text.includes(skill.category.toLowerCase())) {
    score += 1;
  }

  return score;
}

/**
 * Match the best skills for a given task and agent type.
 * Returns top N skills sorted by relevance.
 */
export function matchSkillsToTask(
  task: { id: string; title: string; description: string; agentType?: string },
  skills: Skill[],
  maxSkills: number = 5
): SkillMatch {
  const agentType = (task.agentType || 'BACKEND_NODE') as AgentType;

  const scored = skills
    .map(skill => ({
      skill,
      score: scoreSkillMatch(skill, agentType, task.description, task.title),
    }))
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSkills);

  const matchedSkills = scored.map(s => s.skill);

  // Also include dependency skills that weren't already matched
  const allSkillNames = new Set(matchedSkills.map(s => s.name));
  for (const skill of matchedSkills) {
    if (skill.dependencies) {
      for (const depName of skill.dependencies) {
        if (!allSkillNames.has(depName)) {
          const depSkill = skills.find(s => s.name === depName);
          if (depSkill) {
            matchedSkills.push(depSkill);
            allSkillNames.add(depName);
          }
        }
      }
    }
  }

  const contextPrompt = buildSkillContext(matchedSkills);

  return {
    taskId: task.id,
    agentType,
    skills: matchedSkills,
    contextPrompt,
  };
}

// ---------------------------------------------------------------------------
// Prompt Builder
// ---------------------------------------------------------------------------

/**
 * Build a context prompt section from matched skills.
 */
function buildSkillContext(skills: Skill[]): string {
  if (skills.length === 0) {
    return '';
  }

  const sections: string[] = [];

  for (const skill of skills) {
    const parts: string[] = [`### ${skill.name}`];

    if (skill.description) {
      parts.push(skill.description);
    }

    if (skill.patterns.length > 0) {
      parts.push('**Patterns:**');
      parts.push(skill.patterns.map(p => `- ${p}`).join('\n'));
    }

    if (skill.codeExamples) {
      parts.push('**Examples:**');
      parts.push(skill.codeExamples);
    }

    if (skill.constraints.length > 0) {
      parts.push('**Constraints:**');
      parts.push(skill.constraints.map(c => `- ${c}`).join('\n'));
    }

    sections.push(parts.join('\n'));
  }

  return `## Skills & Patterns\n\n${sections.join('\n\n---\n\n')}`;
}

/**
 * Build a complete agent prompt for a task execution sub-agent.
 */
export function buildAgentPrompt(
  match: SkillMatch,
  taskTitle: string,
  taskDescription: string,
  agentSystemPrompt: string,
  projectName: string,
  workspacePath: string,
  architectureContext?: string
): string {
  const parts: string[] = [];

  parts.push(`You are a ${match.agentType} agent working on project "${projectName}".`);
  parts.push('');

  // Task
  parts.push('## Task');
  parts.push(`**${taskTitle}**`);
  parts.push(taskDescription);
  parts.push('');

  // Agent instructions
  if (agentSystemPrompt) {
    parts.push('## Agent Instructions');
    parts.push(agentSystemPrompt);
    parts.push('');
  }

  // Skill context
  if (match.contextPrompt) {
    parts.push(match.contextPrompt);
    parts.push('');
  }

  // Architecture reference
  if (architectureContext) {
    parts.push('## Architecture Reference');
    parts.push(architectureContext);
    parts.push('');
  }

  // Workspace info
  parts.push('## Workspace');
  parts.push(`Project path: ${workspacePath}`);
  parts.push('Write files relative to project root.');
  parts.push('');

  // Execution instructions
  parts.push('## Execution Instructions');
  parts.push('1. Read existing code to understand the project structure');
  parts.push('2. Implement the task following the patterns and constraints above');
  parts.push('3. Write unit tests for your code');
  parts.push('4. Run tests to verify (use Bash tool)');
  parts.push('5. Ensure build passes');
  parts.push('6. Git add and commit your changes with a descriptive message');
  parts.push('');
  parts.push('IMPORTANT: Do NOT modify files outside your task scope.');
  parts.push('Report any blockers clearly in your final output.');

  return parts.join('\n');
}
