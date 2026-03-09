/**
 * MCP Client for CLI
 *
 * Connects to MyVibe MCP servers via stdio transport.
 * Adapted from myvibe-ui/src/lib/mcp/client.ts for CLI usage.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve framework root (myvibe-cli/dist/mcp/ → MyVibe_Framework/)
const FRAMEWORK_ROOT = path.resolve(__dirname, "..", "..", "..");

const MCP_SERVERS = {
  "project-state": {
    command: "node",
    args: ["dist/index.js"],
    cwd: path.join(FRAMEWORK_ROOT, "project-state-mcp-server"),
  },
  "sdlc-orchestrator": {
    command: "node",
    args: ["dist/index.js"],
    cwd: path.join(FRAMEWORK_ROOT, "sdlc-orchestrator-mcp-server"),
  },
  "ai-gateway": {
    command: "node",
    args: ["dist/index.js"],
    cwd: path.join(FRAMEWORK_ROOT, "ai-gateway-mcp-server"),
  },
  "dev-tools": {
    command: "node",
    args: ["dist/index.js"],
    cwd: path.join(FRAMEWORK_ROOT, "dev-tools-mcp-server"),
  },
} as const;

export type MCPServerName = keyof typeof MCP_SERVERS;

const clientPool: Map<MCPServerName, Client> = new Map();

export async function getMCPClient(serverName: MCPServerName): Promise<Client> {
  const existing = clientPool.get(serverName);
  if (existing) return existing;

  const config = MCP_SERVERS[serverName];

  const transport = new StdioClientTransport({
    command: config.command,
    args: [...config.args],
    cwd: config.cwd,
  });

  const client = new Client({
    name: "myvibe-cli",
    version: "1.0.0",
  });

  await client.connect(transport);
  clientPool.set(serverName, client);
  return client;
}

const DEFAULT_TIMEOUT_MS = 60000;

export async function callMCPTool<T = unknown>(
  serverName: MCPServerName,
  toolName: string,
  args: Record<string, unknown>,
  options?: { timeout?: number }
): Promise<T> {
  const client = await getMCPClient(serverName);
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT_MS;

  const resultPromise = client.callTool({ name: toolName, arguments: args });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`MCP call ${toolName} timed out after ${timeout}ms`)), timeout);
  });

  const result = await Promise.race([resultPromise, timeoutPromise]);

  const content = result.content as Array<{ type: string; text?: string }>;
  if (content && content.length > 0 && content[0].text) {
    return JSON.parse(content[0].text) as T;
  }

  return result as T;
}

export async function closeAllClients(): Promise<void> {
  for (const [name, client] of clientPool) {
    try {
      await client.close();
    } catch {
      // ignore cleanup errors
    }
    clientPool.delete(name);
  }
}
