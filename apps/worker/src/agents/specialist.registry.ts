import type { BaseAgent, ProviderRegistry } from '@office/ai-core';
import type { AgentProfile } from '@office/contracts';
import type { OfficeCharacterRow } from '@office/database';
import { getStaffProfile } from '../config/staff.registry';
import { BimaBackendAgent } from './backend.agent';
import { DynamicSpecialistAgent } from './dynamic.agent';
import { FiraFrontendAgent } from './frontend.agent';
import { RianResearcherAgent } from './researcher.agent';

/**
 * Factory terpusat untuk memanggil spesialis berdasarkan `assigned_agent`.
 * Mendukung override profil & model dari Supabase Settings (`office_characters`)
 * serta NPC yang diaktifkan sebagai AI Worker.
 */
export function createSpecialistAgent(
  agentId: string,
  providers: ProviderRegistry,
  dbOverride?: OfficeCharacterRow,
): BaseAgent {
  if (dbOverride && dbOverride.provider_id && dbOverride.model_id !== 'npc-ambient') {
    const baseCore =
      agentId === 'researcher' || agentId === 'frontend' || agentId === 'backend'
        ? getStaffProfile(agentId)
        : null;

    const mergedProfile: AgentProfile = {
      id: dbOverride.id,
      displayName: dbOverride.display_name,
      roleTitle: dbOverride.role_title,
      accentColor: dbOverride.accent_color,
      avatarEmoji: dbOverride.avatar_emoji,
      provider: dbOverride.provider_id,
      model: dbOverride.model_id,
      temperature: baseCore?.temperature ?? 0.2,
      maxSteps: baseCore?.maxSteps ?? 8,
      allowedMcpServers: baseCore?.allowedMcpServers ?? ['context7'],
      externalTools: baseCore?.externalTools ?? ['surgical_read', 'surgical_edit'],
      deskTile: baseCore?.deskTile ?? { x: 10, y: 12 },
      loungeTile: baseCore?.loungeTile ?? { x: 4, y: 4 },
    };

    return new DynamicSpecialistAgent(
      mergedProfile,
      providers,
      dbOverride.division,
      dbOverride.system_prompt_hint,
    );
  }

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
