import type { CommandChannel } from '@office/contracts';
import type { ProjectRow, TaskRow, TaskStepRow } from '@office/database';

export interface ICommandChannel {
  readonly channelName: CommandChannel;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface ChannelNotificationPayload {
  task: TaskRow;
  project: ProjectRow;
  steps?: TaskStepRow[];
  headline: string;
  extraNotes?: string;
}

export interface INotifier {
  notifyTaskUpdate(payload: ChannelNotificationPayload): Promise<void>;
}
