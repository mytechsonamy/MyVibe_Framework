import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// GET /api/decisions - Get architecture decisions and iteration history
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const type = searchParams.get('type') || 'all'; // 'decisions', 'iterations', or 'all'

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    const results: {
      decisions?: unknown[];
      iterations?: unknown[];
    } = {};

    // Fetch architecture decisions
    if (type === 'decisions' || type === 'all') {
      try {
        const decisionsResult = await callMCPTool('project-state', 'state_get_decisions', {
          projectId,
        });
        results.decisions = (decisionsResult as { decisions?: unknown[] }).decisions || [];
      } catch (err) {
        console.error('Error fetching decisions:', err);
        results.decisions = [];
      }
    }

    // Fetch iteration history with consensus status
    if (type === 'iterations' || type === 'all') {
      try {
        const iterationsResult = await callMCPTool('project-state', 'state_get_iteration_history', {
          projectId,
          limit: 10,
        });
        results.iterations = (iterationsResult as { iterations?: unknown[] }).iterations || [];
      } catch (err) {
        console.error('Error fetching iterations:', err);
        results.iterations = [];
      }
    }

    return NextResponse.json(results);
  } catch (error) {
    console.error('Error in decisions API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch decisions', details: String(error) },
      { status: 500 }
    );
  }
}
