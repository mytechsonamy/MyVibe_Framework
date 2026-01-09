/**
 * Figma MCP Connector Types
 *
 * These types define the deterministic, auditable design operations
 * supported by the MyVibe Figma integration.
 */

// ============================================================================
// Core Enums
// ============================================================================

export type FilePurpose = "greenfield" | "brownfield";
export type PageType = "draft" | "baseline" | "approved";
export type DeviceType = "desktop" | "mobile" | "tablet";
export type LayoutType = "auto" | "manual";
export type GridType = "12-col" | "8-col" | "4-col" | "none";
export type ExtractionDepth = "summary" | "detailed";

// ============================================================================
// File Operations
// ============================================================================

export interface CreateFileInput {
  projectId: string;
  name: string;
  teamId: string;
  purpose: FilePurpose;
  metadata?: {
    iteration?: number;
    createdBy?: string;
    [key: string]: unknown;
  };
}

export interface CreateFileOutput {
  fileId: string;
  url: string;
  status: "CREATED";
}

export interface FigmaFile {
  id: string;
  name: string;
  projectId: string;
  teamId: string;
  url: string;
  purpose: FilePurpose;
  pages: FigmaPage[];
  metadata: Record<string, unknown>;
  createdAt: string;
  lastModified: string;
}

// ============================================================================
// Page Operations
// ============================================================================

export interface CreatePageInput {
  fileId: string;
  pageName: string;
  pageType: PageType;
}

export interface CreatePageOutput {
  pageId: string;
  status: "CREATED";
}

export interface FigmaPage {
  id: string;
  name: string;
  type: PageType;
  frames: FigmaFrame[];
  createdAt: string;
}

// ============================================================================
// Frame Operations
// ============================================================================

export interface FrameDefinition {
  name: string;
  device: DeviceType;
  layout?: LayoutType;
  grid?: GridType;
}

export interface GenerateFramesInput {
  fileId: string;
  pageId: string;
  frames: FrameDefinition[];
}

export interface GenerateFramesOutput {
  createdFrames: Array<{
    frameId: string;
    name: string;
  }>;
}

export interface FigmaFrame {
  id: string;
  name: string;
  device: DeviceType;
  layout: LayoutType;
  grid: GridType;
  width: number;
  height: number;
  children: FigmaNode[];
  createdAt: string;
}

export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: Record<string, unknown>;
}

// ============================================================================
// Design Tokens
// ============================================================================

export interface DesignTokens {
  colors?: Record<string, string>;
  typography?: {
    fontFamily: string;
    scale: string;
    [key: string]: unknown;
  };
  spacing?: Record<string, string | number>;
  shadows?: Record<string, string>;
  borderRadius?: Record<string, string | number>;
}

export interface ApplyTokensInput {
  fileId: string;
  tokens: DesignTokens;
}

export interface ApplyTokensOutput {
  status: "APPLIED";
  affectedNodes: number;
}

// ============================================================================
// UI Baseline (Brownfield)
// ============================================================================

export type BaselineInclude = "pages" | "frames" | "components" | "styles";

export interface ExtractBaselineInput {
  fileId: string;
  include: BaselineInclude[];
  depth: ExtractionDepth;
}

export interface ExtractBaselineOutput {
  pages: number;
  frames: number;
  components: number;
  styles: {
    colors: number;
    text: number;
    effects?: number;
    grids?: number;
  };
  issues: string[];
}

export interface UIBaseline {
  id: string;
  fileId: string;
  extractedAt: string;
  summary: ExtractBaselineOutput;
  detailed?: {
    pages: PageDetail[];
    components: ComponentDetail[];
    styles: StyleDetail[];
  };
}

export interface PageDetail {
  id: string;
  name: string;
  frameCount: number;
}

export interface ComponentDetail {
  id: string;
  name: string;
  variants: string[];
  usageCount: number;
}

export interface StyleDetail {
  id: string;
  name: string;
  type: "color" | "text" | "effect" | "grid";
  value: unknown;
}

// ============================================================================
// Design Drift Detection
// ============================================================================

export interface DetectDriftInput {
  baselineId: string;
  fileId: string;
}

export interface DetectDriftOutput {
  driftScore: number;
  findings: string[];
}

export interface DriftReport {
  id: string;
  baselineId: string;
  fileId: string;
  driftScore: number;
  findings: DriftFinding[];
  analyzedAt: string;
}

export interface DriftFinding {
  type: "component" | "color" | "typography" | "spacing" | "structure";
  severity: "low" | "medium" | "high";
  description: string;
  location?: string;
}

// ============================================================================
// Publishing & Approval
// ============================================================================

export interface PublishIterationInput {
  fileId: string;
  pageId: string;
  approval: {
    approvedBy: string;
    timestamp: string;
    notes?: string;
  };
}

export interface PublishIterationOutput {
  status: "APPROVED";
  locked: boolean;
}

export interface DesignApproval {
  id: string;
  fileId: string;
  pageId: string;
  approvedBy: string;
  approvedAt: string;
  notes?: string;
  locked: boolean;
}

// ============================================================================
// Audit Trail
// ============================================================================

export interface DesignAuditEntry {
  id: string;
  operation: "create_file" | "create_page" | "generate_frames" | "apply_tokens" | "extract_baseline" | "detect_drift" | "publish";
  artifactId: string;
  figmaFileId?: string;
  figmaPageId?: string;
  actor: "ai" | "human";
  actorId?: string;
  timestamp: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

// ============================================================================
// Device Dimensions
// ============================================================================

export const DEVICE_DIMENSIONS: Record<DeviceType, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 812 }
};
