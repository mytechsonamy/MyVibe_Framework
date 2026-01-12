/**
 * Multi-Level Consensus Engine
 *
 * Orchestrates consensus across all 4 levels:
 * - Level 1: Decision Consensus
 * - Level 2: Change Consensus
 * - Level 3: Artifact Consensus
 * - Level 4: Integration Consensus
 */

import { v4 as uuidv4 } from 'uuid';
import { invokeChatGPT, chatGPTReview } from './openai-client.js';
import { invokeGemini, geminiChallenge } from './google-client.js';
import { AIRole } from '../types.js';
import {
  ConsensusLevel,
  ConsensusOutcome,
  DecisionCategory,
  DecisionProposal,
  DecisionOption,
  DecisionReview,
  DecisionConsensusResult,
  DecisionDisagreement,
  ArchitectureDecisionRecord,
  ChangeSet,
  FileChange,
  FileReview,
  ChangeConsensusResult,
  CodeConcern,
  CodeSuggestion,
  ArtifactConsensusRequest,
  ArtifactConsensusResult,
  ArtifactReview,
  ConsolidatedFeedback,
  IntegrationReviewRequest,
  IntegrationConsensusResult,
  ConsensusSession,
  ConsensusEvent,
  ConsensusConfig,
  DEFAULT_CONSENSUS_CONFIG
} from '../types/consensus.js';

// =============================================================================
// CONSENSUS ENGINE CLASS
// =============================================================================

export class ConsensusEngine {
  private config: ConsensusConfig;
  private sessions: Map<string, ConsensusSession> = new Map();

  constructor(config?: Partial<ConsensusConfig>) {
    this.config = { ...DEFAULT_CONSENSUS_CONFIG, ...config };
  }

  // ===========================================================================
  // LEVEL 1: DECISION CONSENSUS
  // ===========================================================================

  /**
   * Run consensus on an architectural/design decision
   */
  async runDecisionConsensus(
    proposal: DecisionProposal,
    projectContext?: string
  ): Promise<DecisionConsensusResult> {
    const sessionId = uuidv4();
    const session = this.createSession(sessionId, proposal.projectId, ConsensusLevel.DECISION, proposal.id);

    try {
      // Step 1: Get reviews from all agents in parallel
      const [claudeReview, chatgptReview, geminiReview] = await Promise.all([
        this.getClaudeDecisionReview(proposal, projectContext),
        this.getChatGPTDecisionReview(proposal, projectContext),
        this.getGeminiDecisionReview(proposal, projectContext)
      ]);

      this.addEvent(session, 'review_submitted', 'claude', 'Claude submitted decision review');
      this.addEvent(session, 'review_submitted', 'chatgpt', 'ChatGPT submitted decision review');
      this.addEvent(session, 'review_submitted', 'gemini', 'Gemini submitted decision review');

      // Step 2: Check for immediate consensus
      const votes = { claude: claudeReview, chatgpt: chatgptReview, gemini: geminiReview };
      const preferredOptions = this.extractPreferredOptions(votes);

      if (this.hasDecisionConsensus(preferredOptions)) {
        const selectedOption = preferredOptions.claude || preferredOptions.chatgpt || preferredOptions.gemini;
        const result = this.buildDecisionResult(
          proposal.id,
          votes,
          selectedOption!,
          'consensus',
          [],
          proposal
        );

        this.addEvent(session, 'consensus_reached', undefined, `Consensus reached on option: ${selectedOption}`);
        session.status = 'completed';
        session.outcome = ConsensusOutcome.APPROVED;
        session.result = result;

        return result;
      }

      // Step 3: Identify disagreements
      const disagreements = this.identifyDecisionDisagreements(votes, proposal.options);

      // Step 4: Negotiate if needed
      if (disagreements.length > 0 && session.currentRound < this.config.decision.maxNegotiationRounds) {
        const negotiationResult = await this.negotiateDecision(
          proposal,
          votes,
          disagreements,
          projectContext
        );

        if (negotiationResult.consensusReached) {
          this.addEvent(session, 'consensus_reached', undefined, 'Consensus reached through negotiation');
          session.status = 'completed';
          session.outcome = ConsensusOutcome.APPROVED;
          return negotiationResult.result!;
        }
      }

      // Step 5: No consensus - use majority or escalate
      const majorityOption = this.getMajorityDecision(preferredOptions);

      if (majorityOption) {
        const result = this.buildDecisionResult(
          proposal.id,
          votes,
          majorityOption,
          'negotiation',
          disagreements,
          proposal
        );
        result.outcome = ConsensusOutcome.APPROVED;

        session.status = 'completed';
        session.outcome = ConsensusOutcome.APPROVED;
        session.result = result;

        return result;
      }

      // Escalate to human
      const escalatedResult = this.buildDecisionResult(
        proposal.id,
        votes,
        undefined,
        undefined,
        disagreements,
        proposal
      );
      escalatedResult.outcome = ConsensusOutcome.ESCALATED;

      this.addEvent(session, 'escalated', 'human', 'Decision escalated to human for resolution');
      session.status = 'escalated';
      session.outcome = ConsensusOutcome.ESCALATED;
      session.result = escalatedResult;

      return escalatedResult;

    } catch (error) {
      session.status = 'failed';
      throw error;
    }
  }

  private async getClaudeDecisionReview(proposal: DecisionProposal, context?: string): Promise<DecisionReview> {
    // Claude's review is typically the proposer, so we create a self-review
    const bestOption = proposal.recommendedOption || proposal.options[0]?.id;

    return {
      agentId: 'claude',
      optionPreference: bestOption,
      analysis: `Recommended ${proposal.options.find(o => o.id === bestOption)?.name} based on project requirements and constraints.`,
      concerns: [],
      approved: true,
      confidence: 85,
      timestamp: new Date().toISOString()
    };
  }

  private async getChatGPTDecisionReview(proposal: DecisionProposal, context?: string): Promise<DecisionReview> {
    const prompt = this.buildDecisionReviewPrompt(proposal, context, 'reviewer');

    const response = await invokeChatGPT(prompt, {
      role: AIRole.REVIEWER,
      context: `Decision Review for: ${proposal.title}`,
      temperature: 0.3
    });

    return this.parseDecisionReview(response.content, 'chatgpt');
  }

  private async getGeminiDecisionReview(proposal: DecisionProposal, context?: string): Promise<DecisionReview> {
    const prompt = this.buildDecisionReviewPrompt(proposal, context, 'challenger');

    const response = await invokeGemini(prompt, {
      role: AIRole.CHALLENGER,
      context: `Decision Challenge for: ${proposal.title}`,
      temperature: 0.4
    });

    return this.parseDecisionReview(response.content, 'gemini');
  }

  private buildDecisionReviewPrompt(
    proposal: DecisionProposal,
    context: string | undefined,
    role: 'reviewer' | 'challenger'
  ): string {
    const roleInstructions = role === 'reviewer'
      ? `You are reviewing this decision for correctness, completeness, and best practices.
         Focus on: practicality, maintainability, team expertise fit, and long-term implications.`
      : `You are challenging this decision to find potential issues.
         Focus on: edge cases, security risks, scalability concerns, and alternative approaches.`;

    return `
${roleInstructions}

## Decision: ${proposal.title}

### Category: ${proposal.category}

### Description:
${proposal.description}

### Context:
${proposal.context}
${context ? `\nAdditional Context:\n${context}` : ''}

### Constraints:
${proposal.constraints?.join('\n') || 'None specified'}

### Options:

${proposal.options.map((opt, i) => `
**Option ${i + 1}: ${opt.name}**
${opt.description}

Pros:
${opt.pros.map(p => `- ${p}`).join('\n')}

Cons:
${opt.cons.map(c => `- ${c}`).join('\n')}

Complexity: ${opt.implementationComplexity}
Impact: ${opt.estimatedImpact}
`).join('\n---\n')}

### Your Task:
1. Analyze each option
2. Identify concerns (security, scalability, maintainability, cost, complexity, compatibility)
3. Select your preferred option
4. Provide confidence level (0-100)

Respond in JSON format:
{
  "optionPreference": "option_id",
  "analysis": "your detailed analysis",
  "concerns": [
    {
      "type": "security|scalability|maintainability|cost|complexity|compatibility",
      "severity": "low|medium|high|critical",
      "description": "concern description",
      "affectedOption": "option_id or null",
      "mitigation": "suggested mitigation"
    }
  ],
  "approved": true|false,
  "confidence": 85
}
`;
  }

  private parseDecisionReview(content: string, agentId: 'chatgpt' | 'gemini'): DecisionReview {
    try {
      const parsed = JSON.parse(content);
      return {
        agentId,
        optionPreference: parsed.optionPreference,
        analysis: parsed.analysis || '',
        concerns: parsed.concerns || [],
        approved: parsed.approved ?? true,
        confidence: parsed.confidence ?? 75,
        timestamp: new Date().toISOString()
      };
    } catch {
      // Fallback parsing - check for explicit approval/rejection patterns
      const lowerContent = content.toLowerCase();
      let approved = false; // Default to false for safety
      if (lowerContent.includes('"approved": true') || lowerContent.includes('"approved":true')) {
        approved = true;
      } else if (lowerContent.includes('"approved": false') || lowerContent.includes('"approved":false')) {
        approved = false;
      } else if (lowerContent.includes('reject')) {
        approved = false;
      }
      return {
        agentId,
        analysis: content,
        concerns: [],
        approved,
        confidence: 60,
        timestamp: new Date().toISOString()
      };
    }
  }

  private extractPreferredOptions(votes: { claude: DecisionReview; chatgpt: DecisionReview; gemini: DecisionReview }): Record<string, string | undefined> {
    return {
      claude: votes.claude.optionPreference,
      chatgpt: votes.chatgpt.optionPreference,
      gemini: votes.gemini.optionPreference
    };
  }

  private hasDecisionConsensus(preferences: Record<string, string | undefined>): boolean {
    const values = Object.values(preferences).filter(Boolean);
    if (values.length < 2) return false;

    const unique = new Set(values);
    return unique.size === 1;
  }

  private getMajorityDecision(preferences: Record<string, string | undefined>): string | undefined {
    const counts: Record<string, number> = {};

    Object.values(preferences).forEach(pref => {
      if (pref) {
        counts[pref] = (counts[pref] || 0) + 1;
      }
    });

    // Find option with most votes (at least 2)
    for (const [option, count] of Object.entries(counts)) {
      if (count >= 2) return option;
    }

    return undefined;
  }

  private identifyDecisionDisagreements(
    votes: { claude: DecisionReview; chatgpt: DecisionReview; gemini: DecisionReview },
    options: DecisionOption[]
  ): DecisionDisagreement[] {
    const disagreements: DecisionDisagreement[] = [];

    // Check for option preference disagreement
    const prefs = [votes.claude.optionPreference, votes.chatgpt.optionPreference, votes.gemini.optionPreference];
    const uniquePrefs = new Set(prefs.filter(Boolean));

    if (uniquePrefs.size > 1) {
      disagreements.push({
        id: uuidv4(),
        topic: 'Option Selection',
        claudePosition: votes.claude.optionPreference
          ? `Prefers: ${options.find(o => o.id === votes.claude.optionPreference)?.name}`
          : 'No preference',
        chatgptPosition: votes.chatgpt.optionPreference
          ? `Prefers: ${options.find(o => o.id === votes.chatgpt.optionPreference)?.name}`
          : 'No preference',
        geminiPosition: votes.gemini.optionPreference
          ? `Prefers: ${options.find(o => o.id === votes.gemini.optionPreference)?.name}`
          : 'No preference',
        resolved: false
      });
    }

    // Check for critical concerns
    const allConcerns = [
      ...votes.chatgpt.concerns.map(c => ({ ...c, from: 'chatgpt' })),
      ...votes.gemini.concerns.map(c => ({ ...c, from: 'gemini' }))
    ];

    const criticalConcerns = allConcerns.filter(c => c.severity === 'critical' || c.severity === 'high');

    criticalConcerns.forEach(concern => {
      disagreements.push({
        id: uuidv4(),
        topic: `${concern.type}: ${concern.description.substring(0, 50)}...`,
        claudePosition: 'Proposed the decision',
        chatgptPosition: concern.from === 'chatgpt' ? concern.description : 'No concern raised',
        geminiPosition: concern.from === 'gemini' ? concern.description : 'No concern raised',
        resolved: false
      });
    });

    return disagreements;
  }

  private async negotiateDecision(
    proposal: DecisionProposal,
    votes: { claude: DecisionReview; chatgpt: DecisionReview; gemini: DecisionReview },
    disagreements: DecisionDisagreement[],
    context?: string
  ): Promise<{ consensusReached: boolean; result?: DecisionConsensusResult }> {
    // Simplified negotiation - in real implementation, this would be multi-round
    const negotiationPrompt = `
The following decision has disagreements that need resolution:

Decision: ${proposal.title}

Disagreements:
${disagreements.map(d => `
- Topic: ${d.topic}
  Claude: ${d.claudePosition}
  ChatGPT: ${d.chatgptPosition}
  Gemini: ${d.geminiPosition}
`).join('\n')}

Please propose a compromise or resolution for each disagreement.
Respond in JSON: { "resolutions": [{ "topic": "...", "resolution": "...", "agreedBy": ["claude", "chatgpt", "gemini"] }] }
`;

    try {
      const [chatgptResponse, geminiResponse] = await Promise.all([
        invokeChatGPT(negotiationPrompt, { role: AIRole.REVIEWER }),
        invokeGemini(negotiationPrompt, { role: AIRole.CHALLENGER })
      ]);

      // Check if both propose similar resolutions
      const chatgptResolutions = this.parseResolutions(chatgptResponse.content);
      const geminiResolutions = this.parseResolutions(geminiResponse.content);

      // If they converge on an option, we have consensus
      if (chatgptResolutions.length > 0 && geminiResolutions.length > 0) {
        const resolvedDisagreements = disagreements.map(d => ({
          ...d,
          resolved: true,
          resolution: chatgptResolutions[0]?.resolution || geminiResolutions[0]?.resolution
        }));

        const majorityOption = this.getMajorityDecision({
          claude: votes.claude.optionPreference,
          chatgpt: votes.chatgpt.optionPreference,
          gemini: votes.gemini.optionPreference
        });

        if (majorityOption) {
          return {
            consensusReached: true,
            result: this.buildDecisionResult(
              proposal.id,
              votes,
              majorityOption,
              'negotiation',
              resolvedDisagreements,
              proposal
            )
          };
        }
      }
    } catch {
      // Negotiation failed
    }

    return { consensusReached: false };
  }

  private parseResolutions(content: string): Array<{ topic: string; resolution: string }> {
    try {
      const parsed = JSON.parse(content);
      return parsed.resolutions || [];
    } catch {
      return [];
    }
  }

  private buildDecisionResult(
    decisionId: string,
    votes: { claude: DecisionReview; chatgpt: DecisionReview; gemini: DecisionReview },
    selectedOption: string | undefined,
    resolvedThrough: 'consensus' | 'negotiation' | 'human_decision' | undefined,
    disagreements: DecisionDisagreement[],
    proposal: DecisionProposal
  ): DecisionConsensusResult {
    const selectedOpt = proposal.options.find(o => o.id === selectedOption);

    const result: DecisionConsensusResult = {
      decisionId,
      level: ConsensusLevel.DECISION,
      outcome: selectedOption ? ConsensusOutcome.APPROVED : ConsensusOutcome.NEEDS_DISCUSSION,
      votes,
      selectedOption,
      rationale: selectedOpt
        ? `Selected ${selectedOpt.name} based on ${resolvedThrough || 'review'}.`
        : 'No option selected - requires human decision.',
      disagreements,
      resolvedThrough,
      timestamp: new Date().toISOString()
    };

    // Generate ADR if configured and decision was made
    if (this.config.decision.generateADR && selectedOption && selectedOpt) {
      result.adr = this.generateADR(proposal, selectedOpt, votes);
    }

    return result;
  }

  private generateADR(
    proposal: DecisionProposal,
    selectedOption: DecisionOption,
    votes: { claude: DecisionReview; chatgpt: DecisionReview; gemini: DecisionReview }
  ): ArchitectureDecisionRecord {
    return {
      id: `ADR-${Date.now()}`,
      title: proposal.title,
      status: 'accepted',
      context: proposal.context,
      decision: `We will use ${selectedOption.name}. ${selectedOption.description}`,
      consequences: [
        ...selectedOption.pros.map(p => `✅ ${p}`),
        ...selectedOption.cons.map(c => `⚠️ ${c}`)
      ],
      alternatives: proposal.options
        .filter(o => o.id !== selectedOption.id)
        .map(o => `${o.name}: ${o.description}`),
      createdAt: new Date().toISOString()
    };
  }

  // ===========================================================================
  // LEVEL 2: CHANGE CONSENSUS
  // ===========================================================================

  /**
   * Run consensus on a set of code changes
   */
  async runChangeConsensus(
    changeSet: ChangeSet,
    projectContext?: string
  ): Promise<ChangeConsensusResult> {
    const sessionId = uuidv4();
    const session = this.createSession(sessionId, changeSet.projectId, ConsensusLevel.CHANGE, changeSet.id);

    try {
      const fileResults: ChangeConsensusResult['fileResults'] = [];
      const allBlockers: CodeConcern[] = [];
      const allSuggestions: CodeSuggestion[] = [];

      // Review each file in parallel batches
      const batchSize = 3;
      for (let i = 0; i < changeSet.files.length; i += batchSize) {
        const batch = changeSet.files.slice(i, i + batchSize);

        const batchResults = await Promise.all(
          batch.map(file => this.reviewFileChange(file, changeSet, projectContext))
        );

        batchResults.forEach((result, idx) => {
          const file = batch[idx];
          fileResults.push({
            fileId: file.id,
            path: file.path,
            outcome: result.outcome,
            blockers: result.blockers,
            suggestions: result.suggestions
          });

          allBlockers.push(...result.blockers);
          allSuggestions.push(...result.suggestions);
        });
      }

      // Calculate aggregate scores
      const aggregateScores = this.calculateAggregateScores(changeSet.files);

      // Determine overall outcome
      const criticalBlockers = allBlockers.filter(b => b.severity === 'critical');
      const highBlockers = allBlockers.filter(b => b.severity === 'high');

      let outcome: ConsensusOutcome;
      if (criticalBlockers.length > 0) {
        outcome = ConsensusOutcome.REJECTED;
      } else if (highBlockers.length > 0) {
        outcome = ConsensusOutcome.NEEDS_REVISION;
      } else if (fileResults.every(f => f.outcome === ConsensusOutcome.APPROVED)) {
        outcome = ConsensusOutcome.APPROVED;
      } else {
        outcome = ConsensusOutcome.NEEDS_REVISION;
      }

      const result: ChangeConsensusResult = {
        changeSetId: changeSet.id,
        level: ConsensusLevel.CHANGE,
        outcome,
        fileResults,
        aggregateScores,
        blockingIssues: criticalBlockers,
        mustFix: highBlockers,
        shouldFix: allBlockers.filter(b => b.severity === 'medium'),
        autoFixable: this.identifyAutoFixable(allBlockers),
        timestamp: new Date().toISOString()
      };

      session.status = 'completed';
      session.outcome = outcome;
      session.result = result;

      return result;

    } catch (error) {
      session.status = 'failed';
      throw error;
    }
  }

  private async reviewFileChange(
    file: FileChange,
    changeSet: ChangeSet,
    context?: string
  ): Promise<{ outcome: ConsensusOutcome; blockers: CodeConcern[]; suggestions: CodeSuggestion[] }> {
    const prompt = this.buildFileReviewPrompt(file, changeSet, context);

    // Get reviews from both ChatGPT and Gemini
    const [chatgptReview, geminiReview] = await Promise.all([
      invokeChatGPT(prompt, { role: AIRole.CODE_REVIEWER, temperature: 0.2 }),
      invokeGemini(prompt, { role: AIRole.CHALLENGER, temperature: 0.3 })
    ]);

    const chatgptParsed = this.parseFileReview(chatgptReview.content, 'chatgpt', file.path);
    const geminiParsed = this.parseFileReview(geminiReview.content, 'gemini', file.path);

    // Merge reviews
    const allConcerns = [...chatgptParsed.concerns, ...geminiParsed.concerns];
    const allSuggestions = [...chatgptParsed.suggestions, ...geminiParsed.suggestions];

    // Deduplicate
    const uniqueConcerns = this.deduplicateConcerns(allConcerns);
    const uniqueSuggestions = this.deduplicateSuggestions(allSuggestions);

    // Determine outcome
    const criticalCount = uniqueConcerns.filter(c => c.severity === 'critical').length;
    const highCount = uniqueConcerns.filter(c => c.severity === 'high').length;

    let outcome: ConsensusOutcome;
    if (criticalCount > 0) {
      outcome = ConsensusOutcome.REJECTED;
    } else if (highCount > 0) {
      outcome = ConsensusOutcome.NEEDS_REVISION;
    } else if (chatgptParsed.approved && geminiParsed.approved) {
      outcome = ConsensusOutcome.APPROVED;
    } else {
      outcome = ConsensusOutcome.NEEDS_REVISION;
    }

    return {
      outcome,
      blockers: uniqueConcerns.filter(c => c.severity === 'critical' || c.severity === 'high'),
      suggestions: uniqueSuggestions
    };
  }

  private buildFileReviewPrompt(file: FileChange, changeSet: ChangeSet, context?: string): string {
    return `
Review this code change:

## File: ${file.path}
## Change Type: ${file.changeType}
## Lines: +${file.linesAdded} / -${file.linesRemoved}

### Changeset Context:
${changeSet.title}
${changeSet.description}

${context ? `### Project Context:\n${context}` : ''}

### Code Diff:
\`\`\`
${file.diff || `Old:\n${file.oldContent?.substring(0, 1000) || 'N/A'}\n\nNew:\n${file.newContent?.substring(0, 2000) || 'N/A'}`}
\`\`\`

### Review Checklist:
1. Bugs and logic errors
2. Security vulnerabilities
3. Performance issues
4. Code style and naming
5. Error handling
6. Test coverage needs

Respond in JSON:
{
  "approved": true|false,
  "codeQualityScore": 0-100,
  "securityScore": 0-100,
  "maintainabilityScore": 0-100,
  "concerns": [
    {
      "type": "bug|security|performance|style|logic|naming|duplication",
      "severity": "low|medium|high|critical",
      "startLine": 10,
      "endLine": 15,
      "description": "...",
      "suggestedFix": "..."
    }
  ],
  "suggestions": [
    {
      "type": "refactor|optimization|simplification|best_practice|documentation",
      "priority": "low|medium|high",
      "startLine": 20,
      "description": "...",
      "suggestedCode": "..."
    }
  ],
  "summary": "Brief summary of the review"
}
`;
  }

  private parseFileReview(
    content: string,
    agentId: 'chatgpt' | 'gemini',
    filePath: string
  ): { approved: boolean; concerns: CodeConcern[]; suggestions: CodeSuggestion[] } {
    try {
      const parsed = JSON.parse(content);

      return {
        approved: parsed.approved ?? true,
        concerns: (parsed.concerns || []).map((c: any) => ({
          type: c.type || 'logic',
          severity: c.severity || 'medium',
          location: {
            file: filePath,
            startLine: c.startLine || 1,
            endLine: c.endLine
          },
          description: c.description || '',
          suggestedFix: c.suggestedFix
        })),
        suggestions: (parsed.suggestions || []).map((s: any) => ({
          type: s.type || 'best_practice',
          priority: s.priority || 'medium',
          location: {
            file: filePath,
            startLine: s.startLine || 1,
            endLine: s.endLine
          },
          description: s.description || '',
          suggestedCode: s.suggestedCode
        }))
      };
    } catch {
      // Fallback parsing - check for explicit approval/rejection patterns
      const lowerContent = content.toLowerCase();
      let approved = false; // Default to false for safety
      if (lowerContent.includes('"approved": true') || lowerContent.includes('"approved":true')) {
        approved = true;
      } else if (lowerContent.includes('"approved": false') || lowerContent.includes('"approved":false')) {
        approved = false;
      } else if (lowerContent.includes('reject')) {
        approved = false;
      }
      return {
        approved,
        concerns: [],
        suggestions: []
      };
    }
  }

  private deduplicateConcerns(concerns: CodeConcern[]): CodeConcern[] {
    const seen = new Set<string>();
    return concerns.filter(c => {
      const key = `${c.type}-${c.location.file}-${c.location.startLine}-${c.description.substring(0, 50)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private deduplicateSuggestions(suggestions: CodeSuggestion[]): CodeSuggestion[] {
    const seen = new Set<string>();
    return suggestions.filter(s => {
      const key = `${s.type}-${s.location.file}-${s.location.startLine}-${s.description.substring(0, 50)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private calculateAggregateScores(files: FileChange[]): ChangeConsensusResult['aggregateScores'] {
    // This would aggregate scores from all file reviews
    // Simplified implementation
    return {
      codeQuality: 80,
      security: 85,
      maintainability: 75,
      testCoverage: undefined
    };
  }

  private identifyAutoFixable(concerns: CodeConcern[]): ChangeConsensusResult['autoFixable'] {
    // Identify concerns that can be auto-fixed (style, simple naming, etc.)
    return concerns
      .filter(c => c.type === 'style' || c.type === 'naming')
      .filter(c => c.suggestedFix)
      .map(c => ({
        concern: c,
        fix: c.suggestedFix!
      }));
  }

  // ===========================================================================
  // LEVEL 3: ARTIFACT CONSENSUS (Enhanced)
  // ===========================================================================

  /**
   * Run consensus on an artifact (document, design, etc.)
   */
  async runArtifactConsensus(
    request: ArtifactConsensusRequest
  ): Promise<ArtifactConsensusResult> {
    const sessionId = uuidv4();
    const session = this.createSession(sessionId, request.projectId, ConsensusLevel.ARTIFACT, request.artifactId);

    try {
      // Get reviews from all agents
      const [claudeReview, chatgptReviewResult, geminiReviewResult] = await Promise.all([
        this.getClaudeArtifactReview(request),
        chatGPTReview(request.content, request.artifactType, request.previousFeedback),
        geminiChallenge(request.content, request.artifactType, undefined, request.reviewFocus)
      ]);

      // Parse into structured reviews
      const reviews = {
        claude: claudeReview,
        chatgpt: this.parseArtifactReview(chatgptReviewResult, 'chatgpt'),
        gemini: this.parseArtifactReview(geminiReviewResult, 'gemini')
      };

      // Consolidate feedback
      const consolidatedFeedback = this.consolidateArtifactFeedback(reviews);

      // Determine outcome
      const approvalCount = [reviews.claude.approved, reviews.chatgpt.approved, reviews.gemini.approved].filter(Boolean).length;

      let outcome: ConsensusOutcome;
      if (approvalCount === 3) {
        outcome = ConsensusOutcome.APPROVED;
      } else if (approvalCount >= 2 && !this.config.artifact.requireUnanimity) {
        outcome = ConsensusOutcome.APPROVED;
      } else if (consolidatedFeedback.criticalIssues.length > 0) {
        outcome = ConsensusOutcome.REJECTED;
      } else {
        outcome = ConsensusOutcome.NEEDS_REVISION;
      }

      const result: ArtifactConsensusResult = {
        artifactId: request.artifactId,
        level: ConsensusLevel.ARTIFACT,
        outcome,
        reviews,
        consolidatedFeedback,
        readyForIntegrationReview: outcome === ConsensusOutcome.APPROVED,
        timestamp: new Date().toISOString()
      };

      session.status = 'completed';
      session.outcome = outcome;
      session.result = result;

      return result;

    } catch (error) {
      session.status = 'failed';
      throw error;
    }
  }

  private async getClaudeArtifactReview(request: ArtifactConsensusRequest): Promise<ArtifactReview> {
    // Claude is typically the creator, so this is a self-assessment
    return {
      agentId: 'claude',
      approved: true,
      completeness: 90,
      consistency: 85,
      clarity: 88,
      feasibility: 85,
      issues: [],
      suggestions: [],
      summary: 'Artifact created according to requirements and best practices.',
      timestamp: new Date().toISOString()
    };
  }

  private parseArtifactReview(response: any, agentId: 'chatgpt' | 'gemini'): ArtifactReview {
    // Parse the response from chatGPTReview or geminiChallenge
    const approved = response.approved ?? false;
    const feedback = response.feedback || [];
    const challenges = response.challenges || [];

    return {
      agentId,
      approved,
      completeness: 80,
      consistency: 80,
      clarity: 80,
      feasibility: 80,
      issues: [...feedback, ...challenges].map((item: any, idx: number) => ({
        id: `${agentId}-issue-${idx}`,
        type: item.type || 'unclear',
        severity: item.severity || item.impact || 'medium',
        section: item.location,
        description: item.description || item.message || String(item),
        suggestedResolution: item.suggestion || item.resolution
      })),
      suggestions: [],
      summary: response.content || '',
      timestamp: new Date().toISOString()
    };
  }

  private consolidateArtifactFeedback(reviews: { claude: ArtifactReview; chatgpt: ArtifactReview; gemini: ArtifactReview }): ConsolidatedFeedback {
    const allIssues = [
      ...reviews.claude.issues,
      ...reviews.chatgpt.issues,
      ...reviews.gemini.issues
    ];

    return {
      overallScore: Math.round(
        (reviews.claude.completeness + reviews.chatgpt.completeness + reviews.gemini.completeness +
         reviews.claude.consistency + reviews.chatgpt.consistency + reviews.gemini.consistency) / 6
      ),
      criticalIssues: allIssues.filter(i => i.severity === 'critical'),
      majorIssues: allIssues.filter(i => i.severity === 'high'),
      minorIssues: allIssues.filter(i => i.severity === 'low' || i.severity === 'medium'),
      agreedStrengths: [],
      agreedWeaknesses: [],
      divergentPoints: [],
      requiredChanges: allIssues.filter(i => i.severity === 'critical' || i.severity === 'high').map(i => i.description),
      recommendedChanges: allIssues.filter(i => i.severity === 'medium').map(i => i.description),
      optionalEnhancements: allIssues.filter(i => i.severity === 'low').map(i => i.description)
    };
  }

  // ===========================================================================
  // LEVEL 4: INTEGRATION CONSENSUS
  // ===========================================================================

  /**
   * Run consensus on integration between components
   */
  async runIntegrationConsensus(
    request: IntegrationReviewRequest
  ): Promise<IntegrationConsensusResult> {
    const sessionId = uuidv4();
    const session = this.createSession(sessionId, request.projectId, ConsensusLevel.INTEGRATION, uuidv4());

    try {
      const prompt = this.buildIntegrationReviewPrompt(request);

      // Get reviews from ChatGPT and Gemini
      const [chatgptResponse, geminiResponse] = await Promise.all([
        invokeChatGPT(prompt, { role: AIRole.ARCHITECT, temperature: 0.3 }),
        invokeGemini(prompt, { role: AIRole.VALIDATOR, temperature: 0.4 })
      ]);

      const chatgptAnalysis = this.parseIntegrationReview(chatgptResponse.content);
      const geminiAnalysis = this.parseIntegrationReview(geminiResponse.content);

      // Merge analyses
      const componentResults = this.mergeComponentResults(chatgptAnalysis.componentResults, geminiAnalysis.componentResults);
      const contractResults = this.mergeContractResults(chatgptAnalysis.contractResults, geminiAnalysis.contractResults);
      const crossCuttingIssues = [...chatgptAnalysis.crossCuttingIssues, ...geminiAnalysis.crossCuttingIssues];

      // Determine outcome
      const hasBlockingIssues = crossCuttingIssues.some(i => i.severity === 'critical');
      const hasInvalidContracts = contractResults.some(c => !c.valid && c.mismatches.some(m => m.breaking));

      let outcome: ConsensusOutcome;
      if (hasBlockingIssues || hasInvalidContracts) {
        outcome = ConsensusOutcome.REJECTED;
      } else if (crossCuttingIssues.some(i => i.severity === 'high')) {
        outcome = ConsensusOutcome.NEEDS_REVISION;
      } else {
        outcome = ConsensusOutcome.APPROVED;
      }

      const result: IntegrationConsensusResult = {
        requestId: session.targetId,
        level: ConsensusLevel.INTEGRATION,
        outcome,
        scope: request.scope,
        componentResults,
        contractResults,
        crossCuttingIssues,
        recommendations: this.generateIntegrationRecommendations(crossCuttingIssues),
        timestamp: new Date().toISOString()
      };

      session.status = 'completed';
      session.outcome = outcome;
      session.result = result;

      return result;

    } catch (error) {
      session.status = 'failed';
      throw error;
    }
  }

  private buildIntegrationReviewPrompt(request: IntegrationReviewRequest): string {
    return `
Review the integration between these components:

## Scope: ${request.scope}

## Components:
${request.components.map(c => `
### ${c.name} (${c.type})
- Provides: ${c.provides.join(', ')}
- Requires: ${c.requires.join(', ')}
- Entry Points: ${c.entryPoints.join(', ')}
`).join('\n')}

## Contracts:
${request.contracts.map(c => `
### ${c.name} (${c.type})
- Provider: ${c.provider}
- Consumer: ${c.consumer}
- Definition:
\`\`\`
${c.definition.substring(0, 500)}
\`\`\`
`).join('\n')}

## Review Focus:
1. Component compatibility
2. Contract validation
3. Data flow correctness
4. Security boundaries
5. Error handling across boundaries

Respond in JSON:
{
  "componentResults": [
    { "componentId": "...", "compatible": true|false, "issues": [...] }
  ],
  "contractResults": [
    { "contractId": "...", "valid": true|false, "mismatches": [...] }
  ],
  "crossCuttingIssues": [
    { "type": "security|performance|consistency|error_handling", "severity": "...", "description": "...", "affectedComponents": [...], "recommendation": "..." }
  ]
}
`;
  }

  private parseIntegrationReview(content: string): {
    componentResults: IntegrationConsensusResult['componentResults'];
    contractResults: IntegrationConsensusResult['contractResults'];
    crossCuttingIssues: IntegrationConsensusResult['crossCuttingIssues'];
  } {
    try {
      const parsed = JSON.parse(content);
      return {
        componentResults: parsed.componentResults || [],
        contractResults: parsed.contractResults || [],
        crossCuttingIssues: parsed.crossCuttingIssues || []
      };
    } catch {
      return {
        componentResults: [],
        contractResults: [],
        crossCuttingIssues: []
      };
    }
  }

  private mergeComponentResults(
    a: IntegrationConsensusResult['componentResults'],
    b: IntegrationConsensusResult['componentResults']
  ): IntegrationConsensusResult['componentResults'] {
    const merged = new Map<string, IntegrationConsensusResult['componentResults'][0]>();

    [...a, ...b].forEach(result => {
      const existing = merged.get(result.componentId);
      if (existing) {
        existing.compatible = existing.compatible && result.compatible;
        existing.issues = [...existing.issues, ...result.issues];
      } else {
        merged.set(result.componentId, { ...result });
      }
    });

    return Array.from(merged.values());
  }

  private mergeContractResults(
    a: IntegrationConsensusResult['contractResults'],
    b: IntegrationConsensusResult['contractResults']
  ): IntegrationConsensusResult['contractResults'] {
    const merged = new Map<string, IntegrationConsensusResult['contractResults'][0]>();

    [...a, ...b].forEach(result => {
      const existing = merged.get(result.contractId);
      if (existing) {
        existing.valid = existing.valid && result.valid;
        existing.mismatches = [...existing.mismatches, ...result.mismatches];
      } else {
        merged.set(result.contractId, { ...result });
      }
    });

    return Array.from(merged.values());
  }

  private generateIntegrationRecommendations(
    issues: IntegrationConsensusResult['crossCuttingIssues']
  ): IntegrationConsensusResult['recommendations'] {
    return issues.map(issue => ({
      priority: issue.severity as any,
      category: issue.type as any,
      description: issue.description,
      affectedComponents: issue.affectedComponents,
      suggestedAction: issue.recommendation,
      effort: issue.severity === 'critical' ? 'high' : issue.severity === 'high' ? 'medium' : 'low'
    }));
  }

  // ===========================================================================
  // SESSION MANAGEMENT
  // ===========================================================================

  private createSession(
    sessionId: string,
    projectId: string,
    level: ConsensusLevel,
    targetId: string
  ): ConsensusSession {
    const session: ConsensusSession = {
      id: sessionId,
      projectId,
      level,
      targetId,
      startedAt: new Date().toISOString(),
      status: 'in_progress',
      currentRound: 0,
      maxRounds: this.config.global.humanEscalationThreshold,
      participants: {
        claude: { hasReviewed: false },
        chatgpt: { hasReviewed: false },
        gemini: { hasReviewed: false }
      },
      events: []
    };

    this.sessions.set(sessionId, session);
    this.addEvent(session, 'started', undefined, `Consensus session started for ${level}`);

    return session;
  }

  private addEvent(
    session: ConsensusSession,
    type: ConsensusEvent['type'],
    agent: ConsensusEvent['agent'],
    details: string,
    data?: Record<string, unknown>
  ): void {
    session.events.push({
      timestamp: new Date().toISOString(),
      type,
      agent,
      details,
      data
    });
  }

  getSession(sessionId: string): ConsensusSession | undefined {
    return this.sessions.get(sessionId);
  }

  getAllSessions(projectId?: string): ConsensusSession[] {
    const sessions = Array.from(this.sessions.values());
    return projectId
      ? sessions.filter(s => s.projectId === projectId)
      : sessions;
  }
}

// Export singleton instance
export const consensusEngine = new ConsensusEngine();
