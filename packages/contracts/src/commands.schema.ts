import { z } from 'zod';
import { CommandChannelSchema } from './tasks.schema';

export const CommandTypeSchema = z.enum([
  'CREATE_TASK',
  'APPROVE_PLAN',
  'REVISE_PLAN',
  'MERGE_BRANCH',
  'ROLLBACK_BRANCH',
  'CANCEL_TASK',
]);
export type CommandType = z.infer<typeof CommandTypeSchema>;

export const CommandQueueStatusSchema = z.enum([
  'PENDING',
  'PROCESSING',
  'EXECUTED',
  'FAILED',
]);
export type CommandQueueStatus = z.infer<typeof CommandQueueStatusSchema>;

export const CreateTaskPayloadSchema = z.object({
  prompt: z.string().min(3, 'Instruksi tugas minimal 3 karakter'),
  telegramChatId: z.number().int().optional(),
  telegramMessageId: z.number().int().optional(),
});

export const RevisePlanPayloadSchema = z.object({
  feedback: z.string().min(3, 'Catatan revisi minimal 3 karakter'),
});

export const EmptyCommandPayloadSchema = z.record(z.unknown()).default({});

export const EnqueueCommandInputSchema = z.object({
  projectId: z.string().uuid(),
  taskId: z.string().uuid().nullable().optional(),
  createdBy: z.string().uuid().nullable().optional(),
  sourceChannel: CommandChannelSchema,
  commandType: CommandTypeSchema,
  payload: z.record(z.unknown()).default({}),
});

export type EnqueueCommandInput = z.infer<typeof EnqueueCommandInputSchema>;
