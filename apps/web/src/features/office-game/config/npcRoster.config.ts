import type { AgentProfile } from '@office/contracts';

export type FloorNumber = 1 | 2 | 3;

export interface NpcCharacterProfile extends AgentProfile {
  isNpc: true;
  homeFloor: FloorNumber;
  division: string;
}

function makeNpc(
  id: string,
  displayName: string,
  roleTitle: string,
  division: string,
  accentColor: string,
  avatarEmoji: string,
  homeFloor: FloorNumber,
  deskTile: { x: number; y: number },
  loungeTile: { x: number; y: number },
): NpcCharacterProfile {
  return {
    id,
    displayName,
    roleTitle,
    division,
    accentColor,
    avatarEmoji,
    provider: 'google',
    model: 'npc-ambient',
    temperature: 0,
    maxSteps: 1,
    allowedMcpServers: [],
    externalTools: [],
    deskTile,
    loungeTile,
    isNpc: true,
    homeFloor,
  };
}

/**
 * 6 NPC Divisi Software Engineering (Lantai 1) + 10 NPC Creative & Future Specialists (Lantai 2).
 * Total: 4 AI Utama + 16 NPC = 20 penghuni gedung (batas aktif maks 10 karakter per lantai).
 */
export const OFFICE_NPC_ROSTER: readonly NpcCharacterProfile[] = [
  // === LANTAI 1: 6 NPC SOFTWARE ENGINEERING ===
  makeNpc('npc_nadia', 'Nadia', 'QA & Automation (NPC)', 'Engineering', '#06b6d4', '🧪', 1, { x: 16, y: 12 }, { x: 2, y: 4 }),
  makeNpc('npc_dika', 'Dika', 'DevOps & Cloud (NPC)', 'Engineering', '#6366f1', '🐳', 1, { x: 21, y: 12 }, { x: 3, y: 4 }),
  makeNpc('npc_sari', 'Sari', 'Mobile Engineer (NPC)', 'Engineering', '#f43f5e', '📱', 1, { x: 17, y: 13 }, { x: 4, y: 4 }),
  makeNpc('npc_reza', 'Reza', 'Security Auditor (NPC)', 'Engineering', '#ef4444', '🛡️', 1, { x: 23, y: 12 }, { x: 5, y: 4 }),
  makeNpc('npc_lina', 'Lina', 'Database Eng (NPC)', 'Engineering', '#14b8a6', '🗄️', 1, { x: 11, y: 13 }, { x: 6, y: 4 }),
  makeNpc('npc_tomi', 'Tomi', 'Fullstack Dev (NPC)', 'Engineering', '#8b5cf6', '⚡', 1, { x: 4, y: 13 }, { x: 5, y: 3 }),

  // === LANTAI 2: 10 NPC CREATIVE, PRODUCT & FUTURE SPECIALISTS ===
  makeNpc('npc_kiki', 'Kiki', 'UI/UX Designer (NPC)', 'Creative', '#ec4899', '🎨', 2, { x: 3, y: 3 }, { x: 2, y: 4 }),
  makeNpc('npc_bagas', 'Bagas', '3D & Motion Artist (NPC)', 'Creative', '#a855f7', '🧊', 2, { x: 5, y: 3 }, { x: 4, y: 4 }),
  makeNpc('npc_maya', 'Maya', 'Product Manager (NPC)', 'Product', '#f59e0b', '🧭', 2, { x: 11, y: 3 }, { x: 10, y: 4 }),
  makeNpc('npc_fajar', 'Fajar', 'Data Analyst (NPC)', 'Data & AI', '#0ea5e9', '📊', 2, { x: 18, y: 3 }, { x: 19, y: 4 }),
  makeNpc('npc_putri', 'Putri', 'Copywriter & Docs (NPC)', 'Content', '#fb7185', '✍️', 2, { x: 3, y: 12 }, { x: 5, y: 13 }),
  makeNpc('npc_hendra', 'Hendra', 'Prompt Engineer (NPC)', 'Data & AI', '#38bdf8', '🧠', 2, { x: 20, y: 3 }, { x: 21, y: 4 }),
  makeNpc('npc_citra', 'Citra', 'Brand Strategist (NPC)', 'Marketing', '#d946ef', '✨', 2, { x: 10, y: 12 }, { x: 12, y: 13 }),
  makeNpc('npc_rama', 'Rama', 'Growth & SEO (NPC)', 'Marketing', '#22c55e', '📈', 2, { x: 12, y: 12 }, { x: 13, y: 13 }),
  makeNpc('npc_nisa', 'Nisa', 'Customer Success (NPC)', 'Operations', '#f97316', '💬', 2, { x: 17, y: 12 }, { x: 18, y: 13 }),
  makeNpc('npc_alif', 'Alif', 'Solutions Architect (NPC)', 'Architecture', '#2dd4bf', '🏗️', 2, { x: 19, y: 12 }, { x: 21, y: 13 }),
] as const;

export const MAX_CHARACTERS_PER_FLOOR = 10;
