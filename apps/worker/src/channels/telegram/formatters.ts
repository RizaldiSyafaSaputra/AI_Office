import type { ChannelNotificationPayload } from '../channel.interface';

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatTaskNotificationHtml(
  payload: ChannelNotificationPayload,
): string {
  const { task, project, steps, headline, extraNotes } = payload;

  const lines: string[] = [
    `<b>${escapeHtml(headline)}</b>`,
    '',
    `📁 <b>Project:</b> ${escapeHtml(project.name)}`,
    `📌 <b>Status:</b> <code>${escapeHtml(task.status)}</code>`,
    `🌐 <b>Sumber:</b> <code>${escapeHtml(task.origin_channel.toUpperCase())}</code>`,
  ];

  if (task.git_branch) {
    lines.push(`🌿 <b>Branch AI:</b> <code>${escapeHtml(task.git_branch)}</code>`);
  }

  lines.push('', `💬 <b>Instruksi:</b>\n${escapeHtml(task.prompt.slice(0, 450))}`);

  if (steps && steps.length > 0) {
    lines.push('', '<b>Pembagian Sub-Task Tim AI:</b>');
    for (const s of steps) {
      const icon =
        s.status === 'DONE'
          ? '✅'
          : s.status === 'RUNNING'
            ? '⏳'
            : s.status === 'FAILED'
              ? '❌'
              : '▫️';
      lines.push(
        `${icon} #${s.step_order} <code>@${escapeHtml(s.assigned_agent)}</code> — ${escapeHtml(s.title)}`,
      );
    }
  }

  const totalTokens = task.total_input_tokens + task.total_output_tokens;
  if (totalTokens > 0) {
    lines.push(
      '',
      `🪙 <b>Token Terpakai:</b> <code>${totalTokens.toLocaleString()}</code> (Cached: <code>${task.total_cached_tokens.toLocaleString()}</code>)`,
    );
  }

  if (extraNotes) {
    lines.push('', `<i>${escapeHtml(extraNotes.slice(0, 500))}</i>`);
  }

  return lines.join('\n');
}
