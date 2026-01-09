import { z } from "zod";

/**
 * Zod schemas for Figma MCP Connector tool inputs
 * Matches exactly the tool contracts specification
 */

// ============================================================================
// figma_create_file
// ============================================================================

export const CreateFileSchema = z.object({
  projectId: z.string().uuid().describe("Project UUID"),
  name: z.string().min(1).describe("Figma file name"),
  teamId: z.string().min(1).describe("Figma team ID"),
  purpose: z.enum(["greenfield", "brownfield"]).describe("Project type"),
  metadata: z.object({
    iteration: z.number().optional(),
    createdBy: z.string().optional()
  }).passthrough().optional()
});

export type CreateFileInput = z.infer<typeof CreateFileSchema>;

// ============================================================================
// figma_create_page
// ============================================================================

export const CreatePageSchema = z.object({
  fileId: z.string().min(1).describe("Figma file ID"),
  pageName: z.string().min(1).describe("Page name"),
  pageType: z.enum(["draft", "baseline", "approved"]).describe("Page type")
});

export type CreatePageInput = z.infer<typeof CreatePageSchema>;

// ============================================================================
// figma_generate_frames
// ============================================================================

export const FrameDefinitionSchema = z.object({
  name: z.string().min(1).describe("Frame name"),
  device: z.enum(["desktop", "mobile", "tablet"]).describe("Device type"),
  layout: z.enum(["auto", "manual"]).optional().default("auto"),
  grid: z.enum(["12-col", "8-col", "4-col", "none"]).optional()
});

export const GenerateFramesSchema = z.object({
  fileId: z.string().min(1).describe("Figma file ID"),
  pageId: z.string().min(1).describe("Page ID to add frames to"),
  frames: z.array(FrameDefinitionSchema).min(1).describe("Frame definitions")
});

export type GenerateFramesInput = z.infer<typeof GenerateFramesSchema>;

// ============================================================================
// figma_apply_design_tokens
// ============================================================================

export const DesignTokensSchema = z.object({
  colors: z.record(z.string()).optional().describe("Color tokens"),
  typography: z.object({
    fontFamily: z.string(),
    scale: z.string()
  }).passthrough().optional().describe("Typography tokens"),
  spacing: z.record(z.union([z.string(), z.number()])).optional(),
  shadows: z.record(z.string()).optional(),
  borderRadius: z.record(z.union([z.string(), z.number()])).optional()
});

export const ApplyTokensSchema = z.object({
  fileId: z.string().min(1).describe("Figma file ID"),
  tokens: DesignTokensSchema.describe("Design tokens to apply")
});

export type ApplyTokensInput = z.infer<typeof ApplyTokensSchema>;

// ============================================================================
// figma_extract_ui_baseline
// ============================================================================

export const ExtractBaselineSchema = z.object({
  fileId: z.string().min(1).describe("Figma file ID"),
  include: z.array(z.enum(["pages", "frames", "components", "styles"])).min(1),
  depth: z.enum(["summary", "detailed"]).default("summary")
});

export type ExtractBaselineInput = z.infer<typeof ExtractBaselineSchema>;

// ============================================================================
// figma_detect_design_drift
// ============================================================================

export const DetectDriftSchema = z.object({
  baselineId: z.string().min(1).describe("Baseline artifact ID"),
  fileId: z.string().min(1).describe("Current Figma file ID to compare")
});

export type DetectDriftInput = z.infer<typeof DetectDriftSchema>;

// ============================================================================
// figma_publish_iteration
// ============================================================================

export const ApprovalSchema = z.object({
  approvedBy: z.string().min(1).describe("Human approver ID"),
  timestamp: z.string().describe("ISO-8601 timestamp"),
  notes: z.string().optional().describe("Approval notes")
});

export const PublishIterationSchema = z.object({
  fileId: z.string().min(1).describe("Figma file ID"),
  pageId: z.string().min(1).describe("Page ID to publish"),
  approval: ApprovalSchema.describe("Human approval details")
});

export type PublishIterationInput = z.infer<typeof PublishIterationSchema>;
