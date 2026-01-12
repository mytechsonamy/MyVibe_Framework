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

// Helper to execute a step with error handling
async function executeStep<T>(
  controller: ReadableStreamDefaultController,
  executionId: string,
  stepNumber: number,
  stepName: string,
  executor: () => Promise<T>
): Promise<T> {
  // Send step start event
  sendEvent(controller, {
    type: 'step_start',
    stepNumber,
    stepName,
    executionId,
  });

  // Update step status to running
  await callMCPTool('project-state', 'state_update_execution_step', {
    executionId,
    stepNumber,
    stepName,
    status: 'running',
  });

  try {
    const result = await executor();

    return result;
  } catch (error) {
    // Mark step as failed
    await callMCPTool('project-state', 'state_update_execution_step', {
      executionId,
      stepNumber,
      stepName,
      status: 'failed',
      errorOutput: String(error),
    });

    // Send step error event
    sendEvent(controller, {
      type: 'step_error',
      stepNumber,
      stepName,
      error: String(error),
    });

    throw error; // Re-throw to be caught by outer handler
  }
}

// Helper to complete a step
async function completeStep(
  controller: ReadableStreamDefaultController,
  executionId: string,
  stepNumber: number,
  stepName: string,
  output: string
) {
  await callMCPTool('project-state', 'state_update_execution_step', {
    executionId,
    stepNumber,
    stepName,
    status: 'completed',
    output,
  });

  sendEvent(controller, {
    type: 'step_complete',
    stepNumber,
    stepName,
    output,
  });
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
      let executionId: string | null = null;
      let currentStep = 0;

      try {
        // Step 0: Create execution record
        const executionResult = await callMCPTool('project-state', 'state_create_execution', {
          taskId,
        }) as { success: boolean; execution?: { id: string; executionNumber: number }; error?: string };

        if (!executionResult.success || !executionResult.execution) {
          sendEvent(controller, {
            type: 'error',
            error: executionResult.error || 'Failed to create execution record',
          });
          controller.close();
          return;
        }

        executionId = executionResult.execution.id;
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
        currentStep = 1;
        const generatedCode = await executeStep(
          controller,
          executionId,
          1,
          'Code Generation',
          async () => {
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
            }) as { response?: string; error?: string };

            if (codeResult.error) {
              throw new Error(codeResult.error);
            }

            return codeResult.response || 'Code generation completed.';
          }
        );

        await completeStep(controller, executionId, 1, 'Code Generation', generatedCode);

        // ================================================================
        // Step 2: ChatGPT Review
        // ================================================================
        currentStep = 2;
        const { reviewOutput, chatgptApproved } = await executeStep(
          controller,
          executionId,
          2,
          'ChatGPT Review',
          async () => {
            const reviewResult = await callMCPTool('ai-gateway', 'ai_review_artifact', {
              artifact: generatedCode,
              artifactType: 'code',
              context: `Task: ${taskTitle}\n${taskDescription}`,
              projectId,
              projectName,
              phase: 'DEVELOPMENT',
            }) as { feedback?: string; approved?: boolean; error?: string };

            if (reviewResult.error) {
              throw new Error(reviewResult.error);
            }

            const output = typeof reviewResult.feedback === 'string'
              ? reviewResult.feedback
              : JSON.stringify(reviewResult, null, 2);

            // Default to NOT approved - only approve if explicitly true
            const approved = reviewResult.approved === true;

            return {
              reviewOutput: output,
              chatgptApproved: approved,
            };
          }
        );

        await completeStep(controller, executionId, 2, 'ChatGPT Review', reviewOutput);

        // ================================================================
        // Step 3: Gemini Challenge
        // ================================================================
        currentStep = 3;
        const { challengeOutput, geminiApproved } = await executeStep(
          controller,
          executionId,
          3,
          'Gemini Challenge',
          async () => {
            const challengeResult = await callMCPTool('ai-gateway', 'ai_challenge_artifact', {
              artifact: generatedCode,
              artifactType: 'code',
              context: `Task: ${taskTitle}\n${taskDescription}`,
              focusAreas: ['security', 'performance', 'edge_cases'],
              projectId,
              projectName,
              phase: 'DEVELOPMENT',
            }) as { challenges?: string; issues?: Array<{ severity: string; description?: string }>; error?: string };

            if (challengeResult.error) {
              throw new Error(challengeResult.error);
            }

            let output: string;
            if (typeof challengeResult.challenges === 'string') {
              output = challengeResult.challenges;
            } else if (Array.isArray(challengeResult.issues)) {
              output = challengeResult.issues.map(
                (c) => `[${c.severity || 'info'}] ${c.description || JSON.stringify(c)}`
              ).join('\n');
            } else {
              output = JSON.stringify(challengeResult, null, 2);
            }

            // Default to NOT approved - only approve if explicitly no critical/high issues found
            // AND there are issues array to check (otherwise we don't know)
            let approved = false;
            if (Array.isArray(challengeResult.issues)) {
              const hasCriticalIssues = challengeResult.issues.some(
                (i) => i.severity === 'critical' || i.severity === 'high'
              );
              approved = !hasCriticalIssues;
            }

            return { challengeOutput: output, geminiApproved: approved };
          }
        );

        await completeStep(controller, executionId, 3, 'Gemini Challenge', challengeOutput);

        // ================================================================
        // Step 4: Consensus Check
        // ================================================================
        currentStep = 4;
        const { consensusOutput, consensusReached } = await executeStep(
          controller,
          executionId,
          4,
          'Consensus Check',
          async () => {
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
            }) as { consensus?: boolean; summary?: string; error?: string };

            if (consensusResult.error) {
              throw new Error(consensusResult.error);
            }

            // Consensus requires BOTH AIs to approve AND consensus check to pass
            // Default to NOT reached - require explicit consensus
            const reached = consensusResult.consensus === true && chatgptApproved && geminiApproved;
            const output = consensusResult.summary ||
              (reached ? 'Consensus reached - task approved' : 'Consensus not reached - review needed');

            // Record consensus to SDLC iteration
            await callMCPTool('project-state', 'state_record_consensus', {
              projectId,
              iterationNumber,
              claudeApproved: true,
              chatgptApproved,
              geminiApproved,
              notes: output,
            });

            return { consensusOutput: output, consensusReached: reached };
          }
        );

        await completeStep(controller, executionId, 4, 'Consensus Check', consensusOutput);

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
        console.error(`Execution stream error at step ${currentStep}:`, error);

        // Mark execution as FAILED if we have an executionId
        if (executionId) {
          try {
            await callMCPTool('project-state', 'state_complete_execution', {
              executionId,
              status: 'FAILED',
            });
          } catch (failError) {
            console.error('Failed to mark execution as failed:', failError);
          }
        }

        sendEvent(controller, {
          type: 'error',
          error: `Step ${currentStep} failed: ${String(error)}`,
          stepNumber: currentStep,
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
