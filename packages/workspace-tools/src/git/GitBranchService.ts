import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PathSandbox } from '../security/PathSandbox';

const execFileAsync = promisify(execFile);

/**
 * Pengelola isolasi Git Branch otomatis (ai/task-*) menggunakan git CLI bawaan
 * tanpa ketergantungan berat, menjaga branch utama pengguna tetap 100% aman.
 */
export class GitBranchService {
  constructor(private readonly sandbox: PathSandbox) {}

  static buildTaskBranchName(taskId: string): string {
    const shortId = taskId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase();
    return `ai/task-${shortId}`;
  }

  async getCurrentBranch(): Promise<string> {
    const { stdout } = await this.runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    return stdout.trim();
  }

  async hasUncommittedChanges(): Promise<boolean> {
    const { stdout } = await this.runGit(['status', '--porcelain']);
    return stdout.trim().length > 0;
  }

  async checkoutNewTaskBranch(taskId: string): Promise<string> {
    const branchName = GitBranchService.buildTaskBranchName(taskId);
    await this.runGit(['checkout', '-b', branchName]);
    return branchName;
  }

  async commitAllTaskChanges(message: string): Promise<void> {
    const dirty = await this.hasUncommittedChanges();
    if (!dirty) return;
    await this.runGit(['add', '-A']);
    await this.runGit(['commit', '-m', message]);
  }

  async mergeTaskBranchInto(
    taskBranch: string,
    targetDefaultBranch: string,
  ): Promise<void> {
    await this.runGit(['checkout', targetDefaultBranch]);
    await this.runGit(['merge', '--no-ff', taskBranch, '-m', `Merge ${taskBranch}`]);
  }

  async rollbackTaskBranch(
    taskBranch: string,
    targetDefaultBranch: string,
  ): Promise<void> {
    await this.runGit(['checkout', targetDefaultBranch]);
    await this.runGit(['branch', '-D', taskBranch]);
  }

  private async runGit(args: string[]): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync('git', args, {
      cwd: this.sandbox.rootPath,
      windowsHide: true,
    });
  }
}
