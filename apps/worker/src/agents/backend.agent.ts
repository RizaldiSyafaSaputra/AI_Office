import { BaseAgent, type ProviderRegistry } from '@office/ai-core';
import { getStaffProfile } from '../config/staff.registry';

export class BimaBackendAgent extends BaseAgent {
  constructor(providers: ProviderRegistry) {
    super(getStaffProfile('backend'), providers);
  }

  protected getRoleInstructions(): string {
    return [
      'Anda adalah Bima (Backend & System Verification Specialist).',
      'Tugas utama Anda:',
      '- Implementasikan logika fungsi, API, validasi, atau utilitas TypeScript dengan `read_file_lines`, `replace_code_block`, atau `write_file`.',
      '- Jika sub-task melibatkan verifikasi/build, jalankan `run_safe_check` (misal `npm run typecheck` atau `npx tsc --noEmit`). Jika ada error, perbaiki langsung lalu verifikasi ulang.',
      '- Akhiri dengan laporan singkat (maks 4 baris) tentang perubahan kode dan status verifikasi.',
    ].join('\n');
  }
}
