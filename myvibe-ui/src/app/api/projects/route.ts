import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { callMCPTool } from '@/lib/mcp/client';
import { checkProjectLimit } from '@/lib/auth/users';

// GET /api/projects - List projects for current user or get project by ID
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('id');

    if (projectId) {
      // Get specific project with ownership check
      const result = await callMCPTool<{ success: boolean; project?: { ownerId?: string } }>('project-state', 'state_get_project', {
        projectId,
      });

      // Verify the requesting user owns this project
      if (result?.project?.ownerId && result.project.ownerId !== session.user.id) {
        return NextResponse.json(
          { error: 'Forbidden: you do not own this project' },
          { status: 403 }
        );
      }

      return NextResponse.json(result);
    }

    // List all projects for current user
    const result = await callMCPTool('project-state', 'state_list_projects', {
      ownerId: session.user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching projects:', error);
    return NextResponse.json(
      { error: 'Failed to fetch projects', details: String(error) },
      { status: 500 }
    );
  }
}

// POST /api/projects - Create a new project for current user
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Check project limit before creating
    const limitCheck = await checkProjectLimit(session.user.id);
    if (!limitCheck.canCreate) {
      return NextResponse.json(
        {
          error: 'Project limit reached',
          currentCount: limitCheck.currentCount,
          maxAllowed: limitCheck.maxAllowed,
          licenseType: limitCheck.licenseType,
          reason: limitCheck.reason,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, description, type, techStack, existingRepoPath } = body;

    const result = await callMCPTool('project-state', 'state_create_project', {
      name,
      description,
      type: type || 'GREENFIELD',
      techStack: techStack || [],
      existingRepoPath,
      ownerId: session.user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error creating project:', error);
    return NextResponse.json(
      { error: 'Failed to create project', details: String(error) },
      { status: 500 }
    );
  }
}
