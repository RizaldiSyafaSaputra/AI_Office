import type {
  AgentProfile,
  AgentVisualState,
  OfficeZoneTarget,
} from '@office/contracts';
import {
  generateObject,
  generateText,
  stepCountIs,
  type ToolSet,
} from 'ai';
import type { z } from 'zod';
import { TokenBudgetGuard } from '../guards/TokenBudgetGuard';
import { composeAgentSystemPrompt } from '../prompts/PromptComposer';
import { ProviderRegistry } from '../providers/ProviderRegistry';

export interface AgentExecutionHooks {
  onVisualStateChange?: (payload: {
    agentId: string;
    state: AgentVisualState;
    targetZone: OfficeZoneTarget;
    bubbleText?: string;
  }) => Promise<void> | void;
  onTokenUsage?: (payload: {
    agentId: string;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
  }) => Promise<void> | void;
  onActivityLog?: (payload: {
    agentId: string;
    provider: string;
    model: string;
    actionType: string;
    message: string;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
  }) => Promise<void> | void;
}

export interface AgentRunContext {
  userPrompt: string;
  projectMemory?: string;
  repoMapSnippet?: string;
  tools?: ToolSet;
  budgetGuard?: TokenBudgetGuard;
  hooks?: AgentExecutionHooks;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.toLowerCase().includes('resource_exhausted') ||
    msg.toLowerCase().includes('rate limit')
  );
}

/**
 * Kelas induk reusable untuk semua karyawan AI (Aria, Rian, Fira, Bima, maupun agent baru).
 * Menggunakan Vercel AI SDK v5 + @ai-sdk/google v2 dengan dukungan native Gemini thoughtSignature,
 * pelacakan token otomatis, dan exponential backoff retry bila kena 429 Rate Limit.
 */
export abstract class BaseAgent {
  constructor(
    public readonly profile: AgentProfile,
    protected readonly providers: ProviderRegistry,
  ) {}

  protected abstract getRoleInstructions(): string;

  async run(
    ctx: AgentRunContext,
  ): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
    ctx.budgetGuard?.assertWithinBudget();

    await ctx.hooks?.onVisualStateChange?.({
      agentId: this.profile.id,
      state: 'WORKING',
      targetZone: 'desk',
      bubbleText: `${this.profile.displayName} sedang memproses tugas...`,
    });

    const model = this.providers.resolveModel(
      this.profile.provider,
      this.profile.model,
    );

    const system = composeAgentSystemPrompt({
      agent: this.profile,
      roleInstructions: this.getRoleInstructions(),
      projectMemory: ctx.projectMemory,
      repoMapSnippet: ctx.repoMapSnippet,
    });

    const result = await this.withRateLimitRetry(() =>
      generateText({
        model,
        system,
        prompt: ctx.userPrompt,
        temperature: this.profile.temperature,
        stopWhen: stepCountIs(this.profile.maxSteps),
        tools: ctx.tools,
      }),
    );

    const inputTokens = result.totalUsage?.inputTokens ?? result.usage?.inputTokens ?? 0;
    const outputTokens = result.totalUsage?.outputTokens ?? result.usage?.outputTokens ?? 0;
    const cachedTokens =
      result.totalUsage?.cachedInputTokens ??
      result.usage?.cachedInputTokens ??
      0;

    await this.recordTelemetry(ctx, {
      actionType: 'GENERATE',
      message: result.text.slice(0, 500),
      inputTokens,
      outputTokens,
      cachedTokens,
    });

    return { text: result.text, inputTokens, outputTokens };
  }

  async runStructured<TSchema extends z.ZodTypeAny>(
    ctx: Omit<AgentRunContext, 'tools'>,
    schema: TSchema,
  ): Promise<{
    object: z.infer<TSchema>;
    inputTokens: number;
    outputTokens: number;
  }> {
    ctx.budgetGuard?.assertWithinBudget();

    await ctx.hooks?.onVisualStateChange?.({
      agentId: this.profile.id,
      state: 'WORKING',
      targetZone: 'desk',
      bubbleText: `${this.profile.displayName} menyusun struktur rencana...`,
    });

    const model = this.providers.resolveModel(
      this.profile.provider,
      this.profile.model,
    );

    const system = composeAgentSystemPrompt({
      agent: this.profile,
      roleInstructions: this.getRoleInstructions(),
      projectMemory: ctx.projectMemory,
      repoMapSnippet: ctx.repoMapSnippet,
    });

    const result = await this.withRateLimitRetry(() =>
      generateObject({
        model,
        system,
        prompt: ctx.userPrompt,
        temperature: this.profile.temperature,
        schema,
      }),
    );

    const inputTokens = result.usage?.inputTokens ?? 0;
    const outputTokens = result.usage?.outputTokens ?? 0;
    const cachedTokens = result.usage?.cachedInputTokens ?? 0;

    await this.recordTelemetry(ctx, {
      actionType: 'STRUCTURED_PLAN',
      message: JSON.stringify(result.object).slice(0, 500),
      inputTokens,
      outputTokens,
      cachedTokens,
    });

    return {
      object: result.object,
      inputTokens,
      outputTokens,
    };
  }

  private async recordTelemetry(
    ctx: Pick<AgentRunContext, 'budgetGuard' | 'hooks'>,
    data: {
      actionType: string;
      message: string;
      inputTokens: number;
      outputTokens: number;
      cachedTokens?: number;
    },
  ): Promise<void> {
    const cachedTokens = data.cachedTokens ?? 0;

    ctx.budgetGuard?.recordUsage({
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      cachedTokens,
    });

    await ctx.hooks?.onTokenUsage?.({
      agentId: this.profile.id,
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      cachedTokens,
    });

    await ctx.hooks?.onActivityLog?.({
      agentId: this.profile.id,
      provider: this.profile.provider,
      model: this.profile.model,
      actionType: data.actionType,
      message: data.message,
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      cachedTokens,
    });
  }

  private async withRateLimitRetry<T>(fn: () => Promise<T>): Promise<T> {
    let attempt = 0;
    const maxRetries = 2;

    while (true) {
      try {
        return await fn();
      } catch (err) {
        if (!isRateLimitError(err) || attempt >= maxRetries) {
          throw err;
        }
        attempt += 1;
        const delayMs = attempt * 3500;
        console.warn(
          `[${this.profile.displayName}] Terkena 429 Rate Limit, mencoba ulang dalam ${delayMs}ms (percobaan ${attempt}/${maxRetries})...`,
        );
        await sleep(delayMs);
      }
    }
  }
}
