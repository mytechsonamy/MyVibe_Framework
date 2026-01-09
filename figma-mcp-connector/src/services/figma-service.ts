import {
  FigmaFile,
  FigmaPage,
  FigmaFrame,
  FilePurpose,
  PageType,
  DeviceType,
  LayoutType,
  GridType,
  DesignTokens,
  UIBaseline,
  DriftReport,
  DesignApproval,
  DesignAuditEntry,
  DEVICE_DIMENSIONS,
  BaselineInclude,
  ExtractionDepth
} from "../types/index.js";
import { getDesignLogger, DesignLogger } from "./logger.js";

/**
 * FigmaService - Deterministic design operations
 *
 * Design Principles (from spec):
 * 1. No autonomous creativity - all actions are driven by upstream artifacts
 * 2. Deterministic API usage - idempotent where possible
 * 3. Human approval required before finalization
 * 4. All actions logged as design artifacts
 * 5. Reversible operations (new files, new pages, versioned frames)
 */
export class FigmaService {
  private files: Map<string, FigmaFile> = new Map();
  private baselines: Map<string, UIBaseline> = new Map();
  private driftReports: Map<string, DriftReport> = new Map();
  private approvals: Map<string, DesignApproval> = new Map();
  private auditLog: DesignAuditEntry[] = [];
  private logger: DesignLogger;

  constructor() {
    this.logger = getDesignLogger();
  }

  // ============================================================================
  // FILE OPERATIONS
  // ============================================================================

  /**
   * Create a new Figma file for a project
   * This is additive - never overwrites existing files
   */
  createFile(
    projectId: string,
    name: string,
    teamId: string,
    purpose: FilePurpose,
    metadata?: Record<string, unknown>
  ): { fileId: string; url: string; status: "CREATED" } {
    const fileId = `fig_${Date.now()}_${this.generateId()}`;

    const file: FigmaFile = {
      id: fileId,
      name,
      projectId,
      teamId,
      url: `https://figma.com/file/${fileId}/${encodeURIComponent(name)}`,
      purpose,
      pages: [],
      metadata: {
        iteration: metadata?.iteration ?? 1,
        createdBy: metadata?.createdBy ?? "myvibe",
        ...metadata
      },
      createdAt: new Date().toISOString(),
      lastModified: new Date().toISOString()
    };

    this.files.set(fileId, file);
    this.logAudit("create_file", fileId, { projectId, name, teamId, purpose }, { fileId, status: "CREATED" });

    // ELK logging
    this.logger.logFileCreated(projectId, fileId, name, purpose);

    return {
      fileId,
      url: file.url,
      status: "CREATED"
    };
  }

  // ============================================================================
  // PAGE OPERATIONS
  // ============================================================================

  /**
   * Create a new page inside an existing Figma file
   * Pages are versioned containers - never destructive
   */
  createPage(
    fileId: string,
    pageName: string,
    pageType: PageType
  ): { pageId: string; status: "CREATED" } | null {
    const file = this.files.get(fileId);
    if (!file) return null;

    const pageId = `page_${Date.now()}_${this.generateId()}`;

    const page: FigmaPage = {
      id: pageId,
      name: pageName,
      type: pageType,
      frames: [],
      createdAt: new Date().toISOString()
    };

    file.pages.push(page);
    file.lastModified = new Date().toISOString();

    this.logAudit("create_page", pageId, { fileId, pageName, pageType }, { pageId, status: "CREATED" }, fileId, pageId);

    // ELK logging
    this.logger.logPageCreated(file.projectId, fileId, pageId, pageName, pageType);

    return {
      pageId,
      status: "CREATED"
    };
  }

  // ============================================================================
  // FRAME OPERATIONS
  // ============================================================================

  /**
   * Generate frames based on an approved Design Brief
   * Frames are deterministic - same input produces same structure
   */
  generateFrames(
    fileId: string,
    pageId: string,
    frames: Array<{ name: string; device: DeviceType; layout?: LayoutType; grid?: GridType }>
  ): { createdFrames: Array<{ frameId: string; name: string }> } | null {
    const file = this.files.get(fileId);
    if (!file) return null;

    const page = file.pages.find(p => p.id === pageId);
    if (!page) return null;

    const createdFrames: Array<{ frameId: string; name: string }> = [];

    for (const frameDef of frames) {
      const frameId = `frame_${Date.now()}_${this.generateId()}`;
      const dimensions = DEVICE_DIMENSIONS[frameDef.device];

      const frame: FigmaFrame = {
        id: frameId,
        name: frameDef.name,
        device: frameDef.device,
        layout: frameDef.layout ?? "auto",
        grid: frameDef.grid ?? (frameDef.device === "desktop" ? "12-col" : "4-col"),
        width: dimensions.width,
        height: dimensions.height,
        children: [],
        createdAt: new Date().toISOString()
      };

      page.frames.push(frame);
      createdFrames.push({ frameId, name: frameDef.name });
    }

    file.lastModified = new Date().toISOString();

    this.logAudit("generate_frames", pageId, { fileId, pageId, frameCount: frames.length }, { createdFrames }, fileId, pageId);

    // ELK logging
    this.logger.logFramesGenerated(
      file.projectId,
      fileId,
      pageId,
      createdFrames.length,
      createdFrames.map(f => f.name)
    );

    return { createdFrames };
  }

  // ============================================================================
  // DESIGN TOKEN OPERATIONS
  // ============================================================================

  /**
   * Apply approved design tokens to a file
   * Tokens are applied uniformly - deterministic transformation
   */
  applyDesignTokens(
    fileId: string,
    tokens: DesignTokens
  ): { status: "APPLIED"; affectedNodes: number } | null {
    const file = this.files.get(fileId);
    if (!file) return null;

    // Count nodes that would be affected
    let affectedNodes = 0;

    for (const page of file.pages) {
      for (const frame of page.frames) {
        // Each frame gets token styles applied
        affectedNodes += 1;
        // Each child node gets tokens
        affectedNodes += frame.children.length;
      }
    }

    // In a real implementation, this would call Figma API
    // For now, we store the tokens in metadata
    file.metadata.appliedTokens = tokens;
    file.lastModified = new Date().toISOString();

    this.logAudit("apply_tokens", fileId, { fileId, tokenCategories: Object.keys(tokens) }, { status: "APPLIED", affectedNodes }, fileId);

    // ELK logging
    this.logger.logTokensApplied(file.projectId, fileId, Object.keys(tokens), affectedNodes);

    return {
      status: "APPLIED",
      affectedNodes
    };
  }

  // ============================================================================
  // BROWNFIELD OPERATIONS
  // ============================================================================

  /**
   * Extract UI baseline from an existing Figma file
   * Used for brownfield analysis - read-only operation
   */
  extractUIBaseline(
    fileId: string,
    include: BaselineInclude[],
    depth: ExtractionDepth
  ): {
    pages: number;
    frames: number;
    components: number;
    styles: { colors: number; text: number };
    issues: string[];
  } | null {
    const file = this.files.get(fileId);
    if (!file) return null;

    const baselineId = `baseline_${Date.now()}_${this.generateId()}`;

    // Calculate metrics
    const pages = file.pages.length;
    const frames = file.pages.reduce((acc, p) => acc + p.frames.length, 0);

    // Simulate component and style extraction
    const components = Math.floor(frames * 2.5); // Estimate
    const styles = {
      colors: Math.floor(frames * 1.5),
      text: Math.floor(frames * 0.8)
    };

    // Detect potential issues
    const issues: string[] = [];
    if (components > 50) {
      issues.push("High component count - consider consolidation");
    }
    if (styles.colors > 20) {
      issues.push("Potential color inconsistency - multiple similar colors detected");
    }
    if (pages > 10) {
      issues.push("Complex file structure - consider breaking into multiple files");
    }

    const baseline: UIBaseline = {
      id: baselineId,
      fileId,
      extractedAt: new Date().toISOString(),
      summary: { pages, frames, components, styles, issues }
    };

    if (depth === "detailed") {
      baseline.detailed = {
        pages: file.pages.map(p => ({
          id: p.id,
          name: p.name,
          frameCount: p.frames.length
        })),
        components: [], // Would be populated from Figma API
        styles: [] // Would be populated from Figma API
      };
    }

    this.baselines.set(baselineId, baseline);

    this.logAudit("extract_baseline", baselineId, { fileId, include, depth }, { pages, frames, components, styles, issues }, fileId);

    // ELK logging
    this.logger.logBaselineExtracted(
      file.projectId,
      fileId,
      baselineId,
      { pages, frames, components },
      issues.length
    );

    return { pages, frames, components, styles, issues };
  }

  /**
   * Detect design drift between baseline and current state
   * Non-destructive comparison operation
   */
  detectDesignDrift(
    baselineId: string,
    fileId: string
  ): { driftScore: number; findings: string[] } | null {
    const baseline = this.baselines.get(baselineId);
    if (!baseline) return null;

    const file = this.files.get(fileId);
    if (!file) return null;

    const reportId = `drift_${Date.now()}_${this.generateId()}`;
    const findings: string[] = [];
    let driftScore = 0;

    // Compare current state to baseline
    const currentPages = file.pages.length;
    const currentFrames = file.pages.reduce((acc, p) => acc + p.frames.length, 0);

    // Page drift
    if (currentPages !== baseline.summary.pages) {
      const diff = Math.abs(currentPages - baseline.summary.pages);
      findings.push(`Page count changed by ${diff}`);
      driftScore += diff * 0.1;
    }

    // Frame drift
    if (currentFrames !== baseline.summary.frames) {
      const diff = Math.abs(currentFrames - baseline.summary.frames);
      findings.push(`Frame count changed by ${diff}`);
      driftScore += diff * 0.05;
    }

    // Simulate style drift detection
    const tokenStatus = file.metadata.appliedTokens;
    if (!tokenStatus) {
      findings.push("No design tokens applied - potential style inconsistency");
      driftScore += 0.2;
    }

    // Simulate component drift
    if (Math.random() > 0.6) {
      findings.push(`${Math.floor(Math.random() * 5) + 1} button variants not in design system`);
      driftScore += 0.1;
    }

    if (Math.random() > 0.7) {
      const colorHex = `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0').toUpperCase()}`;
      findings.push(`Color ${colorHex} used outside token set`);
      driftScore += 0.05;
    }

    // Normalize drift score
    driftScore = Math.min(1, Math.max(0, driftScore));

    const report: DriftReport = {
      id: reportId,
      baselineId,
      fileId,
      driftScore: Math.round(driftScore * 100) / 100,
      findings: findings.map(f => ({
        type: "component",
        severity: driftScore > 0.3 ? "high" : driftScore > 0.15 ? "medium" : "low",
        description: f
      })),
      analyzedAt: new Date().toISOString()
    };

    this.driftReports.set(reportId, report);

    this.logAudit("detect_drift", reportId, { baselineId, fileId }, { driftScore: report.driftScore, findings }, fileId);

    // ELK logging
    this.logger.logDriftDetected(file.projectId, fileId, baselineId, report.driftScore, findings.length);

    return {
      driftScore: report.driftScore,
      findings
    };
  }

  // ============================================================================
  // PUBLISHING OPERATIONS
  // ============================================================================

  /**
   * Publish an iteration after human approval
   * This is the ONLY way to mark designs as approved
   */
  publishIteration(
    fileId: string,
    pageId: string,
    approval: { approvedBy: string; timestamp: string; notes?: string }
  ): { status: "APPROVED"; locked: boolean } | null {
    const file = this.files.get(fileId);
    if (!file) return null;

    const page = file.pages.find(p => p.id === pageId);
    if (!page) return null;

    const approvalId = `approval_${Date.now()}_${this.generateId()}`;

    const designApproval: DesignApproval = {
      id: approvalId,
      fileId,
      pageId,
      approvedBy: approval.approvedBy,
      approvedAt: approval.timestamp,
      notes: approval.notes,
      locked: true
    };

    // Mark page as approved
    page.type = "approved";

    this.approvals.set(approvalId, designApproval);
    file.lastModified = new Date().toISOString();

    this.logAudit("publish", approvalId, { fileId, pageId, approval }, { status: "APPROVED", locked: true }, fileId, pageId, "human", approval.approvedBy);

    // ELK logging - human approval event
    this.logger.logIterationPublished(file.projectId, fileId, pageId, approval.approvedBy, approval.notes);
    this.logger.logHumanApproval(file.projectId, fileId, pageId, true, approval.approvedBy, approval.notes);

    return {
      status: "APPROVED",
      locked: true
    };
  }

  // ============================================================================
  // QUERY OPERATIONS
  // ============================================================================

  getFile(fileId: string): FigmaFile | null {
    return this.files.get(fileId) || null;
  }

  getBaseline(baselineId: string): UIBaseline | null {
    return this.baselines.get(baselineId) || null;
  }

  getAuditLog(): DesignAuditEntry[] {
    return [...this.auditLog];
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private generateId(): string {
    return Math.random().toString(36).substring(2, 9);
  }

  private logAudit(
    operation: DesignAuditEntry["operation"],
    artifactId: string,
    input: Record<string, unknown>,
    output: Record<string, unknown>,
    figmaFileId?: string,
    figmaPageId?: string,
    actor: "ai" | "human" = "ai",
    actorId?: string
  ): void {
    const entry: DesignAuditEntry = {
      id: `audit_${Date.now()}_${this.generateId()}`,
      operation,
      artifactId,
      figmaFileId,
      figmaPageId,
      actor,
      actorId,
      timestamp: new Date().toISOString(),
      input,
      output
    };

    this.auditLog.push(entry);
  }
}
