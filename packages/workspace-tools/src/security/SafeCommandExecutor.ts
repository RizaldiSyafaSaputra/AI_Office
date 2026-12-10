import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { assertSafeVerificationCommand } from './CommandAllowlist';
import { PathSandbox } from './PathSandbox';

const execAsync = promisify(exec);

export interface CommandExecutionResult {
  command: string;
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * Menjalankan perintah verifikasi allowlist (tsc, eslint, build, test)
 * di dalam direktori project yang dikunci PathSandbox dengan batas timeout aman.
 */
export class SafeCommandExecutor {
  constructor(
    private readonly sandbox: PathSandbox,
    private readonly timeoutMs = 90_000,
  ) {}

  async runVerification(rawCommand: string): Promise<CommandExecutionResult> {
    const safeCmd = assertSafeVerificationCommand(rawCommand);

    try {
      const { stdout, stderr } = await execAsync(safeCmd, {
        cwd: this.sandbox.rootPath,
        timeout: this.timeoutMs,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024,
      });

      return {
        command: safeCmd,
        ok: true,
        exitCode: 0,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      };
    } catch (err) {
      const execErr = err as {
        code?: number;
        stdout?: string;
        stderr?: string;
        message?: string;
      };

      return {
        command: safeCmd,
        ok: false,
        exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
        stdout: (execErr.stdout ?? '').trim(),
        stderr: (execErr.stderr ?? execErr.message ?? '').trim(),
      };
    }
  }
}
