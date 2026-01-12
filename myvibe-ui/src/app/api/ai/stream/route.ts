import { NextRequest } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

interface ExecutionEvent {
  type: 'step_start' | 'step_output' | 'step_complete' | 'step_error' | 'file_change' | 'execution_complete' | 'error';
  stepNumber?: number;
  stepName?: string;
  output?: string;
  error?: string;
  filePath?: string;
  fileAction?: string;
  executionId?: string;
  consensus?: boolean;
  chatgptApproved?: boolean;
  geminiApproved?: boolean;
}

// Helper to send SSE event
function sendEvent(controller: ReadableStreamDefaultController, event: ExecutionEvent) {
  const encoder = new TextEncoder();
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}

// POST /api/ai/stream - Stream AI task execution with real-time updates
export async function POST(request: NextRequest) {
  const { taskId, taskTitle, taskDescription, projectId, projectName } = await request.json();

  if (!taskId || !projectId) {
    return new Response(JSON.stringify({ error: 'Missing taskId or projectId' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Step 0: Create execution record
        const executionResult = await callMCPTool('project-state', 'state_create_execution', {
          taskId,
        }) as { success: boolean; execution?: { id: string; executionNumber: number } };

        if (!executionResult.success || !executionResult.execution) {
          sendEvent(controller, {
            type: 'error',
            error: 'Failed to create execution record',
          });
          controller.close();
          return;
        }

        const executionId = executionResult.execution.id;
        const executionNumber = executionResult.execution.executionNumber;

        // Also create iteration record for SDLC tracking
        const iterationResult = await callMCPTool('project-state', 'state_create_iteration', {
          projectId,
          claudeOutput: `Starting task execution #${executionNumber}: ${taskTitle}`,
        }) as { success: boolean; iteration?: { number: number } };

        const iterationNumber = iterationResult.iteration?.number || 1;

        // ================================================================
        // Step 1: Code Generation
        // ================================================================
        sendEvent(controller, {
          type: 'step_start',
          stepNumber: 1,
          stepName: 'Code Generation',
          executionId,
        });

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 1,
          stepName: 'Code Generation',
          status: 'running',
        });

        const devPrompt = `You are a senior developer. Complete this task:

Task: ${taskTitle}
Description: ${taskDescription}

Generate the necessary code, configurations, or documentation. Be specific and complete.`;

        const codeResult = await callMCPTool('ai-gateway', 'ai_invoke_chatgpt', {
          prompt: devPrompt,
          role: 'developer',
          projectId,
          projectName,
          phase: 'DEVELOPMENT',
        }) as { response?: string };

        const generatedCode = codeResult.response || 'Code generation completed.';

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 1,
          stepName: 'Code Generation',
          status: 'completed',
          output: generatedCode,
        });

        sendEvent(controller, {
          type: 'step_complete',
          stepNumber: 1,
          stepName: 'Code Generation',
          output: generatedCode,
        });

        // ================================================================
        // Step 2: ChatGPT Review
        // ================================================================
        sendEvent(controller, {
          type: 'step_start',
          stepNumber: 2,
          stepName: 'ChatGPT Review',
          executionId,
        });

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 2,
          stepName: 'ChatGPT Review',
          status: 'running',
        });

        const reviewResult = await callMCPTool('ai-gateway', 'ai_review_artifact', {
          artifact: generatedCode,
          artifactType: 'code',
          context: `Task: ${taskTitle}\n${taskDescription}`,
          projectId,
          projectName,
          phase: 'DEVELOPMENT',
        }) as { feedback?: string; approved?: boolean };

        const reviewOutput = typeof reviewResult.feedback === 'string'
          ? reviewResult.feedback
          : JSON.stringify(reviewResult, null, 2);

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 2,
          stepName: 'ChatGPT Review',
          status: 'completed',
          output: reviewOutput,
        });

        sendEvent(controller, {
          type: 'step_complete',
          stepNumber: 2,
          stepName: 'ChatGPT Review',
          output: reviewOutput,
        });

        // ================================================================
        // Step 3: Gemini Challenge
        // ================================================================
        sendEvent(controller, {
          type: 'step_start',
          stepNumber: 3,
          stepName: 'Gemini Challenge',
          executionId,
        });

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 3,
          stepName: 'Gemini Challenge',
          status: 'running',
        });

        const challengeResult = await callMCPTool('ai-gateway', 'ai_challenge_artifact', {
          artifact: generatedCode,
          artifactType: 'code',
          context: `Task: ${taskTitle}\n${taskDescription}`,
          focusAreas: ['security', 'performance', 'edge_cases'],
          projectId,
          projectName,
          phase: 'DEVELOPMENT',
        }) as { challenges?: string; issues?: Array<{ severity: string; description?: string }> };

        let challengeOutput: string;
        if (typeof challengeResult.challenges === 'string') {
          challengeOutput = challengeResult.challenges;
        } else if (Array.isArray(challengeResult.issues)) {
          challengeOutput = challengeResult.issues.map(
            (c) => `[${c.severity || 'info'}] ${c.description || JSON.stringify(c)}`
          ).join('\n');
        } else {
          challengeOutput = JSON.stringify(challengeResult, null, 2);
        }

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 3,
          stepName: 'Gemini Challenge',
          status: 'completed',
          output: challengeOutput,
        });

        sendEvent(controller, {
          type: 'step_complete',
          stepNumber: 3,
          stepName: 'Gemini Challenge',
          output: challengeOutput,
        });

        // ================================================================
        // Step 4: Consensus Check
        // ================================================================
        sendEvent(controller, {
          type: 'step_start',
          stepNumber: 4,
          stepName: 'Consensus Check',
          executionId,
        });

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 4,
          stepName: 'Consensus Check',
          status: 'running',
        });

        // Record review to SDLC iteration
        await callMCPTool('project-state', 'state_record_review', {
          projectId,
          iterationNumber,
          chatgptReview: reviewOutput,
          geminiChallenge: challengeOutput,
        });

        // Check consensus
        const consensusResult = await callMCPTool('ai-gateway', 'ai_check_consensus', {
          artifact: generatedCode,
          artifactType: 'code',
          chatgptReview: reviewOutput,
          geminiChallenge: challengeOutput,
        }) as { consensus?: boolean; summary?: string };

        // Determine approvals
        const chatgptApproved = reviewResult.approved !== false;
        const geminiApproved = !challengeResult.issues?.some(
          (i) => i.severity === 'critical' || i.severity === 'high'
        );
        const consensusReached = consensusResult.consensus ?? (chatgptApproved && geminiApproved);

        const consensusOutput = consensusResult.summary ||
          (consensusReached ? 'Consensus reached - task approved' : 'Consensus not reached - review needed');

        await callMCPTool('project-state', 'state_update_execution_step', {
          executionId,
          stepNumber: 4,
          stepName: 'Consensus Check',
          status: 'completed',
          output: consensusOutput,
        });

        // Record consensus to SDLC iteration
        await callMCPTool('project-state', 'state_record_consensus', {
          projectId,
          iterationNumber,
          claudeApproved: true,
          chatgptApproved,
          geminiApproved,
          notes: consensusOutput,
        });

        sendEvent(controller, {
          type: 'step_complete',
          stepNumber: 4,
          stepName: 'Consensus Check',
          output: consensusOutput,
        });

        // ================================================================
        // Complete execution
        // ================================================================
        await callMCPTool('project-state', 'state_complete_execution', {
          executionId,
          status: 'COMPLETED',
          codeGeneration: generatedCode,
          chatgptReview: reviewOutput,
          geminiChallenge: challengeOutput,
          consensusResult: consensusOutput,
          chatgptApproved,
          geminiApproved,
          consensusReached,
        });

        sendEvent(controller, {
          type: 'execution_complete',
          executionId,
          consensus: consensusReached,
          chatgptApproved,
          geminiApproved,
          output: consensusOutput,
        });

        controller.close();
      } catch (error) {
        console.error('Execution stream error:', error);
        sendEvent(controller, {
          type: 'error',
          error: String(error),
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
