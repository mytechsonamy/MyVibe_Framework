import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';
import path from 'path';

// MCP Server configurations
const MCP_SERVERS = {
  'project-state': {
    command: 'node',
    args: ['dist/index.js'],
    cwd: path.resolve(process.cwd(), '../project-state-mcp-server'),
  },
  'sdlc-orchestrator': {
    command: 'node',
    args: ['dist/index.js'],
    cwd: path.resolve(process.cwd(), '../sdlc-orchestrator-mcp-server'),
  },
  'ai-gateway': {
    command: 'node',
    args: ['dist/index.js'],
    cwd: path.resolve(process.cwd(), '../ai-gateway-mcp-server'),
  },
  'dev-tools': {
    command: 'node',
    args: ['dist/index.js'],
    cwd: path.resolve(process.cwd(), '../dev-tools-mcp-server'),
  },
} as const;

export type MCPServerName = keyof typeof MCP_SERVERS;

// Client pool for reusing connections
const clientPool: Map<MCPServerName, Client> = new Map();

/**
 * Get or create an MCP client connection
 */
export async function getMCPClient(serverName: MCPServerName): Promise<Client> {
  // Check if we already have a connection
  const existingClient = clientPool.get(serverName);
  if (existingClient) {
    return existingClient;
  }

  const serverConfig = MCP_SERVERS[serverName];

  // Create stdio transport
  const transport = new StdioClientTransport({
    command: serverConfig.command,
    args: [...serverConfig.args], // Spread to create mutable array
    cwd: serverConfig.cwd,
  });

  // Create client
  const client = new Client({
    name: 'myvibe-ui',
    version: '1.0.0',
  });

  // Connect
  await client.connect(transport);

  // Store in pool
  clientPool.set(serverName, client);

  return client;
}

// Longer timeout for AI gateway operations (AI calls can take 2+ minutes)
const AI_GATEWAY_TIMEOUT_MS = 180000; // 3 minutes
const DEFAULT_TIMEOUT_MS = 60000; // 1 minute

/**
 * Call an MCP tool
 */
export async function callMCPTool<T = unknown>(
  serverName: MCPServerName,
  toolName: string,
  args: Record<string, unknown>,
  options?: { timeout?: number }
): Promise<T> {
  const client = await getMCPClient(serverName);

  // Use longer timeout for AI gateway operations
  const timeout = options?.timeout ??
    (serverName === 'ai-gateway' ? AI_GATEWAY_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);

  const result = await client.callTool({
    name: toolName,
    arguments: args,
  }, undefined, { timeout });

  // Parse the result - handle MCP SDK type variations
  const content = result.content as Array<{ type: string; text?: string }> | undefined;
  if (content && content.length > 0) {
    const textContent = content.find((c) => c.type === 'text');
    if (textContent && textContent.text) {
      try {
        return JSON.parse(textContent.text) as T;
      } catch {
        return textContent.text as unknown as T;
      }
    }
  }

  return result as unknown as T;
}

/**
 * List available tools from an MCP server
 */
export async function listMCPTools(serverName: MCPServerName) {
  const client = await getMCPClient(serverName);
  const tools = await client.listTools();
  return tools.tools;
}

/**
 * Close all MCP connections
 */
export async function closeAllMCPConnections() {
  for (const [name, client] of clientPool) {
    try {
      await client.close();
    } catch (error) {
      console.error(`Error closing MCP client ${name}:`, error);
    }
  }
  clientPool.clear();
}
