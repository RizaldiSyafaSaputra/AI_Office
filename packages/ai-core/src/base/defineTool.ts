import type { Tool } from 'ai';
import type { z } from 'zod';

export interface OfficeToolDefinition<TParams extends z.ZodTypeAny, TResult> {
  name: string;
  description: string;
  parameters: TParams;
  execute: (args: z.infer<TParams>) => Promise<TResult>;
}

/**
 * Helper reusable untuk membungkus tool AI (Surgical Editor, RepoMap, DeepL, dll)
 * menjadi Tool Vercel AI SDK v5 yang tervalidasi penuh oleh Zod.
 */
export function defineOfficeTool<TParams extends z.ZodTypeAny, TResult>(
  definition: OfficeToolDefinition<TParams, TResult>,
): { name: string; coreTool: Tool } {
  return {
    name: definition.name,
    coreTool: {
      description: definition.description,
      inputSchema: definition.parameters,
      execute: definition.execute,
    } as Tool,
  };
}
