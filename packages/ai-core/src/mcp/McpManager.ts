export interface McpServerConfig {
  command: string;
  args: string[];
  enabled?: boolean;
  env?: Record<string, string>;
}

/**
 * Kerangka pengelola lifecycle server MCP (Context7, Serena LSP, dll).
 * Siap diaktifkan penuh pada Phase 3 tanpa mengubah antarmuka BaseAgent.
 */
export class McpManager {
  private readonly servers = new Map<string, McpServerConfig>();

  registerServer(name: string, config: McpServerConfig): void {
    if (config.enabled !== false) {
      this.servers.set(name, config);
    }
  }

  listEnabledServers(): string[] {
    return Array.from(this.servers.keys());
  }
}
