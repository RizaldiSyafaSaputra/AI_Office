import type { ProjectRow } from '@office/database';
import { InlineKeyboard } from 'grammy';

export function buildProjectPickerKeyboard(
  projects: ProjectRow[],
  activeProjectId: string | null,
): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const project of projects) {
    const marker = project.id === activeProjectId ? '🟢 ' : '📁 ';
    kb.text(`${marker}${project.name}`, `proj:${project.id}`).row();
  }
  return kb;
}

export function buildPlanApprovalKeyboard(taskId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text('✅ Jalankan Plan', `approve:${taskId}`)
    .text('✏️ Revisi', `revise:${taskId}`)
    .row()
    .text('❌ Batalkan Tugas', `cancel:${taskId}`);
}

export function buildBranchDecisionKeyboard(taskId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text('🔀 Merge ke Branch Utama', `merge:${taskId}`)
    .row()
    .text('⏪ Rollback & Hapus Branch AI', `rollback:${taskId}`);
}
