import fs from 'node:fs/promises';
import path from 'node:path';
import { PathSandbox } from '../security/PathSandbox';

/**
 * Alat baca & edit file presisi (per-baris dan search-replace blok spesifik)
 * untuk menghemat ribuan token input/output dibanding menulis ulang 1 file utuh.
 */
export class SurgicalEditor {
  constructor(private readonly sandbox: PathSandbox) {}

  async readLineRange(
    targetPath: string,
    startLine = 1,
    endLine = 120,
  ): Promise<{ totalLines: number; snippet: string }> {
    const safePath = this.sandbox.resolveSafePath(targetPath);
    const raw = await fs.readFile(safePath, 'utf8');
    const allLines = raw.split(/\r?\n/);

    const clampedStart = Math.max(1, startLine);
    const clampedEnd = Math.min(allLines.length, Math.max(clampedStart, endLine));

    const numbered = allLines
      .slice(clampedStart - 1, clampedEnd)
      .map((line, idx) => `${clampedStart + idx}: ${line}`)
      .join('\n');

    return {
      totalLines: allLines.length,
      snippet: numbered,
    };
  }

  async replaceExactBlock(params: {
    targetPath: string;
    searchBlock: string;
    replaceBlock: string;
  }): Promise<{ updatedPath: string }> {
    const safePath = this.sandbox.resolveSafePath(params.targetPath);
    const current = await fs.readFile(safePath, 'utf8');

    if (!current.includes(params.searchBlock)) {
      throw new Error(
        `Blok kode target tidak ditemukan secara persis di '${params.targetPath}'. Baca rentang baris terkait terlebih dahulu.`,
      );
    }

    const updated = current.replace(params.searchBlock, params.replaceBlock);
    await fs.writeFile(safePath, updated, 'utf8');

    return { updatedPath: safePath };
  }

  async writeNewOrOverwriteFile(params: {
    targetPath: string;
    content: string;
  }): Promise<{ savedPath: string }> {
    const safePath = this.sandbox.resolveSafePath(params.targetPath);
    await fs.mkdir(path.dirname(safePath), { recursive: true });
    await fs.writeFile(safePath, params.content, 'utf8');
    return { savedPath: safePath };
  }
}
