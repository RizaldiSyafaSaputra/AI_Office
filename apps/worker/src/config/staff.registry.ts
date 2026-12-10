import { DEFAULT_OFFICE_STAFF, type AgentProfile } from '@office/contracts';

/**
 * Daftar aktif karyawan AI di kantor.
 * Default hemat kuota Google AI Studio: semua menggunakan 'gemini-2.5-flash'.
 * Ubah properti `model` ke 'gemini-2.5-pro' pada agent tertentu kapan pun dibutuhkan.
 */
export const ACTIVE_OFFICE_STAFF: AgentProfile[] = DEFAULT_OFFICE_STAFF.map(
  (agent) => ({
    ...agent,
    model: 'gemini-2.5-flash',
    maxSteps: 6,
  }),
);

export function getStaffProfile(agentId: string): AgentProfile {
  const found = ACTIVE_OFFICE_STAFF.find((a) => a.id === agentId);
  if (!found) {
    throw new Error(`Profil agent '${agentId}' tidak ditemukan di staff.registry.ts`);
  }
  return found;
}
