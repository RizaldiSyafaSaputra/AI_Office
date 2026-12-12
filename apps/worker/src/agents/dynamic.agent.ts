import { BaseAgent, type ProviderRegistry } from '@office/ai-core';
import type { AgentProfile } from '@office/contracts';

/**
 * Spesialis dinamis untuk karakter AI yang dikonfigurasi dari Web Settings
 * (termasuk NPC seperti Nadia QA, Dika DevOps, Kiki UI/UX yang diaktifkan sebagai AI Worker).
 */
export class DynamicSpecialistAgent extends BaseAgent {
  constructor(
    profile: AgentProfile,
    providers: ProviderRegistry,
    private readonly division: string,
    private readonly customHint?: string | null,
  ) {
    super(profile, providers);
  }

  protected getRoleInstructions(): string {
    return [
      `Anda adalah ${this.profile.displayName} (${this.profile.roleTitle} — Divisi ${this.division}).`,
      this.customHint?.trim()
        ? `Fokus Khusus: ${this.customHint.trim()}`
        : 'Tugas Anda adalah membantu mengeksekusi sub-task sesuai keahlian bidang Anda secara presisi dan hemat token.',
      'Gunakan tool workspace yang tersedia (`get_repo_map`, `read_file_lines`, `replace_code_block`, `write_file`, `run_safe_check`) seperlunya.',
      'Akhiri dengan ringkasan singkat (maks 4 baris) dalam Bahasa Indonesia.',
    ].join('\n');
  }
}
