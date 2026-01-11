import { NextRequest, NextResponse } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

// POST /api/ai - Perform AI operations
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...params } = body;

    let result;

    switch (action) {
      case 'review':
        // ChatGPT review
        result = await callMCPTool('ai-gateway', 'ai_review_artifact', {
          artifact: params.artifact,
          artifactType: params.artifactType,
          context: params.context,
          projectId: params.projectId,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      case 'challenge':
        // Gemini challenge
        result = await callMCPTool('ai-gateway', 'ai_challenge_artifact', {
          artifact: params.artifact,
          artifactType: params.artifactType,
          context: params.context,
          focusAreas: params.focusAreas,
          projectId: params.projectId,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      case 'consensus':
        // Check consensus
        result = await callMCPTool('ai-gateway', 'ai_check_consensus', {
          artifact: params.artifact,
          artifactType: params.artifactType,
          chatgptReview: params.chatgptReview,
          geminiChallenge: params.geminiChallenge,
        });
        break;

      case 'negotiate':
        // Negotiate disagreements
        result = await callMCPTool('ai-gateway', 'ai_negotiate', {
          artifact: params.artifact,
          artifactType: params.artifactType,
          disagreements: params.disagreements,
          currentIteration: params.currentIteration,
          maxIterations: params.maxIterations,
          projectId: params.projectId,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      case 'decision_consensus':
        // Level 1: Architecture decision consensus
        result = await callMCPTool('ai-gateway', 'ai_decision_consensus', {
          proposal: params.proposal,
          projectName: params.projectName,
          projectContext: params.projectContext,
          phase: params.phase,
        });
        break;

      case 'change_consensus':
        // Level 2: Code change consensus
        result = await callMCPTool('ai-gateway', 'ai_change_consensus', {
          changeSet: params.changeSet,
          projectName: params.projectName,
          projectContext: params.projectContext,
          phase: params.phase,
        });
        break;

      case 'artifact_consensus':
        // Level 3: Artifact consensus
        result = await callMCPTool('ai-gateway', 'ai_artifact_consensus', {
          request: params.request,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      case 'invoke_chatgpt':
        // Direct ChatGPT invocation
        result = await callMCPTool('ai-gateway', 'ai_invoke_chatgpt', {
          prompt: params.prompt,
          role: params.role || 'assistant',
          context: params.context,
          projectId: params.projectId,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      case 'invoke_gemini':
        // Direct Gemini invocation
        result = await callMCPTool('ai-gateway', 'ai_invoke_gemini', {
          prompt: params.prompt,
          role: params.role || 'assistant',
          context: params.context,
          projectId: params.projectId,
          projectName: params.projectName,
          phase: params.phase,
        });
        break;

      default:
        return NextResponse.json(
          { error: `Unknown AI action: ${action}` },
          { status: 400 }
        );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in AI operation:', error);
    return NextResponse.json(
      { error: 'Failed to perform AI operation', details: String(error) },
      { status: 500 }
    );
  }
}
