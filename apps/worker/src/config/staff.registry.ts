import { DEFAULT_OFFICE_STAFF, type AgentProfile } from '@office/contracts';

/**
 * Daftar aktif karyawan AI di kantor.
 * Untuk mengganti model ke provider lain (misal OpenAI / Claude) atau menambah karyawan ke-5,
 * cukup ubah konfigurasi di file ini.
 */
export const ACTIVE_OFFICE_STAFF: AgentProfile[] = DEFAULT_OFFICE_STAFF.map(
  (agent) => ({ ...agent }),
);
