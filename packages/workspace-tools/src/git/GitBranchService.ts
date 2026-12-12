import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PathSandbox } from '../security/PathSandbox';

const execFileAsync = promisify(execFile);

export interface PrepareBranchResult {
  isGitRepo: boolean;
  branchName: string | null;
  baseBranch: string | null;
  warning?: string;
}

/**
 * Pengelola isolasi Git Branch otomatis (ai/task-*) menggunakan git CLI bawaan.
 * Menjamin perubahan manual pengguna di VS Code tidak pernah tertimpa.
 */
export class GitBranchService {
  constructor(private readonly sandbox: PathSandbox) {}

  static buildTaskBranchName(taskId: string): string {
    const shortId = taskId
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 8)
      .toLowerCase();
    return `ai/task-${shortId}`;
  }

  async isGitRepository(): Promise<boolean> {
    try {
      const { stdout } = await this.runGit([
        'rev-parse',
        '--is-inside-work-tree',
      ]);
      return stdout.trim() === 'true';
    } catch {
      return false;
    }
  }

  async getCurrentBranch(): Promise<string> {
    const { stdout } = await this.runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    return stdout.trim();
  }

  async branchExists(branchName: string): Promise<boolean> {
    try {
      await this.runGit([
        'show-ref',
        '--verify',
        '--quiet',
        `refs/heads/${branchName}`,
      ]);
      return true;
    } catch {
      return false;
    }
  }

  async hasUncommittedChanges(): Promise<boolean> {
    const { stdout } = await this.runGit(['status', '--porcelain']);
    return stdout.trim().length > 0;
  }

  /**
   * Membuat atau masuk ke safety branch ai/task-* dengan proteksi dirty-working-tree.
   */
  async prepareTaskBranch(taskId: string): Promise<PrepareBranchResult> {
    const isRepo = await this.isGitRepository();
    if (!isRepo) {
      return {
        isGitRepo: false,
        branchName: null,
        baseBranch: null,
        warning:
          'Folder project belum diinisialisasi Git (.git tidak ditemukan). Mode auto-branch dilewati.',
      };
    }

    const currentBranch = await this.getCurrentBranch();
    const targetBranch = GitBranchService.buildTaskBranchName(taskId);

    if (currentBranch !== targetBranch) {
      const dirty = await this.hasUncommittedChanges();
      if (dirty) {
        throw new Error(
          `Git Guard: Terdeteksi perubahan manual yang belum di-commit pada branch '${currentBranch}'. Silakan commit atau stash pekerjaan manual Anda terlebih dahulu agar 100% aman.`,
        );
      }
    }

    const exists = await this.branchExists(targetBranch);
    if (exists) {
      await this.runGit(['checkout', targetBranch]);
    } else {
      await this.runGit(['checkout', '-b', targetBranch]);
    }

    return {
      isGitRepo: true,
      branchName: targetBranch,
      baseBranch: currentBranch.startsWith('ai/task-') ? null : currentBranch,
    };
  }

  async commitAllTaskChanges(message: string): Promise<boolean> {
    if (!(await this.isGitRepository())) return false;
    const dirty = await this.hasUncommittedChanges();
    if (!dirty) return false;

    await this.runGit(['add', '-A']);
    await this.runGit(['commit', '-m', message]);
    return true;
  }

  async getDiffStatSummary(baseBranch: string): Promise<string> {
    if (!(await this.isGitRepository())) {
      return 'Repositori Git belum aktif di folder ini.';
    }
    try {
      const targetBase = (await this.branchExists(baseBranch))
        ? baseBranch
        : 'HEAD~1';
      const { stdout } = await this.runGit(['diff', '--stat', targetBase]);
      return stdout.trim() || 'Tidak ada file yang dimodifikasi pada branch ini.';
    } catch {
      return 'Tidak ada perubahan diff terhadap branch utama.';
    }
  }

  /**
   * Mengambil unified git diff (baris + hijau / - merah) terhadap branch utama
   * untuk ditampilkan di Visual Code Diff Viewer Web Dashboard (0 token AI).
   */
  async getUnifiedDiffPatch(
    baseBranch: string,
    maxChars = 60_000,
  ): Promise<string | null> {
    if (!(await this.isGitRepository())) {
      return null;
    }
    try {
      const targetBase = (await this.branchExists(baseBranch))
        ? baseBranch
        : 'HEAD~1';
      const { stdout } = await this.runGit([
        'diff',
        '--no-color',
        '--unified=3',
        targetBase,
        '--',
        '.',
        ':(exclude)package-lock.json',
        ':(exclude)pnpm-lock.yaml',
        ':(exclude)yarn.lock',
      ]);
      const trimmed = stdout.trim();
      if (!trimmed) return null;
      return trimmed.length > maxChars
        ? `${trimmed.slice(0, maxChars)}\n\n... [Diff dipotong karena melebihi batas tampilan ${maxChars.toLocaleString()} karakter]`
        : trimmed;
    } catch {
      return null;
    }
  }

  async mergeTaskBranchInto(
    taskBranch: string,
    preferredDefaultBranch: string,
  ): Promise<{ mergedInto: string }> {
    if (!(await this.isGitRepository())) {
      throw new Error('Folder project ini tidak memiliki repositori Git.');
    }

    const targetBranch = await this.resolveTargetBaseBranch(
      preferredDefaultBranch,
    );

    await this.commitAllTaskChanges(`chore(ai-office): finalize ${taskBranch}`);
    await this.runGit(['checkout', targetBranch]);
    await this.runGit([
      'merge',
      '--no-ff',
      taskBranch,
      '-m',
      `Merge AI Office branch ${taskBranch}`,
    ]);
    await this.runGit(['branch', '-d', taskBranch]);

    return { mergedInto: targetBranch };
  }

  async rollbackTaskBranch(
    taskBranch: string,
    preferredDefaultBranch: string,
  ): Promise<{ returnedTo: string }> {
    if (!(await this.isGitRepository())) {
      return { returnedTo: preferredDefaultBranch };
    }

    const current = await this.getCurrentBranch();
    if (current === taskBranch && taskBranch.startsWith('ai/task-')) {
      // Bersihkan perubahan belum di-commit hanya jika kita berada di branch AI
      await this.runGit(['reset', '--hard', 'HEAD']);
      await this.runGit(['clean', '-fd']);
    }

    const targetBranch = await this.resolveTargetBaseBranch(
      preferredDefaultBranch,
    );
    await this.runGit(['checkout', targetBranch]);

    if (await this.branchExists(taskBranch)) {
      await this.runGit(['branch', '-D', taskBranch]);
    }

    return { returnedTo: targetBranch };
  }

  private async resolveTargetBaseBranch(preferred: string): Promise<string> {
    if (await this.branchExists(preferred)) return preferred;
    if (await this.branchExists('main')) return 'main';
    if (await this.branchExists('master')) return 'master';
    throw new Error(
      `Branch utama '${preferred}' (maupun main/master) tidak ditemukan di repositori Git lokal.`,
    );
  }

  private async runGit(
    args: string[],
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync('git', args, {
      cwd: this.sandbox.rootPath,
      windowsHide: true,
    });
  }
}
