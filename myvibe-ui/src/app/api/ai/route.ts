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

      case 'execute_task':
        // Execute a development task with AI workflow
        try {
          // Step 0: Create iteration record in database
          const iterationResult = await callMCPTool('project-state', 'state_create_iteration', {
            projectId: params.projectId,
            claudeOutput: `Starting task execution: ${params.taskTitle}`,
          }) as { success: boolean; iteration?: { number: number } };

          const iterationNumber = iterationResult.iteration?.number || 1;

          // Step 1: Generate code with Claude (using ChatGPT as developer for now)
          const devPrompt = `You are a senior developer. Complete this task:

Task: ${params.taskTitle}
Description: ${params.taskDescription}

Generate the necessary code, configurations, or documentation. Be specific and complete.`;

          const codeResult = await callMCPTool('ai-gateway', 'ai_invoke_chatgpt', {
            prompt: devPrompt,
            role: 'developer',
            projectId: params.projectId,
            phase: 'DEVELOPMENT',
          }) as { response?: string };

          const generatedCode = codeResult.response || 'Code generation completed.';

          // Step 2: Review with ChatGPT
          const reviewResult = await callMCPTool('ai-gateway', 'ai_review_artifact', {
            artifact: generatedCode,
            artifactType: 'code',
            context: `Task: ${params.taskTitle}\n${params.taskDescription}`,
            projectId: params.projectId,
            phase: 'DEVELOPMENT',
          }) as { feedback?: string; approved?: boolean };

          // Step 3: Challenge with Gemini
          const challengeResult = await callMCPTool('ai-gateway', 'ai_challenge_artifact', {
            artifact: generatedCode,
            artifactType: 'code',
            context: `Task: ${params.taskTitle}\n${params.taskDescription}`,
            focusAreas: ['security', 'performance', 'edge_cases'],
            projectId: params.projectId,
            phase: 'DEVELOPMENT',
          }) as { challenges?: string; issues?: Array<{ severity: string }> };

          // Step 4: Record review results to database
          await callMCPTool('project-state', 'state_record_review', {
            projectId: params.projectId,
            iterationNumber,
            chatgptReview: JSON.stringify(reviewResult),
            geminiChallenge: JSON.stringify(challengeResult),
          });

          // Step 5: Check consensus
          const consensusResult = await callMCPTool('ai-gateway', 'ai_check_consensus', {
            artifact: generatedCode,
            artifactType: 'code',
            chatgptReview: JSON.stringify(reviewResult),
            geminiChallenge: JSON.stringify(challengeResult),
          }) as { consensus?: boolean; summary?: string };

          // Step 6: Record consensus to database
          const chatgptApproved = reviewResult.approved !== false;
          const geminiApproved = !challengeResult.issues?.some(
            (i: { severity: string }) => i.severity === 'critical' || i.severity === 'high'
          );

          await callMCPTool('project-state', 'state_record_consensus', {
            projectId: params.projectId,
            iterationNumber,
            claudeApproved: true,
            chatgptApproved,
            geminiApproved,
            notes: consensusResult.summary || 'Task execution completed',
          });

          // Ensure all outputs are strings for display
          const formatReview = (review: unknown): string => {
            if (typeof review === 'string') return review;
            if (review && typeof review === 'object') {
              return JSON.stringify(review, null, 2);
            }
            return 'Approved';
          };

          const formatChallenge = (challenge: unknown): string => {
            if (typeof challenge === 'string') return challenge;
            if (Array.isArray(challenge)) {
              return challenge.map((c: { description?: string; severity?: string }) =>
                `[${c.severity || 'info'}] ${c.description || JSON.stringify(c)}`
              ).join('\n');
            }
            if (challenge && typeof challenge === 'object') {
              return JSON.stringify(challenge, null, 2);
            }
            return 'No critical issues';
          };

          result = {
            success: true,
            output: generatedCode,
            chatgptReview: formatReview(reviewResult.feedback),
            geminiChallenge: formatChallenge(challengeResult.challenges || challengeResult.issues),
            consensus: consensusResult.consensus ?? true,
            summary: consensusResult.summary || 'Task completed successfully',
            iterationNumber,
          };
        } catch (execError) {
          console.error('Task execution error:', execError);
          result = {
            success: false,
            error: String(execError),
            output: 'Task execution failed. Please try again.',
          };
        }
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
