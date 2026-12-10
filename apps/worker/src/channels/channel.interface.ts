import type { CommandChannel, TaskStatus } from '@office/contracts';

export interface ICommandChannel {
  readonly channelName: CommandChannel;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface ChannelNotificationPayload {
  taskId: string;
  projectName: string;
  status: TaskStatus;
  headline: string;
  detailsMarkdown?: string;
}

export interface INotifier {
  notifyTaskUpdate(payload: ChannelNotificationPayload): Promise<void>;
}
