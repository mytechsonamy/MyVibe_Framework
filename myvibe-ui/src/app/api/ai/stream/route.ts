import { NextRequest } from 'next/server';
import { callMCPTool } from '@/lib/mcp/client';

const MAX_REVIEW_ITERATIONS = 5; // Maximum iterations before requiring human approval

interface ExecutionEvent {
  type: 'step_start' | 'step_output' | 'step_complete' | 'step_error' | 'file_change' | 'execution_complete' | 'iteration_start' | 'error';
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
  iteration?: number;
  maxIterations?: number;
  requiresHumanApproval?: boolean;
}

interface PreviousFeedback {
  iteration: number;
  chatgptReview: string;
  geminiChallenge: string;
  chatgptApproved: boolean;
  geminiApproved: boolean;
}

// Helper to get previous execution feedback for a task
async function getPreviousFeedback(taskId: string): Promise<PreviousFeedback[]> {
  try {
    const result = await callMCPTool('project-state', 'state_get_task_executions', {
      taskId,
      limit: 10,
    }) as { success: boolean; executions?: Array<{
      executionNumber: number;
      chatgptReview?: string;
      geminiChallenge?: string;
      chatgptApproved?: boolean;
      geminiApproved?: boolean;
    }> };

    if (!result.success || !result.executions) {
      return [];
    }

    return result.executions
      .filter(e => e.chatgptReview || e.geminiChallenge)
      .map(e => ({
        iteration: e.executionNumber,
        chatgptReview: e.chatgptReview || '',
        geminiChallenge: e.geminiChallenge || '',
        chatgptApproved: e.chatgptApproved || false,
        geminiApproved: e.geminiApproved || false,
      }));
  } catch (error) {
    console.error('Failed to get previous feedback:', error);
    return [];
  }
}

// Helper to format previous feedback for AI context
function formatPreviousFeedback(feedbackHistory: PreviousFeedback[]): string {
  if (feedbackHistory.length === 0) return '';

  const formatted = feedbackHistory.map(f => {
    const parts = [`=== Iteration ${f.iteration} ===`];

    if (f.chatgptReview) {
      parts.push(`ChatGPT Review (${f.chatgptApproved ? 'APPROVED' : 'NOT APPROVED'}):`);
      parts.push(f.chatgptReview);
    }

    if (f.geminiChallenge) {
      parts.push(`Gemini Challenge (${f.geminiApproved ? 'APPROVED' : 'NOT APPROVED'}):`);
      parts.push(f.geminiChallenge);
    }

    return parts.join('\n');
  }).join('\n\n');

  return `\n\n--- PREVIOUS REVIEW FEEDBACK (Address these issues) ---\n${formatted}\n--- END PREVIOUS FEEDBACK ---\n`;
}

// Helper to send SSE event safely (handles closed controller)
function sendEvent(controller: ReadableStreamDefaultController, event: ExecutionEvent, controllerClosed: { value: boolean }) {
  if (controllerClosed.value) {
    console.warn('Attempted to send event after controller closed:', event.type);
    return;
  }
  try {
    const encoder = new TextEncoder();
    controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
  } catch (error) {
    // Controller may have been closed by client disconnect
    console.warn('Failed to send event (controller may be closed):', error);
    controllerClosed.value = true;
  }
}

// Helper to safely close controller
function safeCloseController(controller: ReadableStreamDefaultController, controllerClosed: { value: boolean }) {
  if (controllerClosed.value) {
    return;
  }
  try {
    controller.close();
    controllerClosed.value = true;
  } catch (error) {
    console.warn('Failed to close controller:', error);
    controllerClosed.value = true;
  }
}

// Helper to execute a step with error handling
async function executeStep<T>(
  controller: ReadableStreamDefaultController,
  controllerClosed: { value: boolean },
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
  }, controllerClosed);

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
    }, controllerClosed);

    throw error; // Re-throw to be caught by outer handler
  }
}

// Helper to complete a step
async function completeStep(
  controller: ReadableStreamDefaultController,
  controllerClosed: { value: boolean },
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
  }, controllerClosed);
}

// POST /api/ai/stream - Stream AI task execution with real-time updates
export async function POST(request: NextRequest) {
  let { taskId, taskTitle, taskDescription, projectId, projectName, maxIterations: requestedMaxIterations } = await request.json();

  if (!taskId || !projectId) {
    return new Response(JSON.stringify({ error: 'Missing taskId or projectId' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Fetch task details if not provided in request
  if (!taskTitle || !taskDescription) {
    try {
      const tasksResult = await callMCPTool('project-state', 'state_get_tasks', {
        projectId,
      }) as { success: boolean; tasks?: Array<{ id: string; title: string; description: string }> };

      if (tasksResult.success && tasksResult.tasks) {
        const task = tasksResult.tasks.find(t => t.id === taskId);
        if (task) {
          taskTitle = taskTitle || task.title;
          taskDescription = taskDescription || task.description;
        }
      }
    } catch (error) {
      console.warn('Failed to fetch task details:', error);
    }
  }

  // Validate we have task details
  if (!taskTitle || !taskDescription) {
    return new Response(JSON.stringify({ error: 'Task not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Use requested max iterations if provided (for "Try More Iterations" flow), otherwise use default
  const effectiveMaxIterations = requestedMaxIterations && requestedMaxIterations > MAX_REVIEW_ITERATIONS
    ? requestedMaxIterations
    : MAX_REVIEW_ITERATIONS;

  const stream = new ReadableStream({
    async start(controller) {
      let executionId: string | null = null;
      let currentStep = 0;
      const controllerClosed = { value: false };

      try {
        // Step 0: Create execution record
        const executionResult = await callMCPTool('project-state', 'state_create_execution', {
          taskId,
        }) as { success: boolean; execution?: { id: string; executionNumber: number }; error?: string };

        if (!executionResult.success || !executionResult.execution) {
          sendEvent(controller, {
            type: 'error',
            error: executionResult.error || 'Failed to create execution record',
          }, controllerClosed);
          safeCloseController(controller, controllerClosed);
          return;
        }

        executionId = executionResult.execution.id;
        const executionNumber = executionResult.execution.executionNumber;

        // Update task status to IN_PROGRESS when execution starts
        await callMCPTool('project-state', 'state_update_task', {
          taskId,
          status: 'IN_PROGRESS',
        });

        // Get previous feedback from earlier executions
        const previousFeedbackHistory = await getPreviousFeedback(taskId);
        const previousFeedbackText = formatPreviousFeedback(previousFeedbackHistory);
        const currentIteration = previousFeedbackHistory.length + 1;

        // Check if max iterations reached
        if (currentIteration > effectiveMaxIterations) {
          // Mark execution as completed with requires_human_approval flag
          await callMCPTool('project-state', 'state_complete_execution', {
            executionId,
            status: 'COMPLETED',
            consensusReached: false,
            chatgptApproved: false,
            geminiApproved: false,
          });

          sendEvent(controller, {
            type: 'execution_complete',
            executionId,
            consensus: false,
            chatgptApproved: false,
            geminiApproved: false,
            requiresHumanApproval: true,
            iteration: currentIteration,
            maxIterations: effectiveMaxIterations,
            output: `Maximum iterations (${MAX_REVIEW_ITERATIONS}) reached. Human approval required to continue.`,
          }, controllerClosed);
          safeCloseController(controller, controllerClosed);
          return;
        }

        // Send iteration start event
        sendEvent(controller, {
          type: 'iteration_start',
          iteration: currentIteration,
          maxIterations: effectiveMaxIterations,
          output: previousFeedbackHistory.length > 0
            ? `Iteration ${currentIteration}/${MAX_REVIEW_ITERATIONS} - Addressing ${previousFeedbackHistory.length} previous review(s)`
            : `Iteration ${currentIteration}/${MAX_REVIEW_ITERATIONS} - Initial execution`,
        }, controllerClosed);

        // Also create iteration record for SDLC tracking
        const iterationResult = await callMCPTool('project-state', 'state_create_iteration', {
          projectId,
          claudeOutput: `Starting task execution #${executionNumber} (iteration ${currentIteration}): ${taskTitle}`,
        }) as { success: boolean; iteration?: { number: number } };

        const iterationNumber = iterationResult.iteration?.number || 1;

        // ================================================================
        // Step 1: Code Generation using Claude (with previous feedback context)
        // ================================================================
        currentStep = 1;

        // Get workspace path for file writing
        let workspacePath: string | null = null;
        try {
          const workspaceResult = await callMCPTool('dev-tools', 'dev_get_workspace', {
            projectId,
          }) as { success?: boolean; workspace?: { path: string; exists: boolean }; path?: string; error?: string };
          console.log('Workspace result:', JSON.stringify(workspaceResult, null, 2));

          // Handle both response formats: { success, workspace: { path } } and { path }
          if (workspaceResult.workspace?.path) {
            workspacePath = workspaceResult.workspace.path;
          } else if (workspaceResult.path) {
            workspacePath = workspaceResult.path;
          }

          if (workspacePath) {
            console.log(`Workspace path resolved: ${workspacePath}`);
          } else {
            console.warn('Workspace not found for project:', projectId, 'Result:', workspaceResult);
          }
        } catch (wsError) {
          console.warn('Could not get workspace path:', wsError);
        }

        interface GeneratedFile {
          path: string;
          action: 'create' | 'modify';
          content: string;
          description?: string;
        }

        let generatedFiles: GeneratedFile[] = [];
        let codeSummary = '';

        const generatedCode = await executeStep(
          controller,
          controllerClosed,
          executionId,
          1,
          'Code Generation',
          async () => {
            // Use Claude for code generation with ai_generate_code tool
            const codeResult = await callMCPTool('ai-gateway', 'ai_generate_code', {
              taskTitle,
              taskDescription,
              context: previousFeedbackText ? `This is iteration ${currentIteration}. Address the following feedback:\n${previousFeedbackText}` : undefined,
              previousFeedback: previousFeedbackText || undefined,
              projectId,
              projectName,
              phase: 'DEVELOPMENT',
            }) as {
              success?: boolean;
              generatedFiles?: GeneratedFile[];
              summary?: string;
              rawResponse?: string;
              error?: string;
            };

            if (codeResult.error) {
              throw new Error(codeResult.error);
            }

            // Extract generated files from response
            if (codeResult.generatedFiles && codeResult.generatedFiles.length > 0) {
              generatedFiles = codeResult.generatedFiles;
              codeSummary = codeResult.summary || `Generated ${generatedFiles.length} file(s)`;
            }

            // Return the raw response for review (code content)
            return codeResult.rawResponse || codeSummary || 'Code generation completed.';
          }
        );

        // Write generated files to workspace if available
        let filesWritten = 0;
        console.log(`Writing files: workspacePath=${workspacePath}, generatedFiles=${generatedFiles.length}`);
        if (workspacePath && generatedFiles.length > 0) {
          for (const file of generatedFiles) {
            try {
              console.log(`Writing file: ${file.path} (${file.content?.length || 0} bytes)`);
              // Write file using dev_file_write
              const writeResult = await callMCPTool('dev-tools', 'dev_file_write', {
                projectId,
                path: file.path,
                content: file.content,
                createDirs: true,
              }) as { success?: boolean; error?: string };

              console.log(`Write result for ${file.path}:`, writeResult);
              if (writeResult.success) {
                filesWritten++;

                // Record file change for tracking
                await callMCPTool('project-state', 'state_record_file_change', {
                  executionId,
                  filePath: file.path,
                  action: file.action === 'create' ? 'created' : 'modified',
                  contentAfter: file.content,
                  sizeBytes: file.content.length,
                });

                // Send file change event
                sendEvent(controller, {
                  type: 'file_change',
                  filePath: file.path,
                  fileAction: file.action,
                  output: file.description || `${file.action} ${file.path}`,
                }, controllerClosed);
              }
            } catch (fileError) {
              console.warn(`Failed to write file ${file.path}:`, fileError);
            }
          }
        }

        const codeOutput = filesWritten > 0
          ? `${codeSummary}\n\n✅ Wrote ${filesWritten}/${generatedFiles.length} file(s) to workspace.`
          : generatedCode;

        await completeStep(controller, controllerClosed, executionId, 1, 'Code Generation', codeOutput);

        // ================================================================
        // Step 2: ChatGPT Review (with previous feedback context)
        // ================================================================
        currentStep = 2;
        const { reviewOutput, chatgptApproved } = await executeStep(
          controller,
          controllerClosed,
          executionId,
          2,
          'ChatGPT Review',
          async () => {
            // Build context with previous feedback
            let reviewContext = `Task: ${taskTitle}\n${taskDescription}`;
            if (currentIteration > 1) {
              reviewContext += `\n\nThis is iteration ${currentIteration}. Check if previous feedback has been addressed.`;
            }

            const reviewResult = await callMCPTool('ai-gateway', 'ai_review_artifact', {
              artifact: generatedCode,
              artifactType: 'code',
              context: reviewContext,
              previousFeedback: previousFeedbackText || undefined,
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

        await completeStep(controller, controllerClosed, executionId, 2, 'ChatGPT Review', reviewOutput);

        // ================================================================
        // Step 3: Gemini Challenge (with previous feedback context)
        // ================================================================
        currentStep = 3;
        const { challengeOutput, geminiApproved } = await executeStep(
          controller,
          controllerClosed,
          executionId,
          3,
          'Gemini Challenge',
          async () => {
            // Build context with previous feedback
            let challengeContext = `Task: ${taskTitle}\n${taskDescription}`;
            if (currentIteration > 1) {
              challengeContext += `\n\nThis is iteration ${currentIteration}. Verify if previous security/edge case concerns have been addressed.`;
              if (previousFeedbackText) {
                challengeContext += `\n\nPrevious feedback to verify:\n${previousFeedbackText}`;
              }
            }

            const challengeResult = await callMCPTool('ai-gateway', 'ai_challenge_artifact', {
              artifact: generatedCode,
              artifactType: 'code',
              context: challengeContext,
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

            // Check approval status - prioritize explicit approved field from response
            let approved = false;

            // First check if response has explicit approved field
            if ('approved' in challengeResult && typeof (challengeResult as { approved?: boolean }).approved === 'boolean') {
              approved = (challengeResult as { approved?: boolean }).approved === true;
            } else if (Array.isArray(challengeResult.issues)) {
              // Fallback: check issues array for critical/high severity issues
              const hasCriticalIssues = challengeResult.issues.some(
                (i) => i.severity === 'critical' || i.severity === 'high'
              );
              approved = !hasCriticalIssues;
            }
            // If neither approved field nor issues array, default remains false

            return { challengeOutput: output, geminiApproved: approved };
          }
        );

        await completeStep(controller, controllerClosed, executionId, 3, 'Gemini Challenge', challengeOutput);

        // ================================================================
        // Step 4: Consensus Check
        // ================================================================
        currentStep = 4;
        const { consensusOutput, consensusReached } = await executeStep(
          controller,
          controllerClosed,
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

        await completeStep(controller, controllerClosed, executionId, 4, 'Consensus Check', consensusOutput);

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

        // Build completion message with iteration info
        let completionMessage = consensusOutput;
        if (!consensusReached) {
          const remainingIterations = MAX_REVIEW_ITERATIONS - currentIteration;
          if (remainingIterations > 0) {
            completionMessage += `\n\n⚠️ Consensus not reached (Iteration ${currentIteration}/${MAX_REVIEW_ITERATIONS}). ${remainingIterations} iteration(s) remaining. Run task again to retry with feedback.`;
          } else {
            completionMessage += `\n\n🚨 Maximum iterations reached. Human approval required.`;
          }
        } else {
          completionMessage += `\n\n✅ Consensus reached on iteration ${currentIteration}.`;
        }

        sendEvent(controller, {
          type: 'execution_complete',
          executionId,
          consensus: consensusReached,
          chatgptApproved,
          geminiApproved,
          iteration: currentIteration,
          maxIterations: effectiveMaxIterations,
          requiresHumanApproval: !consensusReached && currentIteration >= MAX_REVIEW_ITERATIONS,
          output: completionMessage,
        }, controllerClosed);

        safeCloseController(controller, controllerClosed);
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
        }, controllerClosed);
        safeCloseController(controller, controllerClosed);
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
