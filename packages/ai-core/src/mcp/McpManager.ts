import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { jsonSchema, type Tool, type ToolSet } from 'ai';

export interface McpServerConfig {
  command: string;
  args: string[];
  enabled?: boolean;
  env?: Record<string, string>;
}

interface ConnectedMcpServer {
  client: Client;
  transport: StdioClientTransport;
}

const MAX_MCP_RESULT_CHARS = 4500;

/**
 * Pengelola koneksi MCP (Context7, Serena LSP, dll) secara lazy & hemat token.
 * Otomatis mengubah tool MCP menjadi Vercel AI SDK v5 ToolSet dengan graceful fallback
 * agar Worker tidak pernah crash jika server MCP sedang offline/gagal start.
 */
export class McpManager {
  private readonly configs = new Map<string, McpServerConfig>();
  private readonly connections = new Map<string, ConnectedMcpServer>();

  registerServer(name: string, config: McpServerConfig): void {
    if (config.enabled !== false) {
      this.configs.set(name, config);
    }
  }

  listEnabledServers(): string[] {
    return Array.from(this.configs.keys());
  }

  async getToolsForServers(
    serverNames: string[],
    options?: {
      onToolActivity?: (bubbleText: string) => Promise<void> | void;
    },
  ): Promise<ToolSet> {
    const tools: ToolSet = {};

    for (const serverName of serverNames) {
      if (!this.configs.has(serverName)) continue;

      try {
        const conn = await this.ensureConnected(serverName);
        if (!conn) continue;

        const listed = await conn.client.listTools();
        for (const mcpTool of listed.tools) {
          const safeToolKey = `mcp_${serverName}_${mcpTool.name}`.replace(
            /[^a-zA-Z0-9_-]/g,
            '_',
          );

          tools[safeToolKey] = {
            description: `[MCP:${serverName}] ${mcpTool.description ?? mcpTool.name}`,
            inputSchema: jsonSchema(
              (mcpTool.inputSchema as Record<string, unknown>) ?? {
                type: 'object',
                properties: {},
              },
            ),
            execute: async (args: Record<string, unknown>) => {
              await options?.onToolActivity?.(
                `🔌 MCP ${serverName}: ${mcpTool.name}...`,
              );
              const res = await conn.client.callTool({
                name: mcpTool.name,
                arguments: args,
              });

              const contentItems = Array.isArray(res.content)
                ? res.content
                : [];
              const textParts = contentItems
                .map((item) => {
                  if (
                    item &&
                    typeof item === 'object' &&
                    'type' in item &&
                    item.type === 'text' &&
                    'text' in item &&
                    typeof item.text === 'string'
                  ) {
                    return item.text;
                  }
                  return JSON.stringify(item);
                })
                .join('\n');

              return textParts.length > MAX_MCP_RESULT_CHARS
                ? `${textParts.slice(0, MAX_MCP_RESULT_CHARS)}\n...[dipotong demi hemat token]`
                : textParts;
            },
          } as Tool;
        }
      } catch (err) {
        console.warn(
          `[McpManager] Lewati server MCP '${serverName}' (${err instanceof Error ? err.message : String(err)}).`,
        );
      }
    }

    return tools;
  }

  async closeAll(): Promise<void> {
    for (const [name, conn] of this.connections.entries()) {
      try {
        await conn.client.close();
      } catch (err) {
        console.warn(`[McpManager] Gagal menutup '${name}':`, err);
      }
    }
    this.connections.clear();
  }

  private async ensureConnected(
    serverName: string,
  ): Promise<ConnectedMcpServer | null> {
    const existing = this.connections.get(serverName);
    if (existing) return existing;

    const cfg = this.configs.get(serverName);
    if (!cfg) return null;

    const resolvedCmd =
      process.platform === 'win32' && cfg.command === 'npx'
        ? 'npx.cmd'
        : cfg.command;

    const transport = new StdioClientTransport({
      command: resolvedCmd,
      args: cfg.args,
      env: cfg.env
        ? ({ ...process.env, ...cfg.env } as Record<string, string>)
        : undefined,
    });

    const client = new Client(
      { name: 'ai-pixel-office-worker', version: '0.1.0' },
      { capabilities: {} },
    );

    await Promise.race([
      client.connect(transport),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error(`Timeout koneksi MCP '${serverName}' (15s)`)),
          15_000,
        ),
      ),
    ]);

    const connected: ConnectedMcpServer = { client, transport };
    this.connections.set(serverName, connected);
    console.log(`[McpManager] 🔌 Terhubung ke server MCP '${serverName}'.`);
    return connected;
  }
}
