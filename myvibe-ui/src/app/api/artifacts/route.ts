import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// GET /api/artifacts - Get artifact by type
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const type = searchParams.get('type');
    const version = searchParams.get('version');

    if (!projectId || !type) {
      return NextResponse.json(
        { error: 'projectId and type are required' },
        { status: 400 }
      );
    }

    const result = await callMCPTool('project-state', 'state_get_artifact', {
      projectId,
      type,
      version: version ? parseInt(version, 10) : undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching artifact:', error);
    return NextResponse.json(
      { error: 'Failed to fetch artifact', details: String(error) },
      { status: 500 }
    );
  }
}

// POST /api/artifacts - Save artifact
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, type, title, content, metadata } = body;

    if (!projectId || !type || !title || !content) {
      return NextResponse.json(
        { error: 'projectId, type, title, and content are required' },
        { status: 400 }
      );
    }

    const result = await callMCPTool('project-state', 'state_save_artifact', {
      projectId,
      type,
      title,
      content,
      metadata,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error saving artifact:', error);
    return NextResponse.json(
      { error: 'Failed to save artifact', details: String(error) },
      { status: 500 }
    );
  }
}
