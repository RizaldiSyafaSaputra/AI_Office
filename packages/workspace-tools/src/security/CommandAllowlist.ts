const ALLOWED_COMMAND_PREFIXES = [
  'npx tsc',
  'npm run typecheck',
  'npm run lint',
  'npm run build',
  'npm test',
  'npx eslint',
  'npx vitest',
  'npx jest',
] as const;

const FORBIDDEN_TOKENS = ['&&', '||', ';', '|', '`', '$(', 'rm ', 'del ', 'rmdir'];

export function assertSafeVerificationCommand(command: string): string {
  const trimmed = command.trim();

  for (const token of FORBIDDEN_TOKENS) {
    if (trimmed.includes(token)) {
      throw new Error(
        `Perintah ditolak: mengandung operator/token terlarang ('${token}').`,
      );
    }
  }

  const allowed = ALLOWED_COMMAND_PREFIXES.some((prefix) =>
    trimmed.toLowerCase().startsWith(prefix),
  );

  if (!allowed) {
    throw new Error(
      `Perintah '${trimmed}' tidak termasuk dalam daftar allowlist verifikasi aman.`,
    );
  }

  return trimmed;
}
