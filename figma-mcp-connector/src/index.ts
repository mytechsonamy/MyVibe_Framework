#!/usr/bin/env node

/**
 * Figma MCP Connector
 *
 * A deterministic, auditable, human-in-the-loop Figma integration
 * for the MyVibe Framework.
 *
 * Design Principles (Non-Negotiable):
 * 1. No autonomous creativity - all actions are driven by upstream artifacts
 * 2. Deterministic API usage - idempotent where possible
 * 3. Human approval required before finalization
 * 4. All actions logged as design artifacts
 * 5. Reversible operations (new files, new pages, versioned frames)
 *
 * This connector is NOT a creative agent. It is a mechanical execution layer
 * that translates approved design intents into Figma operations and extracts
 * structured information from existing designs.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from "@modelcontextprotocol/sdk/types.js";

import { FigmaService } from "./services/figma-service.js";
import {
  CreateFileSchema,
  CreatePageSchema,
  GenerateFramesSchema,
  ApplyTokensSchema,
  ExtractBaselineSchema,
  DetectDriftSchema,
  PublishIterationSchema
} from "./schemas/index.js";

// ============================================================================
// TOOL DEFINITIONS - Exactly as specified in tool contracts
// ============================================================================

const tools: Tool[] = [
  // 1. figma_create_file
  {
    name: "figma_create_file",
    description: "Create a new Figma file for a project or iteration. Returns file ID and URL. This operation is additive and reversible.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: {
          type: "string",
          format: "uuid",
          description: "Project UUID"
        },
        name: {
          type: "string",
          description: "Figma file name (e.g., 'MyVibe SaaS Dashboard')"
        },
        teamId: {
          type: "string",
          description: "Figma team ID"
        },
        purpose: {
          type: "string",
          enum: ["greenfield", "brownfield"],
          description: "greenfield for new projects, brownfield for existing UI analysis"
        },
        metadata: {
          type: "object",
          properties: {
            iteration: { type: "number" },
            createdBy: { type: "string" }
          },
          description: "Optional metadata"
        }
      },
      required: ["projectId", "name", "teamId", "purpose"]
    }
  },

  // 2. figma_create_page
  {
    name: "figma_create_page",
    description: "Create a page inside an existing Figma file. Pages are versioned containers for design iterations.",
    inputSchema: {
      type: "object",
      properties: {
        fileId: {
          type: "string",
          description: "Figma file ID"
        },
        pageName: {
          type: "string",
          description: "Page name (e.g., 'Iteration 1 - Draft')"
        },
        pageType: {
          type: "string",
          enum: ["draft", "baseline", "approved"],
          description: "Page type for workflow tracking"
        }
      },
      required: ["fileId", "pageName", "pageType"]
    }
  },

  // 3. figma_generate_frames
  {
    name: "figma_generate_frames",
    description: "Generate frames based on an approved Design Brief. Frames are created deterministically based on device type and layout specifications.",
    inputSchema: {
      type: "object",
      properties: {
        fileId: {
          type: "string",
          description: "Figma file ID"
        },
        pageId: {
          type: "string",
          description: "Page ID to add frames to"
        },
        frames: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "Frame name (e.g., 'Dashboard')" },
              device: { type: "string", enum: ["desktop", "mobile", "tablet"] },
              layout: { type: "string", enum: ["auto", "manual"], default: "auto" },
              grid: { type: "string", enum: ["12-col", "8-col", "4-col", "none"] }
            },
            required: ["name", "device"]
          },
          description: "Frame definitions"
        }
      },
      required: ["fileId", "pageId", "frames"]
    }
  },

  // 4. figma_apply_design_tokens
  {
    name: "figma_apply_design_tokens",
    description: "Apply approved design tokens (colors, typography, spacing) to a Figma file. Tokens must be pre-approved before application.",
    inputSchema: {
      type: "object",
      properties: {
        fileId: {
          type: "string",
          description: "Figma file ID"
        },
        tokens: {
          type: "object",
          properties: {
            colors: {
              type: "object",
              description: "Color tokens (e.g., { primary: '#1F3A8A', secondary: '#64748B' })"
            },
            typography: {
              type: "object",
              properties: {
                fontFamily: { type: "string" },
                scale: { type: "string" }
              },
              description: "Typography tokens"
            },
            spacing: {
              type: "object",
              description: "Spacing tokens"
            },
            shadows: {
              type: "object",
              description: "Shadow tokens"
            },
            borderRadius: {
              type: "object",
              description: "Border radius tokens"
            }
          },
          description: "Design tokens to apply"
        }
      },
      required: ["fileId", "tokens"]
    }
  },

  // 5. figma_extract_ui_baseline
  {
    name: "figma_extract_ui_baseline",
    description: "Extract structure from an existing Figma file for brownfield analysis. This is a read-only operation that creates a snapshot of the current design state.",
    inputSchema: {
      type: "object",
      properties: {
        fileId: {
          type: "string",
          description: "Figma file ID to analyze"
        },
        include: {
          type: "array",
          items: {
            type: "string",
            enum: ["pages", "frames", "components", "styles"]
          },
          description: "What to include in extraction"
        },
        depth: {
          type: "string",
          enum: ["summary", "detailed"],
          default: "summary",
          description: "Extraction depth - summary for quick overview, detailed for full analysis"
        }
      },
      required: ["fileId", "include"]
    }
  },

  // 6. figma_detect_design_drift
  {
    name: "figma_detect_design_drift",
    description: "Identify inconsistencies and drift relative to a baseline. Returns a drift score (0-1) and specific findings for review.",
    inputSchema: {
      type: "object",
      properties: {
        baselineId: {
          type: "string",
          description: "Baseline artifact ID from figma_extract_ui_baseline"
        },
        fileId: {
          type: "string",
          description: "Current Figma file ID to compare against baseline"
        }
      },
      required: ["baselineId", "fileId"]
    }
  },

  // 7. figma_publish_iteration
  {
    name: "figma_publish_iteration",
    description: "Mark a page or frame set as approved after human review. REQUIRES human approval - this is the governance gate for design artifacts.",
    inputSchema: {
      type: "object",
      properties: {
        fileId: {
          type: "string",
          description: "Figma file ID"
        },
        pageId: {
          type: "string",
          description: "Page ID to mark as approved"
        },
        approval: {
          type: "object",
          properties: {
            approvedBy: {
              type: "string",
              description: "Human approver ID (required)"
            },
            timestamp: {
              type: "string",
              description: "ISO-8601 timestamp of approval"
            },
            notes: {
              type: "string",
              description: "Optional approval notes"
            }
          },
          required: ["approvedBy", "timestamp"],
          description: "Human approval details"
        }
      },
      required: ["fileId", "pageId", "approval"]
    }
  }
];

// ============================================================================
// SERVER SETUP
// ============================================================================

const figmaService = new FigmaService();

const server = new Server(
  {
    name: "figma-mcp-connector",
    version: "1.0.0"
  },
  {
    capabilities: {
      tools: {}
    }
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // ======================================================================
      // 1. figma_create_file
      // ======================================================================
      case "figma_create_file": {
        const input = CreateFileSchema.parse(args);
        const result = figmaService.createFile(
          input.projectId,
          input.name,
          input.teamId,
          input.purpose,
          input.metadata
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              fileId: result.fileId,
              url: result.url,
              status: result.status
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 2. figma_create_page
      // ======================================================================
      case "figma_create_page": {
        const input = CreatePageSchema.parse(args);
        const result = figmaService.createPage(
          input.fileId,
          input.pageName,
          input.pageType
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "File not found", fileId: input.fileId }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              pageId: result.pageId,
              status: result.status
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 3. figma_generate_frames
      // ======================================================================
      case "figma_generate_frames": {
        const input = GenerateFramesSchema.parse(args);
        const result = figmaService.generateFrames(
          input.fileId,
          input.pageId,
          input.frames
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "File or page not found" }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              createdFrames: result.createdFrames
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 4. figma_apply_design_tokens
      // ======================================================================
      case "figma_apply_design_tokens": {
        const input = ApplyTokensSchema.parse(args);
        const result = figmaService.applyDesignTokens(
          input.fileId,
          input.tokens
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "File not found" }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              status: result.status,
              affectedNodes: result.affectedNodes
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 5. figma_extract_ui_baseline
      // ======================================================================
      case "figma_extract_ui_baseline": {
        const input = ExtractBaselineSchema.parse(args);
        const result = figmaService.extractUIBaseline(
          input.fileId,
          input.include,
          input.depth
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "File not found" }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              pages: result.pages,
              frames: result.frames,
              components: result.components,
              styles: result.styles,
              issues: result.issues
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 6. figma_detect_design_drift
      // ======================================================================
      case "figma_detect_design_drift": {
        const input = DetectDriftSchema.parse(args);
        const result = figmaService.detectDesignDrift(
          input.baselineId,
          input.fileId
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "Baseline or file not found" }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              driftScore: result.driftScore,
              findings: result.findings
            }, null, 2)
          }]
        };
      }

      // ======================================================================
      // 7. figma_publish_iteration
      // ======================================================================
      case "figma_publish_iteration": {
        const input = PublishIterationSchema.parse(args);
        const result = figmaService.publishIteration(
          input.fileId,
          input.pageId,
          input.approval
        );

        if (!result) {
          return {
            content: [{ type: "text", text: JSON.stringify({ error: "File or page not found" }) }],
            isError: true
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              status: result.status,
              locked: result.locked
            }, null, 2)
          }]
        };
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true
        };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${message}` }],
      isError: true
    };
  }
});

// ============================================================================
// START SERVER
// ============================================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Figma MCP Connector running on stdio");
  console.error("Design is accelerated — not automated.");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
