import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// Helper to determine next action based on project state
function determineNextAction(project: Record<string, unknown>, tasks: Record<string, unknown>): string {
  const currentPhase = project.currentPhase as string || 'REQUIREMENTS';
  const tasksPending = (tasks as { pending?: number }).pending || 0;
  const tasksTotal = (tasks as { total?: number }).total || 0;
  const tasksCompleted = (tasks as { completed?: number }).completed || 0;

  // Phase-specific next actions
  switch (currentPhase) {
    case 'REQUIREMENTS':
      return 'Review and approve requirements document to proceed to Architecture phase';
    case 'ARCHITECTURE':
      return 'Review and approve architecture design to proceed to Planning phase';
    case 'PLANNING':
      return 'Review epic breakdown and task list to proceed to Development phase';
    case 'DEVELOPMENT':
      if (tasksPending > 0) {
        return `Execute next pending task (${tasksCompleted}/${tasksTotal} completed)`;
      }
      return 'All development tasks completed. Proceed to Testing phase';
    case 'TESTING':
      return 'Run quality gates and tests to validate the implementation';
    case 'DEPLOYMENT':
      return 'Prepare deployment artifacts and release';
    default:
      return 'Review current phase status';
  }
}

// GET /api/sdlc - Get SDLC status or next action
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const action = searchParams.get('action');

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    switch (action) {
      case 'status': {
        // Get actual project data from project-state
        const projectResult = await callMCPTool('project-state', 'state_get_project', {
          projectId,
        }) as { success: boolean; project?: Record<string, unknown>; error?: string };

        if (!projectResult.success || !projectResult.project) {
          return NextResponse.json(
            { error: projectResult.error || 'Project not found' },
            { status: 404 }
          );
        }
        const project = projectResult.project;

        // Get tasks info
        let tasks = { total: 0, pending: 0, inProgress: 0, completed: 0 };
        try {
          const tasksResult = await callMCPTool('project-state', 'state_get_tasks', {
            projectId,
          });
          const taskList = (tasksResult as { tasks?: Array<{ status: string }> }).tasks || [];
          tasks = {
            total: taskList.length,
            pending: taskList.filter(t => t.status === 'PENDING').length,
            inProgress: taskList.filter(t => t.status === 'IN_PROGRESS').length,
            completed: taskList.filter(t => t.status === 'COMPLETED').length,
          };
        } catch {
          // Tasks might not exist yet
        }

        const nextAction = determineNextAction(project, tasks);

        return NextResponse.json({
          projectId: project.id,
          projectName: project.name,
          currentPhase: project.currentPhase || 'REQUIREMENTS',
          status: project.status || 'ACTIVE',
          nextAction,
          tasks,
          artifacts: project.artifacts || [],
        });
      }

      case 'next': {
        // Get project and tasks to determine next action
        const projectResult = await callMCPTool('project-state', 'state_get_project', {
          projectId,
        }) as { success: boolean; project?: Record<string, unknown>; error?: string };

        if (!projectResult.success || !projectResult.project) {
          return NextResponse.json(
            { error: projectResult.error || 'Project not found' },
            { status: 404 }
          );
        }
        const project = projectResult.project;

        let tasks = { total: 0, pending: 0, inProgress: 0, completed: 0 };
        try {
          const tasksResult = await callMCPTool('project-state', 'state_get_tasks', {
            projectId,
          });
          const taskList = (tasksResult as { tasks?: Array<{ status: string }> }).tasks || [];
          tasks = {
            total: taskList.length,
            pending: taskList.filter(t => t.status === 'PENDING').length,
            inProgress: taskList.filter(t => t.status === 'IN_PROGRESS').length,
            completed: taskList.filter(t => t.status === 'COMPLETED').length,
          };
        } catch {
          // Tasks might not exist yet
        }

        return NextResponse.json({
          nextAction: determineNextAction(project, tasks),
          currentPhase: project.currentPhase || 'REQUIREMENTS',
        });
      }

      case 'tasks': {
        // Get full task list
        try {
          const tasksResult = await callMCPTool('project-state', 'state_get_tasks', {
            projectId,
          }) as { tasks?: Array<Record<string, unknown>> };
          return NextResponse.json({ tasks: tasksResult.tasks || [] });
        } catch {
          return NextResponse.json({ tasks: [] });
        }
      }

      case 'phase': {
        const phaseType = searchParams.get('phaseType');
        // state_get_phase requires phaseType, so get project's current phase first
        const projectResult = await callMCPTool('project-state', 'state_get_project', {
          projectId,
        }) as { success: boolean; project?: Record<string, unknown>; error?: string };

        if (!projectResult.success || !projectResult.project) {
          return NextResponse.json(
            { error: projectResult.error || 'Project not found' },
            { status: 404 }
          );
        }
        const project = projectResult.project;
        const targetPhase = phaseType || project.currentPhase || 'REQUIREMENTS';

        const phase = await callMCPTool('project-state', 'state_get_phase', {
          projectId,
          phaseType: targetPhase,
        });
        return NextResponse.json(phase);
      }

      default: {
        // Default to status
        const projectResult = await callMCPTool('project-state', 'state_get_project', {
          projectId,
        }) as { success: boolean; project?: Record<string, unknown>; error?: string };

        if (!projectResult.success || !projectResult.project) {
          return NextResponse.json(
            { error: projectResult.error || 'Project not found' },
            { status: 404 }
          );
        }
        const project = projectResult.project;

        return NextResponse.json({
          projectId: project.id,
          projectName: project.name,
          currentPhase: project.currentPhase || 'REQUIREMENTS',
          status: project.status || 'ACTIVE',
        });
      }
    }
  } catch (error) {
    console.error('Error in SDLC operation:', error);
    return NextResponse.json(
      { error: 'Failed to perform SDLC operation', details: String(error) },
      { status: 500 }
    );
  }
}

// POST /api/sdlc - Perform SDLC actions
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, action, ...params } = body;

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    let result;

    switch (action) {
      case 'continue':
        result = await callMCPTool('sdlc-orchestrator', 'sdlc_continue', {
          projectId,
          feedback: params.feedback,
        });
        break;

      case 'advance_phase':
        result = await callMCPTool('project-state', 'state_advance_phase', {
          projectId,
          force: params.force || false,
        });
        break;

      case 'start_phase':
        result = await callMCPTool('project-state', 'state_start_phase', {
          projectId,
          phaseType: params.phaseType,
        });
        break;

      case 'create_iteration':
        result = await callMCPTool('project-state', 'state_create_iteration', {
          projectId,
          claudeOutput: params.claudeOutput,
        });
        break;

      case 'record_human_approval':
        result = await callMCPTool('project-state', 'state_record_human_approval', {
          projectId,
          iterationNumber: params.iterationNumber,
          approved: params.approved,
          feedback: params.feedback,
          approvedBy: params.approvedBy,
        });
        break;

      case 'update_task':
        if (!params.taskId) {
          return NextResponse.json(
            { error: 'taskId is required' },
            { status: 400 }
          );
        }
        result = await callMCPTool('project-state', 'state_update_task', {
          taskId: params.taskId,
          status: params.status,
          output: params.output,
          actualHours: params.actualHours,
        });
        break;

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in SDLC action:', error);
    return NextResponse.json(
      { error: 'Failed to perform SDLC action', details: String(error) },
      { status: 500 }
    );
  }
}
