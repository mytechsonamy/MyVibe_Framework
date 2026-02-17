import { execCLI, checkCLIAvailable } from "./cli-executor.js";
import { AIRole, AIResponse, AIProvider, ChallengeItem } from "../types.js";
import { ROLE_SYSTEM_PROMPTS, DEFAULT_MAX_TOKENS } from "../constants.js";

export interface GeminiOptions {
  role: AIRole;
  context?: string;
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export async function invokeGemini(
  prompt: string,
  options: GeminiOptions
): Promise<AIResponse> {
  const {
    role,
    context,
  } = options;

  const systemPrompt = ROLE_SYSTEM_PROMPTS[role];
  const fullPrompt = context
    ? `${systemPrompt}\n\n---\n\nContext:\n${context}\n\n---\n\nRequest:\n${prompt}`
    : `${systemPrompt}\n\n---\n\nRequest:\n${prompt}`;

  try {
    // Check if gemini CLI is available
    const isAvailable = await checkCLIAvailable("gemini");
    if (!isAvailable) {
      throw new Error(
        "gemini CLI not found. Install with: npm i -g @google/gemini-cli"
      );
    }

    const result = await execCLI({
      command: "gemini",
      args: ["--output-format", "json"],
      stdin: fullPrompt,
    });

    if (result.exitCode !== 0) {
      const errorMsg = result.stderr.trim() || `gemini exited with code ${result.exitCode}`;
      throw new Error(errorMsg);
    }

    const rawOutput = result.stdout.trim();

    if (!rawOutput) {
      throw new Error("gemini CLI returned empty response");
    }

    // Try to parse as Gemini CLI JSON output
    let content: string;
    let tokensUsed: AIResponse["tokensUsed"] | undefined;

    try {
      const jsonOutput = JSON.parse(rawOutput);
      // Gemini CLI JSON format: { "response": "...", "stats": {...}, "error": null }
      content = jsonOutput.response || rawOutput;

      if (jsonOutput.stats) {
        const stats = jsonOutput.stats;
        tokensUsed = {
          prompt: stats.inputTokens || stats.promptTokens || 0,
          completion: stats.outputTokens || stats.completionTokens || 0,
          total: stats.totalTokens || (
            (stats.inputTokens || stats.promptTokens || 0) +
            (stats.outputTokens || stats.completionTokens || 0)
          )
        };
      }

      if (jsonOutput.error) {
        throw new Error(`Gemini CLI error: ${jsonOutput.error}`);
      }
    } catch (parseError) {
      // If JSON parse fails, treat raw output as the response text
      if (parseError instanceof Error && parseError.message.startsWith("Gemini CLI error:")) {
        throw parseError;
      }
      content = rawOutput;
      tokensUsed = undefined;
    }

    // Try to extract approval status and challenges
    const approved = extractApprovalStatus(content);
    const challenges = extractChallenges(content);

    return {
      provider: AIProvider.GEMINI,
      role,
      content,
      approved,
      challenges,
      tokensUsed,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    throw new Error(`Gemini invocation failed: ${errorMessage}`);
  }
}

// Helper to extract approval status from response
function extractApprovalStatus(content: string): boolean {
  const lowerContent = content.toLowerCase();

  // Check for explicit approval indicators
  if (lowerContent.includes('"approved": true') ||
    lowerContent.includes('"approved":true') ||
    lowerContent.includes("approved: true") ||
    lowerContent.includes("validation passed")) {
    return true;
  }

  if (lowerContent.includes('"approved": false') ||
    lowerContent.includes('"approved":false') ||
    lowerContent.includes("approved: false") ||
    lowerContent.includes("validation failed") ||
    lowerContent.includes("critical issues found")) {
    return false;
  }

  // Check for challenge severity - if there are critical challenges, not approved
  if (lowerContent.includes('"impact": "high"') ||
    lowerContent.includes("critical:") ||
    lowerContent.includes("blocker:")) {
    return false;
  }

  // Default to approved if no major issues found
  return !lowerContent.includes("major concern") &&
    !lowerContent.includes("significant issue");
}

// Helper to extract challenges from response
function extractChallenges(content: string): ChallengeItem[] {
  const challenges: ChallengeItem[] = [];

  // Try to parse as JSON first
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.challenges && Array.isArray(parsed.challenges)) {
        return parsed.challenges as ChallengeItem[];
      }
    }
  } catch {
    // Not JSON, try to extract from text
  }

  // Extract challenges from text patterns
  const edgeCasePattern = /edge case[s]?:\s*(.+?)(?:\n|$)/gi;
  const contradictionPattern = /contradiction[s]?:\s*(.+?)(?:\n|$)/gi;
  const securityPattern = /security (?:concern|issue)[s]?:\s*(.+?)(?:\n|$)/gi;
  const performancePattern = /performance (?:concern|issue)[s]?:\s*(.+?)(?:\n|$)/gi;

  const patterns = [
    { pattern: edgeCasePattern, type: "edge_case" as const },
    { pattern: contradictionPattern, type: "contradiction" as const },
    { pattern: securityPattern, type: "security" as const },
    { pattern: performancePattern, type: "performance" as const }
  ];

  for (const { pattern, type } of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      challenges.push({
        type,
        description: match[1].trim(),
        impact: "medium"
      });
    }
  }

  return challenges;
}

// Specific function for challenge operations
export async function geminiChallenge(
  artifact: string,
  artifactType: string,
  context?: string,
  focusAreas?: string[]
): Promise<AIResponse> {
  const focusAreasText = focusAreas && focusAreas.length > 0
    ? `\n\nFocus particularly on these areas:\n${focusAreas.map(a => `- ${a}`).join('\n')}`
    : '';

  const prompt = `Please challenge and validate the following ${artifactType}:

\`\`\`
${artifact}
\`\`\`
${focusAreasText}

Provide your analysis in the following JSON format:
{
  "approved": boolean,
  "summary": "Brief overall assessment",
  "challenges": [
    {
      "type": "edge_case|contradiction|security|performance|scalability",
      "description": "What the challenge/issue is",
      "impact": "low|medium|high",
      "resolution": "Suggested way to address this"
    }
  ],
  "validations": [
    {
      "aspect": "What was validated",
      "status": "passed|failed|warning",
      "notes": "Any relevant notes"
    }
  ],
  "questions": ["Questions that need clarification"]
}`;

  return invokeGemini(prompt, {
    role: AIRole.CHALLENGER,
    context,
    maxTokens: DEFAULT_MAX_TOKENS.challenge
  });
}
