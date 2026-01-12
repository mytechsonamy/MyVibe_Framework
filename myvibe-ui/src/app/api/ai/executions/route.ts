import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// GET /api/ai/executions - Get execution history for a task
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const taskId = searchParams.get('taskId');
  const executionId = searchParams.get('executionId');
  const limit = searchParams.get('limit');

  try {
    if (executionId) {
      // Get single execution detail
      const result = await callMCPTool('project-state', 'state_get_execution_detail', {
        executionId,
      });
      return NextResponse.json(result);
    }

    if (taskId) {
      // Get execution history for task
      const result = await callMCPTool('project-state', 'state_get_executions', {
        taskId,
        limit: limit ? parseInt(limit, 10) : 10,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: 'Missing taskId or executionId parameter' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error fetching executions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch executions', details: String(error) },
      { status: 500 }
    );
  }
}
