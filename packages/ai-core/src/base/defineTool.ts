import { tool, type CoreTool } from 'ai';
import type { z } from 'zod';

export interface OfficeToolDefinition<TParams extends z.ZodTypeAny, TResult> {
  name: string;
  description: string;
  parameters: TParams;
  execute: (args: z.infer<TParams>) => Promise<TResult>;
}

/**
 * Helper reusable untuk membungkus tool AI (Surgical Editor, RepoMap, DeepL, dll)
 * menjadi CoreTool Vercel AI SDK yang tervalidasi penuh oleh Zod.
 */
export function defineOfficeTool<TParams extends z.ZodTypeAny, TResult>(
  definition: OfficeToolDefinition<TParams, TResult>,
): { name: string; coreTool: CoreTool } {
  return {
    name: definition.name,
    coreTool: tool({
      description: definition.description,
      parameters: definition.parameters,
      execute: definition.execute,
    }),
  };
}
