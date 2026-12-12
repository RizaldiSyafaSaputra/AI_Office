import {
  BaseAgent,
  type AgentExecutionHooks,
  type ProviderRegistry,
  type TokenBudgetGuard,
} from '@office/ai-core';
import type { AgentProfile } from '@office/contracts';
import {
  TaskPlanBreakdownSchema,
  type TaskPlanBreakdown,
} from '@office/contracts';
import { getStaffProfile } from '../config/staff.registry';

export interface ActiveSpecialistDescriptor {
  id: string;
  displayName: string;
  roleTitle: string;
  division: string;
}

/**
 * Aria — Manager / Tech Lead AI.
 * Membaca Project Memory + Repo-Map ringkas secara read-only, lalu menyusun
 * rencana kerja terstruktur (2-4 sub-task hemat token) sebelum disetujui Boss.
 */
export class AriaManagerAgent extends BaseAgent {
  constructor(providers: ProviderRegistry, profileOverride?: AgentProfile) {
    super(profileOverride ?? getStaffProfile('manager'), providers);
  }

  protected getRoleInstructions(): string {
    return [
      'Tugas Anda adalah menganalisis instruksi Boss dan menyusun rencana kerja teknis yang SANGAT RINGKAS dan presisi.',
      'Aturan pembagian tim spesialis:',
      '- researcher (Rian): riset dokumentasi library, analisis alur kode lama, atau penulisan dokumentasi.',
      '- frontend (Fira): komponen UI React/Next.js, styling Tailwind, chart, form, modal, state tampilan.',
      '- backend (Bima): API route, controller, query database/Supabase, validasi, serta verifikasi tsc/build.',
      'Aturan ketat hemat token:',
      '- Buat maksimal 2 sampai 4 langkah saja yang benar-benar diperlukan (jangan berlebihan).',
      '- Pilih targetFiles spesifik dari Peta Struktur Repo yang diberikan (jika file baru, tuliskan path usulannya).',
      '- Gunakan Bahasa Indonesia yang jelas dan ringkas untuk summary & title.',
    ].join('\n');
  }

  async createPlan(params: {
    projectName: string;
    instruction: string;
    projectMemory?: string;
    repoMapSnippet?: string;
    activeSpecialists?: ActiveSpecialistDescriptor[];
    budgetGuard?: TokenBudgetGuard;
    hooks?: AgentExecutionHooks;
  }): Promise<{
    plan: TaskPlanBreakdown;
    inputTokens: number;
    outputTokens: number;
  }> {
    const teamBlock =
      params.activeSpecialists && params.activeSpecialists.length > 0
        ? [
            'Daftar Tim Spesialis Aktif yang boleh Anda beri sub-task (gunakan nilai `id` pada field assignedAgent):',
            ...params.activeSpecialists.map(
              (s) => `- ${s.id} (${s.displayName} — ${s.roleTitle} [${s.division}])`,
            ),
          ].join('\n')
        : '';

    const userPrompt = [
      `Project: ${params.projectName}`,
      `Instruksi Boss: ${params.instruction}`,
      teamBlock,
      'Susun TaskPlanBreakdown JSON yang langsung bisa dieksekusi tim spesialis.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { object, inputTokens, outputTokens } = await this.runStructured(
      {
        userPrompt,
        projectMemory: params.projectMemory,
        repoMapSnippet: params.repoMapSnippet,
        budgetGuard: params.budgetGuard,
        hooks: params.hooks,
      },
      TaskPlanBreakdownSchema,
    );

    return {
      plan: object,
      inputTokens,
      outputTokens,
    };
  }
}
