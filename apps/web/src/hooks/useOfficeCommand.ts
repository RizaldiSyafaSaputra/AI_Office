'use client';

import type { CommandType } from '@office/contracts';
import {
  createCommandsRepository,
  createOfficeBrowserClient,
  resolvePublicSupabaseEnv,
} from '@office/database';
import { useState } from 'react';

export function useOfficeCommand() {
  const [isSending, setIsSending] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  async function sendCommand(params: {
    projectId: string;
    commandType: CommandType;
    taskId?: string | null;
    payload?: Record<string, unknown>;
  }): Promise<boolean> {
    setLastError(null);

    if (!resolvePublicSupabaseEnv().isConfigured) {
      setLastError(
        'Supabase belum dikonfigurasi di apps/web/.env.local. Silakan isi URL & Publishable Key terlebih dahulu.',
      );
      return false;
    }

    setIsSending(true);
    try {
      const client = createOfficeBrowserClient();
      const { data: userData } = await client.auth.getUser();

      if (!userData.user) {
        setLastError(
          'Anda belum login sebagai Owner. Silakan login terlebih dahulu agar RLS mengizinkan pengiriman perintah.',
        );
        return false;
      }

      const repo = createCommandsRepository(client);
      await repo.enqueueCommand({
        projectId: params.projectId,
        taskId: params.taskId ?? null,
        createdBy: userData.user.id,
        sourceChannel: 'web',
        commandType: params.commandType,
        payload: params.payload ?? {},
      });
      return true;
    } catch (err) {
      setLastError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setIsSending(false);
    }
  }

  return { sendCommand, isSending, lastError };
}
