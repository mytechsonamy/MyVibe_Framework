/**
 * Parallel Executor
 *
 * Generates execution directives for parallel batch processing of development tasks.
 * The orchestrating Claude Code instance follows these directives to spawn sub-agents
 * via the Agent tool with worktree isolation.
 */

import { TaskBatch, ExecutionPlan, limitParallelism, formatExecutionPlan } from './dependency-graph.js';
import { SkillMatch, buildAgentPrompt } from './skills.js';
import { AgentType } from './agents.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProjectContext {
  projectId: string;
  projectName: string;
  workspacePath: string;
  techStack: string[];
}

export interface AgentDirective {
  taskId: string;
  taskTitle: string;
  agentType: AgentType;
  agentDescription: string;
  prompt: string;
  runInBackground: true;
  isolation: "worktree";
}

export interface PostBatchStep {
  step: number;
  action: "update_task_status" | "run_quality_gates" | "run_build" | "git_commit";
  description: string;
  params: Record<string, unknown>;
}

export interface BatchExecutionDirective {
  batchNumber: number;
  totalBatches: number;
  parallelAgents: AgentDirective[];
  postBatchSteps: PostBatchStep[];
}

export interface SprintExecutionDirective {
  projectId: string;
  projectName: string;
  sprintNumber: number;
  executionPlan: string;
  batches: BatchExecutionDirective[];
  summary: string;
}

// ---------------------------------------------------------------------------
// Directive Generator
// ---------------------------------------------------------------------------

/**
 * Generate a complete sprint execution directive.
 *
 * This produces a structured plan that the orchestrating Claude follows:
 *   1. For each batch, spawn N parallel Agent sub-agents
 *   2. Wait for all agents in the batch
 *   3. Run post-batch integration steps
 *   4. Continue to next batch
 */
export function generateSprintDirective(
  plan: ExecutionPlan,
  skillMatches: Map<string, SkillMatch>,
  agentPrompts: Map<string, string>,
  context: ProjectContext,
  sprintNumber: number,
  maxParallel: number = 5
): SprintExecutionDirective {
  const limitedPlan = limitParallelism(plan, maxParallel);
  const totalBatches = limitedPlan.batches.length;

  const batches: BatchExecutionDirective[] = limitedPlan.batches.map(batch => {
    return generateBatchDirective(batch, totalBatches, skillMatches, agentPrompts, context);
  });

  return {
    projectId: context.projectId,
    projectName: context.projectName,
    sprintNumber,
    executionPlan: formatExecutionPlan(limitedPlan),
    batches,
    summary: buildSummary(limitedPlan, context),
  };
}

/**
 * Generate a single batch execution directive.
 */
function generateBatchDirective(
  batch: TaskBatch,
  totalBatches: number,
  skillMatches: Map<string, SkillMatch>,
  agentPrompts: Map<string, string>,
  context: ProjectContext
): BatchExecutionDirective {
  const parallelAgents: AgentDirective[] = batch.tasks.map(task => {
    const prompt = agentPrompts.get(task.id) || buildFallbackPrompt(task, context);
    const agentType = (task.agentType || 'BACKEND_NODE') as AgentType;

    // Short description for the Agent tool (3-5 words)
    const shortTitle = task.title.length > 30
      ? task.title.substring(0, 27) + '...'
      : task.title;

    return {
      taskId: task.id,
      taskTitle: task.title,
      agentType,
      agentDescription: `Dev: ${shortTitle}`,
      prompt,
      runInBackground: true as const,
      isolation: "worktree" as const,
    };
  });

  const taskIds = batch.tasks.map(t => t.id);

  const postBatchSteps: PostBatchStep[] = [
    {
      step: 1,
      action: "update_task_status",
      description: "Mark completed tasks as COMPLETED, failed tasks as FAILED",
      params: { taskIds, projectId: context.projectId },
    },
    {
      step: 2,
      action: "run_quality_gates",
      description: "Run L1_TASK_COMPLETION and L2_UNIT_TESTING quality gates",
      params: {
        projectId: context.projectId,
        taskIds,
        gates: ["L1_TASK_COMPLETION", "L2_UNIT_TESTING"],
      },
    },
    {
      step: 3,
      action: "run_build",
      description: "Run build to verify integration after merging batch changes",
      params: { projectId: context.projectId },
    },
    {
      step: 4,
      action: "git_commit",
      description: `Commit batch ${batch.batchNumber} changes`,
      params: {
        projectId: context.projectId,
        message: `feat: batch ${batch.batchNumber}/${totalBatches} - ${batch.tasks.map(t => t.title).join(', ')}`,
      },
    },
  ];

  return {
    batchNumber: batch.batchNumber,
    totalBatches,
    parallelAgents,
    postBatchSteps,
  };
}

// ---------------------------------------------------------------------------
// Fallback Prompt
// ---------------------------------------------------------------------------

function buildFallbackPrompt(
  task: { id: string; title: string; agentType?: string },
  context: ProjectContext
): string {
  return [
    `You are a ${task.agentType || 'BACKEND_NODE'} agent working on project "${context.projectName}".`,
    '',
    '## Task',
    `**${task.title}**`,
    '',
    '## Workspace',
    `Project path: ${context.workspacePath}`,
    '',
    '## Instructions',
    '1. Read existing code to understand the project structure',
    '2. Implement the task following project conventions',
    '3. Write unit tests for your code',
    '4. Run tests to verify',
    '5. Ensure build passes',
    '6. Git add and commit your changes with a descriptive message',
    '',
    'IMPORTANT: Do NOT modify files outside your task scope.',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

function buildSummary(plan: ExecutionPlan, context: ProjectContext): string {
  const lines: string[] = [];

  lines.push(`Sprint Execution Plan for "${context.projectName}"`);
  lines.push(`Total: ${plan.totalTasks} tasks in ${plan.batches.length} batches`);
  lines.push(`Estimated: ${plan.estimatedDuration}h parallel (${plan.sequentialDuration}h sequential)`);
  lines.push(`Speedup: ${plan.parallelSpeedup}x`);
  lines.push('');
  lines.push('Execution flow:');

  for (const batch of plan.batches) {
    lines.push(`  Batch ${batch.batchNumber}: ${batch.tasks.length} parallel agents`);
    for (const task of batch.tasks) {
      lines.push(`    - [${task.agentType || '?'}] ${task.title}`);
    }
  }

  lines.push('');
  lines.push('After each batch: merge worktrees -> quality gates -> build verification -> git commit');
  lines.push('');
  lines.push('To execute, follow the batch directives sequentially.');
  lines.push('For each batch, spawn all parallelAgents using the Agent tool with run_in_background=true and isolation="worktree".');
  lines.push('Wait for all agents to complete, then execute postBatchSteps.');

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Utility: Format directive as Claude-readable instruction
// ---------------------------------------------------------------------------

/**
 * Format a sprint directive as a clear instruction set for the orchestrating Claude.
 */
export function formatDirectiveForClaude(directive: SprintExecutionDirective): string {
  const lines: string[] = [];

  lines.push(`# Sprint ${directive.sprintNumber} Execution Directive`);
  lines.push('');
  lines.push(directive.executionPlan);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## Execution Instructions');
  lines.push('');

  for (const batch of directive.batches) {
    lines.push(`### Batch ${batch.batchNumber}/${batch.totalBatches}`);
    lines.push('');
    lines.push('**Step 1: Spawn parallel agents**');
    lines.push('');
    lines.push('Launch all of the following agents in a SINGLE message (parallel):');
    lines.push('');

    for (const agent of batch.parallelAgents) {
      lines.push(`- **${agent.taskTitle}** (${agent.agentType})`);
      lines.push(`  - Agent description: "${agent.agentDescription}"`);
      lines.push(`  - run_in_background: true`);
      lines.push(`  - isolation: "worktree"`);
      lines.push(`  - Task ID: ${agent.taskId}`);
    }

    lines.push('');
    lines.push('**Step 2: Wait for all agents to complete**');
    lines.push('');
    lines.push('**Step 3: Post-batch integration**');
    lines.push('');

    for (const step of batch.postBatchSteps) {
      lines.push(`${step.step}. ${step.description} (${step.action})`);
    }

    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
