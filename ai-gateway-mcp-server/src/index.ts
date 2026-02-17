// Load .env file silently (quiet mode prevents stdout pollution that breaks MCP stdio)
import dotenv from "dotenv";
dotenv.config({ quiet: true } as dotenv.DotenvConfigOptions);

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { invokeChatGPT, chatGPTReview } from "./services/openai-client.js";
import { invokeGemini, geminiChallenge } from "./services/google-client.js";
import { invokeClaude, claudeGenerateCode } from "./services/anthropic-client.js";
import {
  AIRole,
  ConsensusStatus,
  ConsensusResult,
  DisagreementItem,
  DisagreementSeverity,
  NegotiationRound,
  NegotiationResult
} from "./types.js";
import { ARTIFACT_REVIEW_CONTEXT } from "./constants.js";
import {
  InvokeChatGPTSchema,
  InvokeGeminiSchema,
  InvokeClaudeSchema,
  ClaudeGenerateCodeSchema,
  ReviewArtifactSchema,
  ChallengeArtifactSchema,
  CheckConsensusSchema
} from "./schemas/prompts.js";
import { initLogger, SDLCLogger, TokenUsage } from "./services/logger.js";

// Initialize logger
const logger: SDLCLogger = initLogger('ai-gateway');

// Extended schemas with project context for token tracking
const ExtendedChatGPTSchema = InvokeChatGPTSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

const ExtendedGeminiSchema = InvokeGeminiSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

const ExtendedClaudeSchema = InvokeClaudeSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

const ExtendedGenerateCodeSchema = ClaudeGenerateCodeSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

const ExtendedReviewSchema = ReviewArtifactSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

const ExtendedChallengeSchema = ChallengeArtifactSchema.extend({
  projectId: z.string().optional().describe("Project ID for token tracking"),
  projectName: z.string().optional().describe("Project name for token tracking"),
  phase: z.string().optional().describe("Current SDLC phase for logging")
});

// Create MCP Server
const server = new McpServer({
  name: "ai-gateway-mcp-server",
  version: "1.0.0"
});

// ============================================================================
// TOOL: ai_invoke_chatgpt
// ============================================================================
server.tool(
  "ai_invoke_chatgpt",
  "Send a prompt to ChatGPT with a specific role context. The role determines the system prompt and behavior. Use this for direct ChatGPT interactions in the SDLC workflow.",
  ExtendedChatGPTSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { prompt, role, context, temperature, maxTokens, projectId, projectName, phase } = params;

      const response = await invokeChatGPT(prompt, {
        role: role as AIRole,
        context,
        temperature,
        maxTokens
      });

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'chatgpt',
          phase || 'unknown',
          'generate',
          role as string,
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'gpt-5.2'
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              provider: response.provider,
              role: response.role,
              approved: response.approved,
              response: response.content,
              feedback: response.feedback,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase, role } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'chatgpt',
        phase || 'unknown',
        'generate',
        role as string,
        null,
        Date.now() - startTime,
        false,
        undefined,
        'gpt-5.2',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_invoke_gemini
// ============================================================================
server.tool(
  "ai_invoke_gemini",
  "Send a prompt to Google Gemini with a specific role context. The role determines the system prompt and behavior. Use this for direct Gemini interactions in the SDLC workflow.",
  ExtendedGeminiSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { prompt, role, context, temperature, maxTokens, projectId, projectName, phase } = params;

      const response = await invokeGemini(prompt, {
        role: role as AIRole,
        context,
        temperature,
        maxTokens
      });

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'gemini',
          phase || 'unknown',
          'generate',
          role as string,
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'gemini-3-flash'
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              provider: response.provider,
              role: response.role,
              approved: response.approved,
              response: response.content,
              challenges: response.challenges,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase, role } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'gemini',
        phase || 'unknown',
        'generate',
        role as string,
        null,
        Date.now() - startTime,
        false,
        undefined,
        'gemini-3-flash',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_invoke_claude
// ============================================================================
server.tool(
  "ai_invoke_claude",
  "Send a prompt to Claude (Anthropic) with a specific role context. Claude is the primary code generator in the SDLC workflow. Use this for code generation, architecture analysis, and development tasks.",
  ExtendedClaudeSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { prompt, role, context, temperature, maxTokens, projectId, projectName, phase } = params;

      const response = await invokeClaude(prompt, {
        role: role as AIRole,
        context,
        temperature,
        maxTokens
      });

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'claude',
          phase || 'unknown',
          'generate',
          role as string,
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'claude-sonnet-4'
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              provider: response.provider,
              role: response.role,
              approved: response.approved,
              response: response.content,
              feedback: response.feedback,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase, role } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'claude',
        phase || 'unknown',
        'generate',
        role as string,
        null,
        Date.now() - startTime,
        false,
        undefined,
        'claude-sonnet-4',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_generate_code
// ============================================================================

// Check if Claude API is enabled (default: false to save costs)
const isClaudeApiEnabled = process.env.CLAUDE_API_ENABLED === 'true';

server.tool(
  "ai_generate_code",
  "Generate production-ready code using Claude for a specific task. Returns structured JSON with files to create/modify. This is the primary code generation tool in the SDLC workflow. Note: When CLAUDE_API_ENABLED=false, returns a placeholder for manual development via Claude CLI.",
  ExtendedGenerateCodeSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { taskTitle, taskDescription, context, previousFeedback, projectId, projectName, phase } = params;

      // If Claude API is disabled, return placeholder for manual development
      if (!isClaudeApiEnabled) {
        console.error('[ai_generate_code] Claude API disabled - returning manual development placeholder');

        const manualDevMessage = `## Manual Development Required

**Task:** ${taskTitle}

**Description:**
${taskDescription}

${context ? `**Context:**\n${context}\n` : ''}
${previousFeedback ? `**Previous Feedback to Address:**\n${previousFeedback}\n` : ''}

---

⚠️ **Claude API is disabled** to reduce costs (~$0.50/generation).

Please develop this task manually using Claude CLI:
1. Open Claude CLI in the project directory
2. Share this task description with Claude
3. Implement the code directly in the repository
4. Mark the task as complete in the UI when done

The ChatGPT review and Gemini challenge will still run on your code once submitted.`;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                provider: 'manual',
                role: 'developer',
                generatedFiles: [],
                summary: 'Manual development required - Claude API disabled',
                rawResponse: manualDevMessage,
                manualDevelopment: true,
                timestamp: new Date().toISOString()
              }, null, 2)
            }
          ]
        };
      }

      const response = await claudeGenerateCode(taskTitle, taskDescription, context, previousFeedback);

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'claude',
          phase || 'development',
          'generate',
          'developer',
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'claude-sonnet-4'
        );
      }

      // Try to parse the generated files from the response
      let generatedFiles: any[] = [];
      let summary = "";
      let testCommands: string[] = [];

      // Helper to extract individual file blocks from potentially malformed JSON
      function extractFilesFromPartialJson(jsonStr: string): any[] {
        const files: any[] = [];

        // Find all "path" occurrences to identify file boundaries
        const pathMatches = [...jsonStr.matchAll(/"path"\s*:\s*"([^"]+)"/g)];
        console.error(`[ai_generate_code] Found ${pathMatches.length} path matches`);

        for (let i = 0; i < pathMatches.length; i++) {
          const pathMatch = pathMatches[i];
          const path = pathMatch[1];
          const startIdx = pathMatch.index!;

          // Find the boundary for this file entry (next path or end)
          const endIdx = i < pathMatches.length - 1 ? pathMatches[i + 1].index! : jsonStr.length;
          const fileSection = jsonStr.substring(startIdx, endIdx);

          // Extract action
          const actionMatch = fileSection.match(/"action"\s*:\s*"(create|modify)"/);
          const action = actionMatch ? actionMatch[1] : 'create';

          // Extract content - find the content field and extract the string value
          // Handle both escaped and multiline content
          let content = '';
          const contentStart = fileSection.indexOf('"content"');
          if (contentStart !== -1) {
            // Find the colon and opening quote
            const colonIdx = fileSection.indexOf(':', contentStart + 9);
            if (colonIdx !== -1) {
              // Find the opening quote after colon
              const openQuoteIdx = fileSection.indexOf('"', colonIdx + 1);
              if (openQuoteIdx !== -1) {
                // Find the closing quote - scan for unescaped quote
                let closeQuoteIdx = openQuoteIdx + 1;
                let foundClose = false;
                while (closeQuoteIdx < fileSection.length) {
                  if (fileSection[closeQuoteIdx] === '"') {
                    // Check if escaped
                    let backslashCount = 0;
                    let checkIdx = closeQuoteIdx - 1;
                    while (checkIdx >= openQuoteIdx + 1 && fileSection[checkIdx] === '\\') {
                      backslashCount++;
                      checkIdx--;
                    }
                    // Quote is escaped only if odd number of backslashes precede it
                    if (backslashCount % 2 === 0) {
                      foundClose = true;
                      break;
                    }
                  }
                  closeQuoteIdx++;
                }

                if (foundClose) {
                  const rawContent = fileSection.substring(openQuoteIdx + 1, closeQuoteIdx);
                  // Unescape the content
                  content = rawContent
                    .replace(/\\n/g, '\n')
                    .replace(/\\t/g, '\t')
                    .replace(/\\r/g, '\r')
                    .replace(/\\"/g, '"')
                    .replace(/\\\\/g, '\\');
                } else {
                  // Content was truncated - extract what we have
                  const rawContent = fileSection.substring(openQuoteIdx + 1);
                  content = rawContent
                    .replace(/\\n/g, '\n')
                    .replace(/\\t/g, '\t')
                    .replace(/\\r/g, '\r')
                    .replace(/\\"/g, '"')
                    .replace(/\\\\/g, '\\');
                  console.error(`[ai_generate_code] Content truncated for ${path}, extracted ${content.length} chars`);
                }
              }
            }
          }

          if (path && content.length > 0) {
            files.push({ path, action, content });
            console.error(`[ai_generate_code] Extracted file: ${path} (${content.length} chars)`);
          }
        }

        return files;
      }

      try {
        // Extract JSON from response content - look for the JSON code block
        const jsonMatch = response.content.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          const jsonStr = jsonMatch[1];
          console.error(`[ai_generate_code] Found JSON block, length: ${jsonStr.length}`);
          try {
            // First try direct parse
            const parsed = JSON.parse(jsonStr);
            generatedFiles = parsed.files || [];
            summary = parsed.summary || "";
            testCommands = parsed.testCommands || [];
            console.error(`[ai_generate_code] Parsed ${generatedFiles.length} files from JSON`);
          } catch (jsonError) {
            console.error(`[ai_generate_code] JSON parse failed: ${jsonError}`);

            // Try to extract files from partial/malformed JSON
            console.error(`[ai_generate_code] Attempting partial file extraction...`);
            const extractedFiles = extractFilesFromPartialJson(jsonStr);
            if (extractedFiles.length > 0) {
              generatedFiles = extractedFiles;
              console.error(`[ai_generate_code] Extracted ${generatedFiles.length} files from partial JSON`);
            } else {
              console.error(`[ai_generate_code] No files could be extracted`);
            }

            // Try to extract summary
            const summaryMatch = jsonStr.match(/"summary"\s*:\s*"([^"]+)"/);
            if (summaryMatch) {
              summary = summaryMatch[1];
            }
          }
        } else {
          console.error(`[ai_generate_code] No JSON block found in response (length: ${response.content.length})`);

          // Try to extract files from the raw response
          const extractedFiles = extractFilesFromPartialJson(response.content);
          if (extractedFiles.length > 0) {
            generatedFiles = extractedFiles;
            console.error(`[ai_generate_code] Extracted ${generatedFiles.length} files from raw response`);
          }
        }
      } catch (parseError) {
        console.error(`[ai_generate_code] Parse error: ${parseError}`);
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              provider: response.provider,
              role: response.role,
              generatedFiles,
              summary,
              testCommands,
              rawResponse: response.content,
              feedback: response.feedback,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'claude',
        phase || 'development',
        'generate',
        'developer',
        null,
        Date.now() - startTime,
        false,
        undefined,
        'claude-sonnet-4',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_review_artifact
// ============================================================================
server.tool(
  "ai_review_artifact",
  "Submit an artifact (requirements, architecture, code, etc.) to ChatGPT for review. Returns structured feedback with approval status, issues found, and suggestions for improvement.",
  ExtendedReviewSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { artifact, artifactType, context, previousFeedback, projectId, projectName, phase } = params;

      // Build context with artifact-specific guidance
      const reviewContext = [
        ARTIFACT_REVIEW_CONTEXT[artifactType],
        context,
        previousFeedback ? `\nPrevious feedback to consider:\n${previousFeedback}` : ""
      ].filter(Boolean).join("\n\n");

      const response = await chatGPTReview(artifact, artifactType, reviewContext);

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'chatgpt',
          phase || artifactType,
          'review',
          'reviewer',
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'gpt-5.2'
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              artifactType,
              approved: response.approved,
              review: response.content,
              feedback: response.feedback,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase, artifactType } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'chatgpt',
        phase || artifactType,
        'review',
        'reviewer',
        null,
        Date.now() - startTime,
        false,
        undefined,
        'gpt-5.2',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_challenge_artifact
// ============================================================================
server.tool(
  "ai_challenge_artifact",
  "Submit an artifact to Gemini for challenging. Returns edge cases, contradictions, security concerns, and other potential issues that need to be addressed.",
  ExtendedChallengeSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const { artifact, artifactType, context, focusAreas, projectId, projectName, phase } = params;

      // Build context with artifact-specific guidance
      const challengeContext = [
        ARTIFACT_REVIEW_CONTEXT[artifactType],
        context
      ].filter(Boolean).join("\n\n");

      const response = await geminiChallenge(artifact, artifactType, challengeContext, focusAreas);

      // Always log token usage (use 'unknown' for missing project context)
      if (response.tokensUsed) {
        const tokens: TokenUsage = {
          promptTokens: response.tokensUsed.prompt,
          completionTokens: response.tokensUsed.completion,
          totalTokens: response.tokensUsed.total
        };
        logger.logAIInvocation(
          projectId || 'unknown',
          projectName || 'unknown',
          'gemini',
          phase || artifactType,
          'challenge',
          'challenger',
          tokens,
          Date.now() - startTime,
          true,
          response.approved,
          'gemini-3-flash'
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              artifactType,
              approved: response.approved,
              challenge: response.content,
              challenges: response.challenges,
              tokensUsed: response.tokensUsed,
              timestamp: response.timestamp
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Always log errors
      const { projectId, projectName, phase, artifactType } = params;
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'gemini',
        phase || artifactType,
        'challenge',
        'challenger',
        null,
        Date.now() - startTime,
        false,
        undefined,
        'gemini-3-flash',
        errorMessage
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_check_consensus
// ============================================================================

// Helper: Extract disagreements from AI responses
function extractDisagreements(
  chatgptReview: string,
  geminiChallenge: string,
  chatgptApproved: boolean,
  geminiApproved: boolean
): DisagreementItem[] {
  const disagreements: DisagreementItem[] = [];

  try {
    const chatgptData = JSON.parse(chatgptReview);
    const geminiData = JSON.parse(geminiChallenge);

    // Extract feedback items from ChatGPT
    const chatgptFeedback = chatgptData.feedback || chatgptData.issues || [];
    const geminiChallenges = geminiData.challenges || geminiData.issues || [];

    // Map ChatGPT feedback to disagreements
    if (Array.isArray(chatgptFeedback)) {
      chatgptFeedback.forEach((item: any, idx: number) => {
        const severity = mapSeverity(item.severity || item.priority || "medium");
        disagreements.push({
          id: `chatgpt-${idx}`,
          topic: item.description || item.issue || item.message || String(item),
          severity,
          chatgptPosition: item.suggestion || item.recommendation || "Needs attention",
          geminiPosition: "Not addressed",
          resolved: false
        });
      });
    }

    // Map Gemini challenges to disagreements
    if (Array.isArray(geminiChallenges)) {
      geminiChallenges.forEach((item: any, idx: number) => {
        const severity = mapSeverity(item.impact || item.severity || "medium");
        // Check if already exists from ChatGPT
        const existing = disagreements.find(d =>
          d.topic.toLowerCase().includes(item.description?.toLowerCase()?.substring(0, 20) || "")
        );
        if (!existing) {
          disagreements.push({
            id: `gemini-${idx}`,
            topic: item.description || item.challenge || item.message || String(item),
            severity,
            chatgptPosition: "Not addressed",
            geminiPosition: item.resolution || item.suggestion || "Needs resolution",
            resolved: false
          });
        }
      });
    }
  } catch {
    // If parsing fails, create a generic disagreement
    if (!chatgptApproved || !geminiApproved) {
      disagreements.push({
        id: "generic-1",
        topic: "AI agents have differing opinions on artifact quality",
        severity: "high",
        chatgptPosition: chatgptApproved ? "Approved" : "Not approved",
        geminiPosition: geminiApproved ? "Approved" : "Not approved",
        resolved: false
      });
    }
  }

  return disagreements;
}

// Helper: Map various severity formats to standard
function mapSeverity(input: string): DisagreementSeverity {
  const normalized = input.toLowerCase();
  if (normalized.includes("critical") || normalized.includes("blocker")) return "critical";
  if (normalized.includes("high") || normalized.includes("major")) return "high";
  if (normalized.includes("low") || normalized.includes("minor") || normalized.includes("trivial")) return "low";
  return "medium";
}

// Helper: Auto-resolve low severity issues
function autoResolveLowSeverity(disagreements: DisagreementItem[]): DisagreementItem[] {
  return disagreements.map(d => {
    if (d.severity === "low" && !d.resolved) {
      return {
        ...d,
        resolved: true,
        resolvedBy: "auto" as const,
        suggestedResolution: "Auto-resolved: Low severity issue will be addressed in implementation"
      };
    }
    return d;
  });
}

server.tool(
  "ai_check_consensus",
  "Check if both ChatGPT (reviewer) and Gemini (challenger) have approved an artifact. Returns consensus status, combined feedback, and extracted disagreements for negotiation. Use this to determine if an artifact is ready for human approval or needs agent negotiation.",
  CheckConsensusSchema.shape,
  async (params) => {
    try {
      const { artifact, artifactType, chatgptReview, geminiChallenge } = params;

      // Parse ChatGPT review
      let chatgptApproved = false;
      let chatgptNotes = "";
      let chatgptFeedbackItems: any[] = [];
      try {
        const chatgptData = JSON.parse(chatgptReview);
        chatgptApproved = chatgptData.approved === true;
        chatgptNotes = chatgptData.summary || chatgptData.notes || "";
        chatgptFeedbackItems = chatgptData.feedback || chatgptData.issues || [];
      } catch {
        chatgptApproved = chatgptReview.toLowerCase().includes('"approved": true') ||
                         chatgptReview.toLowerCase().includes('approved: true');
        chatgptNotes = "Unable to parse structured response";
      }

      // Parse Gemini challenge
      let geminiApproved = false;
      let geminiNotes = "";
      let geminiChallengeItems: any[] = [];
      try {
        const geminiData = JSON.parse(geminiChallenge);
        geminiApproved = geminiData.approved === true;
        geminiNotes = geminiData.summary || geminiData.notes || "";
        geminiChallengeItems = geminiData.challenges || geminiData.issues || [];
      } catch {
        geminiApproved = geminiChallenge.toLowerCase().includes('"approved": true') ||
                        geminiChallenge.toLowerCase().includes('approved: true');
        geminiNotes = "Unable to parse structured response";
      }

      // Extract disagreements for potential negotiation
      let disagreements = extractDisagreements(
        chatgptReview,
        geminiChallenge,
        chatgptApproved,
        geminiApproved
      );

      // Auto-resolve low severity issues
      disagreements = autoResolveLowSeverity(disagreements);

      // Count unresolved by severity
      const unresolvedCritical = disagreements.filter(d => !d.resolved && d.severity === "critical");
      const unresolvedHigh = disagreements.filter(d => !d.resolved && d.severity === "high");
      const unresolvedMedium = disagreements.filter(d => !d.resolved && d.severity === "medium");
      const totalUnresolved = disagreements.filter(d => !d.resolved);

      // Determine consensus status
      let status: ConsensusStatus;
      let requiresHumanIntervention = false;

      if (chatgptApproved && geminiApproved) {
        status = ConsensusStatus.APPROVED;
      } else if (!chatgptApproved && !geminiApproved) {
        status = ConsensusStatus.REJECTED;
      } else {
        // Partial approval - check if negotiation can resolve
        status = ConsensusStatus.NEEDS_REVISION;
      }

      // Combined feedback
      const combinedFeedback: string[] = [];
      if (!chatgptApproved) {
        combinedFeedback.push(`ChatGPT: ${chatgptNotes || "Review not approved"}`);
      }
      if (!geminiApproved) {
        combinedFeedback.push(`Gemini: ${geminiNotes || "Challenge not passed"}`);
      }

      const result: ConsensusResult = {
        status,
        chatgpt: {
          approved: chatgptApproved,
          notes: chatgptNotes
        },
        gemini: {
          approved: geminiApproved,
          notes: geminiNotes
        },
        combinedFeedback,
        readyForHumanApproval: status === ConsensusStatus.APPROVED,
        negotiationRound: 0,
        unresolvedCriticalIssues: unresolvedCritical,
        requiresHumanIntervention
      };

      // Determine next action recommendation
      let nextAction = "";
      let shouldNegotiate = false;

      if (status === ConsensusStatus.APPROVED) {
        nextAction = "ready_for_human_approval";
      } else if (totalUnresolved.length > 0) {
        shouldNegotiate = true;
        nextAction = "start_negotiation";
      } else {
        nextAction = "iterate_with_feedback";
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              artifactType,
              consensus: result,
              disagreements: {
                total: disagreements.length,
                resolved: disagreements.filter(d => d.resolved).length,
                unresolved: totalUnresolved.length,
                bySeverity: {
                  critical: unresolvedCritical.length,
                  high: unresolvedHigh.length,
                  medium: unresolvedMedium.length
                },
                items: disagreements
              },
              nextAction,
              shouldNegotiate,
              message: result.readyForHumanApproval
                ? "✅ Consensus reached! Artifact is ready for human approval."
                : shouldNegotiate
                  ? `🔄 Consensus not reached. ${totalUnresolved.length} unresolved issue(s). Use ai_negotiate to attempt resolution.`
                  : `⚠️ Consensus not reached. Status: ${status}. See combined feedback for details.`
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_negotiate
// ============================================================================

const NegotiateSchema = z.object({
  artifact: z.string().describe("The artifact being discussed"),
  artifactType: z.enum([
    "requirements", "architecture", "epic_breakdown",
    "task_list", "code", "test_plan", "documentation"
  ]).describe("Type of artifact"),
  disagreements: z.array(z.object({
    id: z.string(),
    topic: z.string(),
    severity: z.enum(["low", "medium", "high", "critical"]),
    chatgptPosition: z.string(),
    geminiPosition: z.string(),
    resolved: z.boolean().default(false)
  })).describe("List of disagreements to resolve"),
  currentIteration: z.number().describe("Current iteration number"),
  maxIterations: z.number().describe("Maximum iterations allowed for this phase"),
  maxNegotiationRounds: z.number().default(3).describe("Maximum negotiation rounds before escalation"),
  projectId: z.string().optional(),
  projectName: z.string().optional(),
  phase: z.string().optional()
});

server.tool(
  "ai_negotiate",
  "Facilitate negotiation between ChatGPT and Gemini to resolve disagreements on an artifact. Agents will attempt to find common ground. Only escalates to human when max iterations reached AND critical issues remain unresolved.",
  NegotiateSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const {
        artifact,
        artifactType,
        disagreements,
        currentIteration,
        maxIterations,
        maxNegotiationRounds,
        projectId,
        projectName,
        phase
      } = params;

      const rounds: NegotiationRound[] = [];
      let currentDisagreements = [...disagreements] as DisagreementItem[];
      let roundNumber = 0;

      // Auto-resolve low severity items first
      currentDisagreements = autoResolveLowSeverity(currentDisagreements);

      // Negotiation loop
      while (roundNumber < maxNegotiationRounds) {
        roundNumber++;

        const unresolvedItems = currentDisagreements.filter(d => !d.resolved);
        if (unresolvedItems.length === 0) {
          break; // All resolved
        }

        // Prepare negotiation prompt for ChatGPT
        const chatgptNegotiationPrompt = `
You are in a negotiation round to reach consensus on a ${artifactType} artifact.

The following issues need resolution. For each one, consider Gemini's position and either:
1. CONCEDE if their point is valid
2. PROPOSE a COMPROMISE that addresses both concerns
3. MAINTAIN your position with stronger justification (only for critical issues)

IMPORTANT: Be collaborative. The goal is consensus, not winning. Minor and medium issues should be resolved through compromise.

Issues to negotiate:
${unresolvedItems.map(d => `
- Topic: ${d.topic}
  Severity: ${d.severity}
  Your position: ${d.chatgptPosition}
  Gemini's position: ${d.geminiPosition}
`).join('\n')}

Respond in JSON format:
{
  "decisions": [
    {
      "id": "issue-id",
      "action": "concede" | "compromise" | "maintain",
      "reasoning": "why this decision",
      "proposedResolution": "if compromise, what's the middle ground"
    }
  ],
  "overallStance": "collaborative" | "firm"
}
`;

        // Prepare negotiation prompt for Gemini
        const geminiNegotiationPrompt = `
You are in a negotiation round to reach consensus on a ${artifactType} artifact.

The following issues need resolution. For each one, consider ChatGPT's position and either:
1. CONCEDE if their point is valid
2. PROPOSE a COMPROMISE that addresses both concerns
3. MAINTAIN your position with stronger justification (only for truly critical security/edge cases)

IMPORTANT: Be collaborative. The goal is consensus, not winning. Focus on finding common ground.

Issues to negotiate:
${unresolvedItems.map(d => `
- Topic: ${d.topic}
  Severity: ${d.severity}
  ChatGPT's position: ${d.chatgptPosition}
  Your position: ${d.geminiPosition}
`).join('\n')}

Respond in JSON format:
{
  "decisions": [
    {
      "id": "issue-id",
      "action": "concede" | "compromise" | "maintain",
      "reasoning": "why this decision",
      "proposedResolution": "if compromise, what's the middle ground"
    }
  ],
  "overallStance": "collaborative" | "firm"
}
`;

        // Call both AIs
        const [chatgptResponse, geminiResponse] = await Promise.all([
          invokeChatGPT(chatgptNegotiationPrompt, { role: AIRole.REVIEWER }),
          invokeGemini(geminiNegotiationPrompt, { role: AIRole.CHALLENGER })
        ]);

        // Parse responses and resolve disagreements
        let chatgptDecisions: any[] = [];
        let geminiDecisions: any[] = [];

        try {
          const chatgptData = JSON.parse(chatgptResponse.content);
          chatgptDecisions = chatgptData.decisions || [];
        } catch {
          // Try to extract from text
        }

        try {
          const geminiData = JSON.parse(geminiResponse.content);
          geminiDecisions = geminiData.decisions || [];
        } catch {
          // Try to extract from text
        }

        // Resolve based on decisions
        let resolvedThisRound = 0;
        currentDisagreements = currentDisagreements.map(d => {
          if (d.resolved) return d;

          const chatgptDecision = chatgptDecisions.find((dec: any) => dec.id === d.id);
          const geminiDecision = geminiDecisions.find((dec: any) => dec.id === d.id);

          // Resolution logic
          if (chatgptDecision?.action === "concede" || geminiDecision?.action === "concede") {
            resolvedThisRound++;
            return {
              ...d,
              resolved: true,
              resolvedBy: chatgptDecision?.action === "concede" ? "chatgpt_conceded" as const : "gemini_conceded" as const,
              suggestedResolution: chatgptDecision?.action === "concede"
                ? d.geminiPosition
                : d.chatgptPosition
            };
          }

          if (chatgptDecision?.action === "compromise" && geminiDecision?.action === "compromise") {
            resolvedThisRound++;
            return {
              ...d,
              resolved: true,
              resolvedBy: "compromise" as const,
              suggestedResolution: chatgptDecision.proposedResolution || geminiDecision.proposedResolution
            };
          }

          // For medium severity with any compromise offer, accept it
          if (d.severity === "medium" && (chatgptDecision?.action === "compromise" || geminiDecision?.action === "compromise")) {
            resolvedThisRound++;
            return {
              ...d,
              resolved: true,
              resolvedBy: "compromise" as const,
              suggestedResolution: chatgptDecision?.proposedResolution || geminiDecision?.proposedResolution || "Compromise accepted"
            };
          }

          return d;
        });

        const unresolvedAfterRound = currentDisagreements.filter(d => !d.resolved);
        const criticalUnresolved = unresolvedAfterRound.filter(d => d.severity === "critical");

        rounds.push({
          roundNumber,
          disagreements: [...currentDisagreements],
          resolvedCount: resolvedThisRound,
          unresolvedCount: unresolvedAfterRound.length,
          criticalUnresolvedCount: criticalUnresolved.length,
          chatgptResponse: chatgptResponse.content,
          geminiResponse: geminiResponse.content
        });

        // If all resolved, break
        if (unresolvedAfterRound.length === 0) {
          break;
        }

        // If only non-critical issues remain after 2 rounds, auto-resolve with compromise
        if (roundNumber >= 2 && criticalUnresolved.length === 0) {
          currentDisagreements = currentDisagreements.map(d => {
            if (!d.resolved) {
              return {
                ...d,
                resolved: true,
                resolvedBy: "compromise" as const,
                suggestedResolution: "Auto-compromised after negotiation: Will implement with both perspectives considered"
              };
            }
            return d;
          });
          break;
        }
      }

      // Final assessment
      const finalUnresolved = currentDisagreements.filter(d => !d.resolved);
      const criticalUnresolved = finalUnresolved.filter(d => d.severity === "critical");

      // Only require human decision if:
      // 1. Max iterations reached AND
      // 2. Critical issues still unresolved
      const atMaxIteration = currentIteration >= maxIterations;
      const requiresHumanDecision = atMaxIteration && criticalUnresolved.length > 0;

      const consensusReached = finalUnresolved.length === 0;

      const result: NegotiationResult = {
        success: true,
        totalRounds: rounds.length,
        maxRoundsReached: rounds.length >= maxNegotiationRounds,
        rounds,
        finalDisagreements: currentDisagreements,
        consensusReached,
        requiresHumanDecision,
        humanDecisionItems: requiresHumanDecision ? criticalUnresolved : [],
        summary: consensusReached
          ? `✅ Consensus reached after ${rounds.length} negotiation round(s). All ${disagreements.length} issue(s) resolved.`
          : requiresHumanDecision
            ? `⚠️ Max iterations reached with ${criticalUnresolved.length} critical issue(s) unresolved. Human decision required.`
            : `🔄 Negotiation ongoing. ${finalUnresolved.length} issue(s) remaining. Continue with iteration.`
      };

      // Always log negotiation results
      logger.logAIInvocation(
        projectId || 'unknown',
        projectName || 'unknown',
        'multi',
        phase || 'negotiation',
        'negotiate',
        'negotiator',
        null,
        Date.now() - startTime,
        consensusReached || !requiresHumanDecision,
        consensusReached,
        'gpt-4o+gemini'
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              negotiation: result,
              nextAction: consensusReached
                ? "proceed_to_human_approval"
                : requiresHumanDecision
                  ? "request_human_decision"
                  : "continue_iteration",
              message: result.summary
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============================================================================
// MULTI-LEVEL CONSENSUS TOOLS
// ============================================================================

import { consensusEngine } from "./services/consensus-engine.js";
import {
  RunDecisionConsensusSchema,
  RunChangeConsensusSchema,
  RunArtifactConsensusSchema,
  RunIntegrationConsensusSchema,
  GetConsensusSessionSchema,
  ListConsensusSessionsSchema
} from "./schemas/consensus.js";
import { ConsensusLevel } from "./types/consensus.js";

// ============================================================================
// TOOL: ai_decision_consensus (Level 1)
// ============================================================================
server.tool(
  "ai_decision_consensus",
  `Run multi-agent consensus on an architectural or design decision.

Level 1 Consensus: Used for technology choices, architecture patterns, and strategic decisions.
All 3 AI agents (Claude, ChatGPT, Gemini) evaluate options and negotiate to reach consensus.
Generates an Architecture Decision Record (ADR) when decision is made.

Example use cases:
- "JWT vs Session authentication"
- "Microservices vs Monolith"
- "PostgreSQL vs MongoDB"
- "REST vs GraphQL API"`,
  RunDecisionConsensusSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const result = await consensusEngine.runDecisionConsensus(
        {
          id: `decision-${Date.now()}`,
          ...params.proposal,
          category: params.proposal.category as any, // Bridge Zod string literal to TypeScript enum
          createdBy: 'claude',
          createdAt: new Date().toISOString(),
          status: 'reviewing'
        } as any,
        params.projectContext
      );

      // Log the consensus operation
      logger.logAIInvocation(
        params.proposal.projectId,
        params.projectName || 'unknown',
        'multi',
        params.phase || 'decision',
        'consensus',
        'orchestrator',
        null,
        Date.now() - startTime,
        result.outcome === 'approved',
        result.outcome === 'approved',
        'claude+chatgpt+gemini'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            level: "DECISION",
            outcome: result.outcome,
            selectedOption: result.selectedOption,
            rationale: result.rationale,
            votes: {
              claude: { approved: result.votes.claude.approved, confidence: result.votes.claude.confidence },
              chatgpt: { approved: result.votes.chatgpt.approved, confidence: result.votes.chatgpt.confidence },
              gemini: { approved: result.votes.gemini.approved, confidence: result.votes.gemini.confidence }
            },
            disagreements: result.disagreements.length,
            resolvedThrough: result.resolvedThrough,
            adr: result.adr,
            message: result.outcome === 'approved'
              ? `✅ Decision consensus reached: ${result.adr?.decision || result.rationale}`
              : result.outcome === 'escalated'
                ? `⚠️ Decision requires human input. ${result.disagreements.length} unresolved disagreement(s).`
                : `🔄 Decision needs revision. See disagreements for details.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_change_consensus (Level 2)
// ============================================================================
server.tool(
  "ai_change_consensus",
  `Run multi-agent consensus on code changes at the file/changeset level.

Level 2 Consensus: Granular code review for each file in a changeset.
Both ChatGPT and Gemini review each file independently, identifying:
- Bugs and logic errors
- Security vulnerabilities
- Performance issues
- Code style and naming
- Test coverage needs

Returns per-file approval status and consolidated concerns.`,
  RunChangeConsensusSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const result = await consensusEngine.runChangeConsensus(
        {
          id: `changeset-${Date.now()}`,
          ...params.changeSet,
          files: params.changeSet.files.map(f => ({
            ...f,
            changeType: f.changeType as any, // Bridge Zod string literal to TypeScript enum
            reviews: [],
            consensusStatus: 'needs_revision' as any
          })),
          impactedModules: params.changeSet.impactedModules || [],
          impactedTests: params.changeSet.impactedTests || [],
          riskLevel: (params.changeSet.riskLevel || 'medium') as any,
          status: 'reviewing',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        } as any,
        params.projectContext
      );

      logger.logAIInvocation(
        params.changeSet.projectId,
        params.projectName || 'unknown',
        'multi',
        params.phase || 'development',
        'review',
        'code_reviewer',
        null,
        Date.now() - startTime,
        result.outcome === 'approved',
        result.outcome === 'approved',
        'chatgpt+gemini'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            level: "CHANGE",
            outcome: result.outcome,
            filesReviewed: result.fileResults.length,
            filesApproved: result.fileResults.filter(f => f.outcome === 'approved').length,
            aggregateScores: result.aggregateScores,
            blockingIssues: result.blockingIssues.length,
            mustFix: result.mustFix.length,
            shouldFix: result.shouldFix.length,
            autoFixable: result.autoFixable.length,
            fileResults: result.fileResults.map(f => ({
              path: f.path,
              outcome: f.outcome,
              blockers: f.blockers.length,
              suggestions: f.suggestions.length
            })),
            details: {
              blockingIssues: result.blockingIssues,
              mustFix: result.mustFix,
              autoFixable: result.autoFixable
            },
            message: result.outcome === 'approved'
              ? `✅ All ${result.fileResults.length} file(s) approved. Code quality: ${result.aggregateScores.codeQuality}/100`
              : result.outcome === 'rejected'
                ? `❌ ${result.blockingIssues.length} critical issue(s) found. Must fix before proceeding.`
                : `🔄 ${result.mustFix.length} issue(s) need fixing. ${result.autoFixable.length} can be auto-fixed.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_artifact_consensus (Level 3 - Enhanced)
// ============================================================================
server.tool(
  "ai_artifact_consensus",
  `Run enhanced multi-agent consensus on an artifact (document, design, etc.).

Level 3 Consensus: Full artifact review with consolidated feedback.
All 3 agents review for completeness, consistency, clarity, and feasibility.
Consolidates feedback into actionable items with priority levels.

Supports linking to related decisions (Level 1) and changes (Level 2).`,
  RunArtifactConsensusSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const result = await consensusEngine.runArtifactConsensus(params.request);

      logger.logAIInvocation(
        params.request.projectId,
        params.projectName || 'unknown',
        'multi',
        params.phase || params.request.artifactType,
        'consensus',
        'reviewer',
        null,
        Date.now() - startTime,
        result.outcome === 'approved',
        result.outcome === 'approved',
        'claude+chatgpt+gemini'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            level: "ARTIFACT",
            outcome: result.outcome,
            artifactType: params.request.artifactType,
            overallScore: result.consolidatedFeedback.overallScore,
            reviews: {
              claude: { approved: result.reviews.claude.approved, completeness: result.reviews.claude.completeness },
              chatgpt: { approved: result.reviews.chatgpt.approved, completeness: result.reviews.chatgpt.completeness },
              gemini: { approved: result.reviews.gemini.approved, completeness: result.reviews.gemini.completeness }
            },
            issues: {
              critical: result.consolidatedFeedback.criticalIssues.length,
              major: result.consolidatedFeedback.majorIssues.length,
              minor: result.consolidatedFeedback.minorIssues.length
            },
            actionItems: {
              required: result.consolidatedFeedback.requiredChanges,
              recommended: result.consolidatedFeedback.recommendedChanges,
              optional: result.consolidatedFeedback.optionalEnhancements
            },
            readyForIntegrationReview: result.readyForIntegrationReview,
            message: result.outcome === 'approved'
              ? `✅ Artifact approved with score ${result.consolidatedFeedback.overallScore}/100. Ready for integration review.`
              : result.outcome === 'rejected'
                ? `❌ ${result.consolidatedFeedback.criticalIssues.length} critical issue(s) must be resolved.`
                : `🔄 ${result.consolidatedFeedback.requiredChanges.length} required change(s). See action items.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_integration_consensus (Level 4)
// ============================================================================
server.tool(
  "ai_integration_consensus",
  `Run multi-agent consensus on integration between components.

Level 4 Consensus: Cross-component validation for:
- API contract alignment (Frontend + Backend)
- Data flow correctness (Database + Service layer)
- Security boundary enforcement
- Event flow validation
- Dependency compatibility

Ensures components work together correctly before deployment.`,
  RunIntegrationConsensusSchema.shape,
  async (params) => {
    const startTime = Date.now();
    try {
      const result = await consensusEngine.runIntegrationConsensus({
        ...params.request,
        scope: params.request.scope as any, // Bridge Zod string literal to TypeScript enum
        components: params.request.components.map(c => ({
          ...c,
          type: c.type as any,
          entryPoints: c.entryPoints || []
        })),
        contracts: params.request.contracts.map(c => ({
          ...c,
          type: c.type as any,
          validated: false
        })),
        relatedArtifacts: params.request.relatedArtifacts || []
      } as any);

      logger.logAIInvocation(
        params.request.projectId,
        params.projectName || 'unknown',
        'multi',
        params.phase || 'integration',
        'analyze',
        'architect',
        null,
        Date.now() - startTime,
        result.outcome === 'approved',
        result.outcome === 'approved',
        'chatgpt+gemini'
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            level: "INTEGRATION",
            outcome: result.outcome,
            scope: result.scope,
            components: {
              total: result.componentResults.length,
              compatible: result.componentResults.filter(c => c.compatible).length
            },
            contracts: {
              total: result.contractResults.length,
              valid: result.contractResults.filter(c => c.valid).length
            },
            crossCuttingIssues: result.crossCuttingIssues.length,
            recommendations: result.recommendations.map(r => ({
              priority: r.priority,
              category: r.category,
              action: r.suggestedAction
            })),
            details: {
              componentResults: result.componentResults,
              contractResults: result.contractResults,
              crossCuttingIssues: result.crossCuttingIssues
            },
            message: result.outcome === 'approved'
              ? `✅ Integration validated. All ${result.componentResults.length} components compatible.`
              : result.outcome === 'rejected'
                ? `❌ Integration blocked. ${result.crossCuttingIssues.filter(i => i.severity === 'critical').length} critical issue(s).`
                : `🔄 ${result.recommendations.filter(r => r.priority === 'high').length} high-priority issue(s) to address.`
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_get_consensus_session
// ============================================================================
server.tool(
  "ai_get_consensus_session",
  "Get details of a consensus session including all events and results",
  GetConsensusSessionSchema.shape,
  async (params) => {
    try {
      const session = consensusEngine.getSession(params.sessionId);

      if (!session) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: false,
              error: `Session not found: ${params.sessionId}`
            }, null, 2)
          }],
          isError: true
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            session: {
              id: session.id,
              projectId: session.projectId,
              level: session.level,
              status: session.status,
              outcome: session.outcome,
              currentRound: session.currentRound,
              maxRounds: session.maxRounds,
              startedAt: session.startedAt,
              completedAt: session.completedAt,
              participants: session.participants,
              events: session.events,
              result: session.result
            }
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_list_consensus_sessions
// ============================================================================
server.tool(
  "ai_list_consensus_sessions",
  "List consensus sessions with optional filters",
  ListConsensusSessionsSchema.shape,
  async (params) => {
    try {
      let sessions = consensusEngine.getAllSessions(params.projectId);

      // Apply filters
      if (params.level) {
        sessions = sessions.filter(s => s.level === params.level);
      }
      if (params.status) {
        sessions = sessions.filter(s => s.status === params.status);
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            count: sessions.length,
            sessions: sessions.map(s => ({
              id: s.id,
              projectId: s.projectId,
              level: s.level,
              status: s.status,
              outcome: s.outcome,
              startedAt: s.startedAt,
              completedAt: s.completedAt
            }))
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// SEMANTIC SEARCH TOOLS (Vector Store Enhancement)
// ============================================================================

// Note: Import moved to top of file for proper module resolution
// import { getEmbeddingService } from "./services/embedding-service.js";
// Schemas imported inline to avoid circular dependencies

// Import canonical embedding constants
const {
  EMBEDDING_MODEL: CANONICAL_EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS: CANONICAL_EMBEDDING_DIMENSIONS
} = await import("./constants/embedding.js");

const embeddingService = await (async () => {
  const { getEmbeddingService } = await import("./services/embedding-service.js");
  return getEmbeddingService();
})();

const {
  StoreEmbeddingSchema,
  SearchEmbeddingsSchema,
  FindSimilarDecisionsSchema,
  EmbedDecisionSchema,
  EmbedArtifactSchema,
} = await import("./schemas/semantic-search.js");

// ============================================================================
// TOOL: ai_store_embedding
// ============================================================================
server.tool(
  "ai_store_embedding",
  "Store content embedding in the vector database for semantic search. Returns SQL and parameters for database execution.",
  StoreEmbeddingSchema.shape,
  async (params) => {
    try {
      const result = await embeddingService.prepareStoreEmbedding(params);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            contentHash: result.contentHash,
            dimensions: CANONICAL_EMBEDDING_DIMENSIONS,
            model: CANONICAL_EMBEDDING_MODEL,
            sql: result.sql,
            params: result.params.map((p, i) =>
              i === 7 ? `[${result.embedding.length} dimensions]` : p
            ),
            note: "Execute the SQL with params on project-state database"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_search_embeddings
// ============================================================================
server.tool(
  "ai_search_embeddings",
  "Search for similar content using semantic similarity. Returns SQL and parameters for database execution.",
  SearchEmbeddingsSchema.shape,
  async (params) => {
    try {
      const startTime = Date.now();
      const result = await embeddingService.prepareSearchQuery(params);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            query: params.query,
            type: params.type,
            sql: result.sql,
            params: result.params.map((p, i) =>
              i === 0 ? `[${result.queryEmbedding.length} dimensions]` : p
            ),
            searchTime: Date.now() - startTime,
            note: "Execute the SQL on project-state database to get results"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_find_similar_decisions
// ============================================================================
server.tool(
  "ai_find_similar_decisions",
  "Find architecture decisions similar to a given query. Use this to discover relevant past decisions when making new architectural choices.",
  FindSimilarDecisionsSchema.shape,
  async (params) => {
    try {
      const startTime = Date.now();
      const result = await embeddingService.prepareFindSimilarDecisions(params);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            query: params.query,
            projectId: params.projectId || "all",
            limit: params.limit || 5,
            sql: result.sql,
            params: result.params.map((p, i) =>
              i === 0 ? `[${result.queryEmbedding.length} dimensions]` : p
            ),
            searchTime: Date.now() - startTime,
            note: "Execute the SQL on project-state database to find similar decisions"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_embed_decision
// ============================================================================
server.tool(
  "ai_embed_decision",
  "Generate and store embedding for an architecture decision. Enables semantic search for similar decisions.",
  EmbedDecisionSchema.shape,
  async (params) => {
    try {
      const content = embeddingService.extractDecisionContent({
        title: params.title,
        description: params.description,
        context: params.context,
        selectedOption: params.selectedOption,
        rationale: params.rationale
      });

      const result = await embeddingService.prepareStoreEmbedding({
        projectId: params.projectId,
        type: 'DECISION',
        sourceId: params.decisionId,
        sourceType: 'architecture_decisions',
        content,
        metadata: {
          category: params.category,
          tags: [params.category || 'decision'].filter(Boolean)
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            decisionId: params.decisionId,
            contentHash: result.contentHash,
            contentLength: content.length,
            sql: result.sql,
            params: result.params.map((p, i) =>
              i === 7 ? `[${result.embedding.length} dimensions]` : p
            ),
            note: "Execute the SQL on project-state database to store decision embedding"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_embed_artifact
// ============================================================================
server.tool(
  "ai_embed_artifact",
  "Generate and store embedding for an artifact (requirements, architecture, etc.). Enables semantic search across project artifacts.",
  EmbedArtifactSchema.shape,
  async (params) => {
    try {
      const content = embeddingService.extractArtifactContent({
        title: params.title,
        type: params.type,
        content: params.content
      });

      const result = await embeddingService.prepareStoreEmbedding({
        projectId: params.projectId,
        type: 'ARTIFACT',
        sourceId: params.artifactId,
        sourceType: 'artifacts',
        content,
        metadata: {
          phase: params.phase,
          tags: [params.type, params.phase].filter((x): x is string => Boolean(x))
        }
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            artifactId: params.artifactId,
            contentHash: result.contentHash,
            contentLength: content.length,
            sql: result.sql,
            params: result.params.map((p, i) =>
              i === 7 ? `[${result.embedding.length} dimensions]` : p
            ),
            note: "Execute the SQL on project-state database to store artifact embedding"
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TOOL: ai_generate_embedding
// ============================================================================
server.tool(
  "ai_generate_embedding",
  "Generate embedding vector for arbitrary text. Returns the raw embedding array for custom use.",
  {
    text: z.string().min(1).describe("Text to generate embedding for"),
    maxTokens: z.number().int().min(100).max(8000).default(8000).describe("Maximum tokens to include")
  },
  async (params) => {
    try {
      const preparedText = embeddingService.prepareTextForEmbedding(params.text, params.maxTokens);
      const result = await embeddingService.generateEmbedding(preparedText);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            model: result.model,
            dimensions: result.dimensions,
            tokensUsed: result.tokensUsed,
            embeddingPreview: result.embedding.slice(0, 10),
            embeddingLength: result.embedding.length,
            note: "First 10 dimensions shown. Full embedding vector available for similarity calculations."
          }, null, 2)
        }]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ success: false, error: errorMessage }, null, 2)
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// START SERVER
// ============================================================================
async function main() {
  // Validate required environment variables
  // Only ANTHROPIC_API_KEY is required (for Claude code generation)
  // Codex CLI manages its own auth (ChatGPT login or CODEX_API_KEY)
  // Gemini CLI manages its own auth (GOOGLE_API_KEY or gcloud login)
  const requiredEnvVars = ["ANTHROPIC_API_KEY"];
  const missingVars = requiredEnvVars.filter(v => !process.env[v]);

  if (missingVars.length > 0) {
    console.error(`Missing required environment variables: ${missingVars.join(", ")}`);
    console.error("Please set these in your environment or .env file.");
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("AI Gateway MCP Server started successfully");
  console.error("Available tools:");
  console.error("  - Claude: ai_invoke_claude, ai_generate_code");
  console.error("  - ChatGPT/Gemini: ai_invoke_chatgpt, ai_invoke_gemini, ai_review_artifact, ai_challenge_artifact, ai_check_consensus, ai_negotiate");
  console.error("  - Multi-Level Consensus: ai_decision_consensus, ai_change_consensus, ai_artifact_consensus, ai_integration_consensus");
  console.error("  - Session Management: ai_get_consensus_session, ai_list_consensus_sessions");
  console.error("  - Semantic Search: ai_store_embedding, ai_search_embeddings, ai_find_similar_decisions, ai_embed_decision, ai_embed_artifact, ai_generate_embedding");
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
