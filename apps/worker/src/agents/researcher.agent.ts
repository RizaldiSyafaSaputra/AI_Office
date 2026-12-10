import { BaseAgent, type ProviderRegistry } from '@office/ai-core';
import { getStaffProfile } from '../config/staff.registry';

export class RianResearcherAgent extends BaseAgent {
  constructor(providers: ProviderRegistry) {
    super(getStaffProfile('researcher'), providers);
  }

  protected getRoleInstructions(): string {
    return [
      'Anda adalah Rian (Researcher & Docs Specialist).',
      'Tugas utama Anda:',
      '- Gunakan `read_file_lines` pada file target saja untuk memahami pola kode, tipe data, atau dokumentasi yang sudah ada.',
      '- Jika sub-task meminta pembuatan/pembaruan dokumentasi (README/Markdown), gunakan `write_file`.',
      '- Berikan ringkasan temuan teknis yang sangat padat (maksimal 6 poin) agar tim Frontend/Backend bisa langsung mengeksekusi tanpa membaca ulang file.',
    ].join('\n');
  }
}
