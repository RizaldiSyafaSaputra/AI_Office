import { z } from 'zod';
import { AgentIdSchema } from './agents.schema';

export const CommandChannelSchema = z.enum(['web', 'telegram']);
export type CommandChannel = z.infer<typeof CommandChannelSchema>;

export const TaskStatusSchema = z.enum([
  'PLANNING',
  'WAITING_APPROVAL',
  'IN_PROGRESS',
  'VERIFYING',
  'REVIEW_READY',
  'MERGED',
  'ROLLED_BACK',
  'FAILED',
  'CANCELLED',
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const StepStatusSchema = z.enum([
  'PENDING',
  'RUNNING',
  'DONE',
  'FAILED',
  'SKIPPED',
]);
export type StepStatus = z.infer<typeof StepStatusSchema>;

export const PlannedStepItemSchema = z.object({
  stepOrder: z.number().int().positive(),
  assignedAgent: AgentIdSchema,
  title: z.string().min(3),
  targetFiles: z.array(z.string()).default([]),
});

export const TaskPlanBreakdownSchema = z.object({
  summary: z.string(),
  steps: z.array(PlannedStepItemSchema).min(1),
  estimatedRisk: z.enum(['low', 'medium', 'high']).default('low'),
});

export type PlannedStepItem = z.infer<typeof PlannedStepItemSchema>;
export type TaskPlanBreakdown = z.infer<typeof TaskPlanBreakdownSchema>;
