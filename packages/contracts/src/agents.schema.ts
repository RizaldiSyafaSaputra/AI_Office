import { z } from 'zod';

export const CoreAgentIdSchema = z.enum([
  'manager',
  'researcher',
  'frontend',
  'backend',
]);

// Memungkinkan penambahan agent ke-5 dst tanpa merusak validasi
export const AgentIdSchema = z.union([
  CoreAgentIdSchema,
  z.string().min(2).max(32),
]);

export type CoreAgentId = z.infer<typeof CoreAgentIdSchema>;
export type AgentId = z.infer<typeof AgentIdSchema>;

export const AiProviderSdkTypeSchema = z.enum([
  'google',
  'anthropic',
  'openai-compatible',
]);
export type AiProviderSdkType = z.infer<typeof AiProviderSdkTypeSchema>;

// Mendukung provider bawaan (google/openai/anthropic/deepseek) maupun provider kustom dari Settings
export const AiProviderSchema = z.string().min(2).max(40);
export type AiProvider = z.infer<typeof AiProviderSchema>;

export const AgentVisualStateSchema = z.enum([
  'IDLE',
  'WALKING',
  'BRIEFING',
  'WORKING',
  'ERROR_FIXING',
  'CELEBRATING',
]);
export type AgentVisualState = z.infer<typeof AgentVisualStateSchema>;

export const AgentProfileSchema = z.object({
  id: AgentIdSchema,
  displayName: z.string(),
  roleTitle: z.string(),
  accentColor: z.string(),
  avatarEmoji: z.string(),
  provider: AiProviderSchema,
  model: z.string(),
  temperature: z.number().min(0).max(2).default(0.2),
  maxSteps: z.number().int().positive().default(8),
  allowedMcpServers: z.array(z.string()).default([]),
  externalTools: z.array(z.string()).default([]),
  deskTile: z.object({
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
  }),
  loungeTile: z.object({
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
  }),
});

export type AgentProfile = z.infer<typeof AgentProfileSchema>;

export const DEFAULT_OFFICE_STAFF: readonly AgentProfile[] = [
  {
    id: 'manager',
    displayName: 'Aria',
    roleTitle: 'Manager / Tech Lead',
    accentColor: '#f59e0b',
    avatarEmoji: '👔',
    provider: 'google',
    model: 'gemini-2.5-flash',
    temperature: 0.2,
    maxSteps: 6,
    allowedMcpServers: [],
    externalTools: ['repo_map', 'project_memory', 'git_ops'],
    deskTile: { x: 18, y: 4 },
    loungeTile: { x: 3, y: 3 },
  },
  {
    id: 'researcher',
    displayName: 'Rian',
    roleTitle: 'Researcher & Docs',
    accentColor: '#38bdf8',
    avatarEmoji: '📚',
    provider: 'google',
    model: 'gemini-2.5-flash',
    temperature: 0.3,
    maxSteps: 8,
    allowedMcpServers: ['context7'],
    externalTools: ['surgical_read', 'project_memory'],
    deskTile: { x: 18, y: 8 },
    loungeTile: { x: 5, y: 3 },
  },
  {
    id: 'frontend',
    displayName: 'Fira',
    roleTitle: 'UI & Frontend Dev',
    accentColor: '#ec4899',
    avatarEmoji: '🎨',
    provider: 'google',
    model: 'gemini-2.5-flash',
    temperature: 0.2,
    maxSteps: 10,
    allowedMcpServers: ['context7'],
    externalTools: ['surgical_read', 'surgical_edit'],
    deskTile: { x: 4, y: 11 },
    loungeTile: { x: 3, y: 5 },
  },
  {
    id: 'backend',
    displayName: 'Bima',
    roleTitle: 'Backend & System',
    accentColor: '#10b981',
    avatarEmoji: '⚙️',
    provider: 'google',
    model: 'gemini-2.5-flash',
    temperature: 0.1,
    maxSteps: 10,
    allowedMcpServers: ['context7'],
    externalTools: ['surgical_read', 'surgical_edit', 'run_check'],
    deskTile: { x: 10, y: 11 },
    loungeTile: { x: 5, y: 5 },
  },
] as const;
