import type {
  CommandChannel,
  CommandQueueStatus,
  CommandType,
  StepStatus,
  TaskStatus,
} from '@office/contracts';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ProjectRow = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  local_path: string;
  repo_url: string | null;
  default_branch: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProjectMemoryRow = {
  id: string;
  project_id: string;
  memory_key: string;
  content: string;
  updated_by_agent: string;
  updated_at: string;
};

export type TaskRow = {
  id: string;
  project_id: string;
  origin_channel: CommandChannel;
  telegram_chat_id: number | null;
  telegram_message_id: number | null;
  prompt: string;
  plan_markdown: string | null;
  git_branch: string | null;
  status: TaskStatus;
  result_summary: string | null;
  diff_patch: string | null;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cached_tokens: number;
  created_at: string;
  completed_at: string | null;
};

export type TaskCommandRow = {
  id: string;
  project_id: string;
  task_id: string | null;
  created_by: string | null;
  source_channel: CommandChannel;
  command_type: CommandType;
  payload: Record<string, unknown>;
  status: CommandQueueStatus;
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
};

export type TaskStepRow = {
  id: number;
  task_id: string;
  step_order: number;
  assigned_agent: string;
  title: string;
  target_files: string[];
  status: StepStatus;
  output_notes: string | null;
  started_at: string | null;
  finished_at: string | null;
};

export type AgentActivityLogRow = {
  id: number;
  task_id: string;
  agent_id: string;
  provider: string;
  model: string;
  action_type: string;
  message: string;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  created_at: string;
};

export type OfficeAiProviderRow = {
  id: string;
  display_name: string;
  sdk_type: 'google' | 'anthropic' | 'openai-compatible';
  base_url: string | null;
  env_key_name: string;
  models: string[];
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type OfficeCharacterRow = {
  id: string;
  display_name: string;
  role_title: string;
  division: string;
  accent_color: string;
  avatar_emoji: string;
  home_floor: number;
  is_core_agent: boolean;
  is_ai_worker: boolean;
  provider_id: string | null;
  model_id: string;
  system_prompt_hint: string | null;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      projects: {
        Row: ProjectRow;
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          slug: string;
          local_path: string;
          repo_url?: string | null;
          default_branch?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          slug?: string;
          local_path?: string;
          repo_url?: string | null;
          default_branch?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_memories: {
        Row: ProjectMemoryRow;
        Insert: {
          id?: string;
          project_id: string;
          memory_key: string;
          content: string;
          updated_by_agent?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          memory_key?: string;
          content?: string;
          updated_by_agent?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: TaskRow;
        Insert: {
          id?: string;
          project_id: string;
          origin_channel?: CommandChannel;
          telegram_chat_id?: number | null;
          telegram_message_id?: number | null;
          prompt: string;
          plan_markdown?: string | null;
          git_branch?: string | null;
          status?: TaskStatus;
          result_summary?: string | null;
          diff_patch?: string | null;
          total_input_tokens?: number;
          total_output_tokens?: number;
          total_cached_tokens?: number;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          origin_channel?: CommandChannel;
          telegram_chat_id?: number | null;
          telegram_message_id?: number | null;
          prompt?: string;
          plan_markdown?: string | null;
          git_branch?: string | null;
          status?: TaskStatus;
          result_summary?: string | null;
          diff_patch?: string | null;
          total_input_tokens?: number;
          total_output_tokens?: number;
          total_cached_tokens?: number;
          created_at?: string;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      task_commands: {
        Row: TaskCommandRow;
        Insert: {
          id?: string;
          project_id: string;
          task_id?: string | null;
          created_by?: string | null;
          source_channel: CommandChannel;
          command_type: CommandType;
          payload?: Record<string, unknown>;
          status?: CommandQueueStatus;
          error_message?: string | null;
          created_at?: string;
          processed_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          task_id?: string | null;
          created_by?: string | null;
          source_channel?: CommandChannel;
          command_type?: CommandType;
          payload?: Record<string, unknown>;
          status?: CommandQueueStatus;
          error_message?: string | null;
          created_at?: string;
          processed_at?: string | null;
        };
        Relationships: [];
      };
      task_steps: {
        Row: TaskStepRow;
        Insert: {
          task_id: string;
          step_order: number;
          assigned_agent: string;
          title: string;
          target_files?: string[];
          status?: StepStatus;
          output_notes?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
        };
        Update: {
          id?: number;
          task_id?: string;
          step_order?: number;
          assigned_agent?: string;
          title?: string;
          target_files?: string[];
          status?: StepStatus;
          output_notes?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
        };
        Relationships: [];
      };
      agent_activity_logs: {
        Row: AgentActivityLogRow;
        Insert: {
          task_id: string;
          agent_id: string;
          provider?: string;
          model: string;
          action_type: string;
          message: string;
          input_tokens?: number;
          output_tokens?: number;
          cached_tokens?: number;
          created_at?: string;
        };
        Update: {
          id?: number;
          task_id?: string;
          agent_id?: string;
          provider?: string;
          model?: string;
          action_type?: string;
          message?: string;
          input_tokens?: number;
          output_tokens?: number;
          cached_tokens?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      office_ai_providers: {
        Row: OfficeAiProviderRow;
        Insert: {
          id: string;
          display_name: string;
          sdk_type: 'google' | 'anthropic' | 'openai-compatible';
          base_url?: string | null;
          env_key_name: string;
          models?: string[];
          is_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          sdk_type?: 'google' | 'anthropic' | 'openai-compatible';
          base_url?: string | null;
          env_key_name?: string;
          models?: string[];
          is_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      office_characters: {
        Row: OfficeCharacterRow;
        Insert: {
          id: string;
          display_name: string;
          role_title: string;
          division?: string;
          accent_color?: string;
          avatar_emoji?: string;
          home_floor?: number;
          is_core_agent?: boolean;
          is_ai_worker?: boolean;
          provider_id?: string | null;
          model_id?: string;
          system_prompt_hint?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          role_title?: string;
          division?: string;
          accent_color?: string;
          avatar_emoji?: string;
          home_floor?: number;
          is_core_agent?: boolean;
          is_ai_worker?: boolean;
          provider_id?: string | null;
          model_id?: string;
          system_prompt_hint?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
