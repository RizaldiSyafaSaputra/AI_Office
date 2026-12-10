import type { BaseAgent, ProviderRegistry } from '@office/ai-core';
import { BimaBackendAgent } from './backend.agent';
import { FiraFrontendAgent } from './frontend.agent';
import { RianResearcherAgent } from './researcher.agent';

/**
 * Factory terpusat untuk memanggil spesialis berdasarkan `assigned_agent`.
 * Menambah karyawan ke-5 (misal 'qa') cukup menambah 1 baris di switch ini.
 */
export function createSpecialistAgent(
  agentId: string,
  providers: ProviderRegistry,
): BaseAgent {
  switch (agentId) {
    case 'researcher':
      return new RianResearcherAgent(providers);
    case 'frontend':
      return new FiraFrontendAgent(providers);
    case 'backend':
    default:
      return new BimaBackendAgent(providers);
  }
}
