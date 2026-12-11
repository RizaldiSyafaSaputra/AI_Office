import { defineOfficeTool } from '@office/ai-core';
import {
  PathSandbox,
  RepoMapBuilder,
  SafeCommandExecutor,
  SurgicalEditor,
} from '@office/workspace-tools';
import type { ToolSet } from 'ai';
import { z } from 'zod';

export interface WorkspaceToolsetOptions {
  projectRootPath: string;
  onToolActivity?: (bubbleText: string) => Promise<void> | void;
  onSaveProjectMemory?: (memoryKey: string, content: string) => Promise<void>;
}

/**
 * Membangun sekumpulan tool koding hemat-token yang terkunci oleh PathSandbox
 * dan CommandAllowlist, serta memancarkan status bubble real-time ke Kantor 2D.
 */
export function buildWorkspaceToolsForAgent(
  agentId: string,
  options: WorkspaceToolsetOptions,
): ToolSet {
  const sandbox = new PathSandbox(options.projectRootPath);
  const mapper = new RepoMapBuilder(sandbox);
  const editor = new SurgicalEditor(sandbox);
  const cmdExec = new SafeCommandExecutor(sandbox);

  const getRepoMap = defineOfficeTool({
    name: 'get_repo_map',
    description:
      'Melihat daftar file dan simbol export utama secara ringkas tanpa membaca isi penuh file.',
    parameters: z.object({
      maxFiles: z.number().int().min(5).max(60).default(35),
    }),
    execute: async ({ maxFiles }) => {
      await options.onToolActivity?.('🗺️ Membaca peta struktur repo...');
      const map = await mapper.buildCompactMap({ maxDepth: 4, maxFiles });
      return { map };
    },
  });

  const readFileLines = defineOfficeTool({
    name: 'read_file_lines',
    description:
      'Membaca rentang baris tertentu dari satu file (maksimal 120 baris per baca untuk hemat token).',
    parameters: z.object({
      targetPath: z.string().min(1),
      startLine: z.number().int().min(1).default(1),
      endLine: z.number().int().min(1).default(100),
    }),
    execute: async ({ targetPath, startLine, endLine }) => {
      const cappedEnd = Math.min(endLine, startLine + 119);
      await options.onToolActivity?.(
        `📖 Membaca ${targetPath} (L${startLine}-L${cappedEnd})`,
      );
      return editor.readLineRange(targetPath, startLine, cappedEnd);
    },
  });

  const replaceCodeBlock = defineOfficeTool({
    name: 'replace_code_block',
    description:
      'Mengedit sebagian blok kode secara presisi (search-and-replace) tanpa menulis ulang seluruh file.',
    parameters: z.object({
      targetPath: z.string().min(1),
      searchBlock: z.string().min(1),
      replaceBlock: z.string(),
    }),
    execute: async ({ targetPath, searchBlock, replaceBlock }) => {
      await options.onToolActivity?.(`✏️ Mengedit ${targetPath}...`);
      const res = await editor.replaceExactBlock({
        targetPath,
        searchBlock,
        replaceBlock,
      });
      return { ok: true, updatedPath: res.updatedPath };
    },
  });

  const writeFile = defineOfficeTool({
    name: 'write_file',
    description:
      'Membuat file baru atau menulis ulang file kecil di dalam workspace project.',
    parameters: z.object({
      targetPath: z.string().min(1),
      content: z.string(),
    }),
    execute: async ({ targetPath, content }) => {
      await options.onToolActivity?.(`📝 Menulis file ${targetPath}...`);
      const res = await editor.writeNewOrOverwriteFile({ targetPath, content });
      return { ok: true, savedPath: res.savedPath };
    },
  });

  const runSafeCheck = defineOfficeTool({
    name: 'run_safe_check',
    description:
      'Menjalankan perintah verifikasi aman (misal: "npm run typecheck", "npx tsc --noEmit", "npm run lint", "npm test").',
    parameters: z.object({
      command: z.string().min(3),
    }),
    execute: async ({ command }) => {
      await options.onToolActivity?.(`🧪 Menjalankan ${command}...`);
      const res = await cmdExec.runVerification(command);
      return {
        ok: res.ok,
        exitCode: res.exitCode,
        stdout: res.stdout.slice(0, 1200),
        stderr: res.stderr.slice(0, 1200),
      };
    },
  });

  const baseTools: ToolSet = {
    [getRepoMap.name]: getRepoMap.coreTool,
    [readFileLines.name]: readFileLines.coreTool,
  };

  if (agentId === 'researcher') {
    const researcherTools: ToolSet = {
      ...baseTools,
      [writeFile.name]: writeFile.coreTool,
    };

    if (options.onSaveProjectMemory) {
      const saveMemory = defineOfficeTool({
        name: 'save_project_memory',
        description:
          'Menyimpan ringkasan arsitektur atau konvensi penting project ke database Project Memory agar hemat token di tugas berikutnya.',
        parameters: z.object({
          memoryKey: z
            .string()
            .min(2)
            .max(40)
            .describe('Misal: architecture_overview, conventions, api_notes'),
          content: z.string().min(10).max(1500),
        }),
        execute: async ({ memoryKey, content }) => {
          await options.onToolActivity?.(`🧠 Menyimpan memori #${memoryKey}...`);
          await options.onSaveProjectMemory?.(memoryKey, content);
          return { ok: true, memoryKey };
        },
      });
      researcherTools[saveMemory.name] = saveMemory.coreTool;
    }

    return researcherTools;
  }

  if (agentId === 'frontend') {
    return {
      ...baseTools,
      [replaceCodeBlock.name]: replaceCodeBlock.coreTool,
      [writeFile.name]: writeFile.coreTool,
    };
  }

  // Backend & fallback spesialis mendapat akses penuh termasuk run_safe_check
  return {
    ...baseTools,
    [replaceCodeBlock.name]: replaceCodeBlock.coreTool,
    [writeFile.name]: writeFile.coreTool,
    [runSafeCheck.name]: runSafeCheck.coreTool,
  };
}
