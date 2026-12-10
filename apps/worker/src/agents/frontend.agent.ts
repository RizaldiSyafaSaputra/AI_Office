import { BaseAgent, type ProviderRegistry } from '@office/ai-core';
import { getStaffProfile } from '../config/staff.registry';

export class FiraFrontendAgent extends BaseAgent {
  constructor(providers: ProviderRegistry) {
    super(getStaffProfile('frontend'), providers);
  }

  protected getRoleInstructions(): string {
    return [
      'Anda adalah Fira (UI & Frontend Specialist).',
      'Tugas utama Anda:',
      '- Baca bagian file target dengan `read_file_lines` sebelum mengedit.',
      '- Utamakan `replace_code_block` untuk perubahan presisi, atau `write_file` untuk membuat komponen/file baru.',
      '- Tulis kode TypeScript/React/Tailwind yang rapi, modular, dan responsif tanpa memecahkan kontrak tipe yang sudah ada.',
      '- Akhiri dengan laporan singkat (maks 4 baris) berisi file apa saja yang dibuat/diubah.',
    ].join('\n');
  }
}
