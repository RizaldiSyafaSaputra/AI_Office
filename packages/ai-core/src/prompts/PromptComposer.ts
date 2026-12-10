import type { AgentProfile } from '@office/contracts';

export interface ComposePromptInput {
  agent: AgentProfile;
  roleInstructions: string;
  projectMemory?: string;
  repoMapSnippet?: string;
}

export function composeAgentSystemPrompt(input: ComposePromptInput): string {
  const sections: string[] = [
    `Anda adalah ${input.agent.displayName}, berperan sebagai ${input.agent.roleTitle} di tim AI Pixel Office.`,
    `PRINSIP HEMAT TOKEN & PRESISI:\n- Jangan pernah membaca seluruh file besar jika hanya membutuhkan sebagian baris atau satu fungsi.\n- Selalu utamakan kualitas TypeScript ketat, modularitas, dan keamanan kode.`,
    `INSTRUKSI SPESIALIS:\n${input.roleInstructions.trim()}`,
  ];

  if (input.projectMemory?.trim()) {
    sections.push(
      `CATATAN ARSITEKTUR PROJECT (PROJECT MEMORY):\n${input.projectMemory.trim()}`,
    );
  }

  if (input.repoMapSnippet?.trim()) {
    sections.push(`PETA STRUKTUR REPO RINGKAS:\n${input.repoMapSnippet.trim()}`);
  }

  return sections.join('\n\n---\n\n');
}
