import fs from 'node:fs/promises';
import path from 'node:path';
import { PathSandbox } from '../security/PathSandbox';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.turbo',
  'dist',
  'build',
  'out',
  'coverage',
]);

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);

const SYMBOL_REGEX =
  /^\s*export\s+(?:async\s+)?(?:function|class|interface|type|const)\s+([A-Za-z0-9_]+)/gm;

export interface RepoMapOptions {
  maxDepth?: number;
  maxFiles?: number;
}

/**
 * Membangun peta ringkas struktur file beserta daftar simbol/fungsi utama yang di-export
 * agar Manager AI & Spesialis hemat >80% token tanpa membaca isi penuh file.
 */
export class RepoMapBuilder {
  constructor(private readonly sandbox: PathSandbox) {}

  async buildCompactMap(options: RepoMapOptions = {}): Promise<string> {
    const maxDepth = options.maxDepth ?? 4;
    const maxFiles = options.maxFiles ?? 120;
    const lines: string[] = [];
    let fileCount = 0;

    const walk = async (currentDir: string, depth: number): Promise<void> => {
      if (depth > maxDepth || fileCount >= maxFiles) return;

      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      entries.sort((a, b) => a.name.localeCompare(b.name));

      for (const entry of entries) {
        if (fileCount >= maxFiles) break;
        if (entry.name.startsWith('.') && entry.name !== '.env.example') {
          if (entry.isDirectory()) continue;
        }

        const fullPath = path.join(currentDir, entry.name);
        const relPath = path
          .relative(this.sandbox.rootPath, fullPath)
          .replace(/\\/g, '/');

        if (entry.isDirectory()) {
          if (IGNORED_DIRS.has(entry.name)) continue;
          await walk(fullPath, depth + 1);
        } else if (entry.isFile()) {
          fileCount += 1;
          const ext = path.extname(entry.name);
          if (CODE_EXTENSIONS.has(ext)) {
            const symbols = await this.extractExportedSymbols(fullPath);
            lines.push(
              symbols.length > 0
                ? `- ${relPath} [exports: ${symbols.join(', ')}]`
                : `- ${relPath}`,
            );
          } else {
            lines.push(`- ${relPath}`);
          }
        }
      }
    };

    await walk(this.sandbox.rootPath, 0);
    return lines.join('\n');
  }

  private async extractExportedSymbols(filePath: string): Promise<string[]> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const symbols: string[] = [];
      let match: RegExpExecArray | null;
      SYMBOL_REGEX.lastIndex = 0;

      while ((match = SYMBOL_REGEX.exec(content)) !== null) {
        if (match[1] && symbols.length < 10) {
          symbols.push(match[1]);
        }
      }
      return symbols;
    } catch {
      return [];
    }
  }
}
