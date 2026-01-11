import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// GET /api/workspace - Workspace file operations
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const action = searchParams.get('action');
    const path = searchParams.get('path');

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    switch (action) {
      case 'list': {
        try {
          const result = await callMCPTool('dev-tools', 'dev_file_list', {
            projectId,
            recursive: true,
          }) as { success?: boolean; files?: unknown[]; error?: string };

          if (result.success === false) {
            return NextResponse.json({ files: [], error: result.error });
          }

          return NextResponse.json({ files: result.files || [] });
        } catch {
          // Workspace might not exist yet
          return NextResponse.json({ files: [] });
        }
      }

      case 'read': {
        if (!path) {
          return NextResponse.json(
            { error: 'path is required for read action' },
            { status: 400 }
          );
        }

        try {
          const result = await callMCPTool('dev-tools', 'dev_file_read', {
            projectId,
            path,
          }) as { success?: boolean; content?: string; error?: string };

          if (result.success === false) {
            return NextResponse.json({ content: '', error: result.error });
          }

          return NextResponse.json({ content: result.content || '' });
        } catch (err) {
          return NextResponse.json({ content: '', error: String(err) });
        }
      }

      default: {
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
      }
    }
  } catch (error) {
    console.error('Error in workspace operation:', error);
    return NextResponse.json(
      { error: 'Failed to perform workspace operation', details: String(error) },
      { status: 500 }
    );
  }
}
