/**
 * Dependency Graph Resolver
 *
 * Parses task dependencies and groups independent tasks into parallel batches.
 * Uses topological sort (Kahn's algorithm) to determine execution order.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TaskNode {
  id: string;
  title: string;
  dependencies: string[];
  estimatedHours: number;
  agentType?: string;
}

export interface TaskBatch {
  batchNumber: number;
  tasks: TaskNode[];
  dependsOn: number[];
}

export interface ExecutionPlan {
  batches: TaskBatch[];
  criticalPath: string[];
  estimatedDuration: number;
  sequentialDuration: number;
  parallelSpeedup: number;
  totalTasks: number;
}

// ---------------------------------------------------------------------------
// Core Algorithm
// ---------------------------------------------------------------------------

/**
 * Build an execution plan from tasks with dependencies.
 *
 * Algorithm:
 *   1. Build adjacency list and in-degree map
 *   2. Topological sort via Kahn's algorithm
 *   3. Group by depth (tasks at same depth can run in parallel)
 *   4. Calculate critical path for scheduling insight
 */
export function resolveExecutionPlan(tasks: TaskNode[]): ExecutionPlan {
  if (tasks.length === 0) {
    return {
      batches: [],
      criticalPath: [],
      estimatedDuration: 0,
      sequentialDuration: 0,
      parallelSpeedup: 1,
      totalTasks: 0,
    };
  }

  const taskMap = new Map<string, TaskNode>();
  for (const task of tasks) {
    taskMap.set(task.id, task);
  }

  // Filter dependencies to only include tasks in the current set
  const validIds = new Set(tasks.map(t => t.id));

  // Build in-degree map and adjacency list (reverse: parent -> children)
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>(); // parent -> children that depend on it
  const parents = new Map<string, string[]>();   // child -> parents it depends on

  for (const task of tasks) {
    inDegree.set(task.id, 0);
    children.set(task.id, []);
    parents.set(task.id, []);
  }

  for (const task of tasks) {
    const deps = (task.dependencies || []).filter(d => validIds.has(d));
    for (const dep of deps) {
      inDegree.set(task.id, (inDegree.get(task.id) || 0) + 1);
      children.get(dep)!.push(task.id);
      parents.get(task.id)!.push(dep);
    }
  }

  // Detect circular dependencies
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function hasCycle(nodeId: string): boolean {
    if (visiting.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visiting.add(nodeId);
    for (const child of children.get(nodeId) || []) {
      if (hasCycle(child)) return true;
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  }

  for (const task of tasks) {
    if (hasCycle(task.id)) {
      throw new Error(
        `Circular dependency detected involving task "${task.title}" (${task.id}). ` +
        `Check the dependencies array for cycles.`
      );
    }
  }

  // Kahn's algorithm with depth tracking
  const depth = new Map<string, number>();
  const queue: string[] = [];

  for (const task of tasks) {
    if (inDegree.get(task.id) === 0) {
      queue.push(task.id);
      depth.set(task.id, 0);
    }
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);

    for (const child of children.get(current) || []) {
      const newDegree = (inDegree.get(child) || 1) - 1;
      inDegree.set(child, newDegree);

      // Depth = max depth of all parents + 1
      const parentDepth = depth.get(current) || 0;
      const currentChildDepth = depth.get(child) || 0;
      depth.set(child, Math.max(currentChildDepth, parentDepth + 1));

      if (newDegree === 0) {
        queue.push(child);
      }
    }
  }

  // Check for unresolved tasks (shouldn't happen after cycle check, but be safe)
  if (sorted.length !== tasks.length) {
    const unresolvedIds = tasks.filter(t => !sorted.includes(t.id)).map(t => t.id);
    throw new Error(
      `Could not resolve execution order for ${unresolvedIds.length} tasks. ` +
      `Possible missing dependency references: ${unresolvedIds.join(', ')}`
    );
  }

  // Group by depth into batches
  const maxDepth = Math.max(...Array.from(depth.values()), 0);
  const batches: TaskBatch[] = [];

  for (let d = 0; d <= maxDepth; d++) {
    const batchTasks = sorted
      .filter(id => depth.get(id) === d)
      .map(id => taskMap.get(id)!)
      .filter(Boolean);

    if (batchTasks.length > 0) {
      const dependsOn = d > 0 ? [d] : []; // depends on previous batch number
      batches.push({
        batchNumber: d + 1,
        tasks: batchTasks,
        dependsOn: d > 0 ? [d] : [],
      });
    }
  }

  // Calculate critical path
  const criticalPath = calculateCriticalPath(tasks, taskMap, children, depth);

  // Calculate durations
  const sequentialDuration = tasks.reduce((sum, t) => sum + (t.estimatedHours || 1), 0);
  const estimatedDuration = batches.reduce((sum, batch) => {
    const batchMax = Math.max(...batch.tasks.map(t => t.estimatedHours || 1));
    return sum + batchMax;
  }, 0);
  const parallelSpeedup = sequentialDuration > 0
    ? Math.round((sequentialDuration / estimatedDuration) * 100) / 100
    : 1;

  return {
    batches,
    criticalPath,
    estimatedDuration,
    sequentialDuration,
    parallelSpeedup,
    totalTasks: tasks.length,
  };
}

// ---------------------------------------------------------------------------
// Critical Path
// ---------------------------------------------------------------------------

/**
 * Find the critical path (longest weighted path through the dependency graph).
 */
function calculateCriticalPath(
  tasks: TaskNode[],
  taskMap: Map<string, TaskNode>,
  children: Map<string, string[]>,
  depth: Map<string, number>
): string[] {
  // Longest path from any root to any leaf (weighted by estimatedHours)
  const longestTo = new Map<string, number>();
  const predecessor = new Map<string, string | null>();

  // Process in topological order (by depth)
  const byDepth = [...tasks].sort((a, b) => (depth.get(a.id) || 0) - (depth.get(b.id) || 0));

  for (const task of byDepth) {
    longestTo.set(task.id, task.estimatedHours || 1);
    predecessor.set(task.id, null);
  }

  for (const task of byDepth) {
    const currentLength = longestTo.get(task.id) || 0;
    for (const childId of children.get(task.id) || []) {
      const childTask = taskMap.get(childId);
      if (!childTask) continue;

      const newLength = currentLength + (childTask.estimatedHours || 1);
      if (newLength > (longestTo.get(childId) || 0)) {
        longestTo.set(childId, newLength);
        predecessor.set(childId, task.id);
      }
    }
  }

  // Find the task with the longest path
  let endTaskId = tasks[0]?.id;
  let maxLength = 0;
  for (const [id, length] of longestTo) {
    if (length > maxLength) {
      maxLength = length;
      endTaskId = id;
    }
  }

  // Trace back the path
  const path: string[] = [];
  let current: string | null | undefined = endTaskId;
  while (current) {
    path.unshift(current);
    current = predecessor.get(current) || null;
  }

  return path;
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/**
 * Split an execution plan's batches to respect a maximum parallel agent count.
 * If a batch has more tasks than maxParallel, split it into sub-batches.
 */
export function limitParallelism(plan: ExecutionPlan, maxParallel: number): ExecutionPlan {
  if (maxParallel <= 0) return plan;

  const newBatches: TaskBatch[] = [];
  let batchCounter = 1;

  for (const batch of plan.batches) {
    if (batch.tasks.length <= maxParallel) {
      newBatches.push({ ...batch, batchNumber: batchCounter });
      batchCounter++;
    } else {
      // Split into sub-batches of maxParallel
      for (let i = 0; i < batch.tasks.length; i += maxParallel) {
        const chunk = batch.tasks.slice(i, i + maxParallel);
        newBatches.push({
          batchNumber: batchCounter,
          tasks: chunk,
          dependsOn: batchCounter > 1 ? [batchCounter - 1] : [],
        });
        batchCounter++;
      }
    }
  }

  return {
    ...plan,
    batches: newBatches,
  };
}

/**
 * Print a human-readable execution plan summary.
 */
export function formatExecutionPlan(plan: ExecutionPlan): string {
  const lines: string[] = [];

  lines.push(`Execution Plan: ${plan.totalTasks} tasks in ${plan.batches.length} batches`);
  lines.push(`Sequential: ${plan.sequentialDuration}h | Parallel: ${plan.estimatedDuration}h | Speedup: ${plan.parallelSpeedup}x`);
  lines.push('');

  for (const batch of plan.batches) {
    const deps = batch.dependsOn.length > 0
      ? ` (after batch ${batch.dependsOn.join(', ')})`
      : ' (no dependencies)';
    lines.push(`Batch ${batch.batchNumber}${deps}:`);
    for (const task of batch.tasks) {
      const agent = task.agentType || 'unassigned';
      lines.push(`  - [${agent}] ${task.title} (${task.estimatedHours || 1}h)`);
    }
  }

  if (plan.criticalPath.length > 0) {
    lines.push('');
    lines.push(`Critical path: ${plan.criticalPath.join(' -> ')}`);
  }

  return lines.join('\n');
}
