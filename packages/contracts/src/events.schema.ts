import { z } from 'zod';
import { AgentIdSchema, AgentVisualStateSchema } from './agents.schema';
import { TaskStatusSchema } from './tasks.schema';

export const OfficeZoneTargetSchema = z.enum([
  'lounge',
  'meeting',
  'desk',
  'server_rack',
]);
export type OfficeZoneTarget = z.infer<typeof OfficeZoneTargetSchema>;

export const OfficeRealtimeEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('AGENT_STATE_CHANGED'),
    taskId: z.string().nullable(),
    agentId: AgentIdSchema,
    state: AgentVisualStateSchema,
    targetZone: OfficeZoneTargetSchema,
    bubbleText: z.string().optional(),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal('TOKEN_UPDATED'),
    taskId: z.string(),
    agentId: AgentIdSchema,
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    cachedTokens: z.number().int().nonnegative(),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal('TASK_STATUS_CHANGED'),
    taskId: z.string(),
    projectId: z.string(),
    status: TaskStatusSchema,
    summary: z.string().optional(),
    timestamp: z.string(),
  }),
]);

export type OfficeRealtimeEvent = z.infer<typeof OfficeRealtimeEventSchema>;

export interface WorkerPresencePayload {
  workerId: string;
  mode: 'LOCAL' | 'CLOUD_GIT';
  workspaceRoot: string;
  onlineAt: string;
}
