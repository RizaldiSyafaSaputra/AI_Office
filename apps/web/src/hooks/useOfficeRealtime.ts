'use client';

import {
  DEFAULT_OFFICE_STAFF,
  type AgentVisualState,
  type OfficeRealtimeEvent,
  type OfficeZoneTarget,
  type WorkerPresencePayload,
} from '@office/contracts';
import {
  createOfficeBrowserClient,
  resolvePublicSupabaseEnv,
  subscribeToOfficeEvents,
  subscribeWorkerPresence,
} from '@office/database';
import { useCallback, useEffect, useState } from 'react';
import { gameEventBus } from '@/features/office-game/bridge/GameEventBus';

export interface LiveAgentRuntimeState {
  state: AgentVisualState;
  zone: OfficeZoneTarget;
  bubbleText?: string;
}

export function useOfficeRealtime() {
  const [supabaseConfigured] = useState(
    () => resolvePublicSupabaseEnv().isConfigured,
  );
  const [onlineWorkers, setOnlineWorkers] = useState<WorkerPresencePayload[]>(
    [],
  );
  const [recentEvents, setRecentEvents] = useState<OfficeRealtimeEvent[]>([]);
  const [agentStates, setAgentStates] = useState<
    Record<string, LiveAgentRuntimeState>
  >(() =>
    Object.fromEntries(
      DEFAULT_OFFICE_STAFF.map((a) => [
        a.id,
        { state: 'IDLE', zone: 'lounge' } satisfies LiveAgentRuntimeState,
      ]),
    ),
  );
  const [tokenStats, setTokenStats] = useState({
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
  });

  const clearRecentEvents = useCallback(() => {
    setRecentEvents([]);
  }, []);

  useEffect(() => {
    return gameEventBus.on('DEMO_FEED_EVENT', (event) => {
      setRecentEvents((prev) => [event, ...prev].slice(0, 40));
    });
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;

    const client = createOfficeBrowserClient();

    const unsubEvents = subscribeToOfficeEvents(client, (event) => {
      setRecentEvents((prev) => [event, ...prev].slice(0, 40));

      if (event.type === 'AGENT_STATE_CHANGED') {
        setAgentStates((prev) => ({
          ...prev,
          [event.agentId]: {
            state: event.state,
            zone: event.targetZone,
            bubbleText: event.bubbleText,
          },
        }));
      } else if (event.type === 'TOKEN_UPDATED') {
        setTokenStats((prev) => ({
          inputTokens: prev.inputTokens + event.inputTokens,
          outputTokens: prev.outputTokens + event.outputTokens,
          cachedTokens: prev.cachedTokens + event.cachedTokens,
        }));
      }
    });

    const unsubPresence = subscribeWorkerPresence(client, (workers) => {
      setOnlineWorkers(workers);
    });

    return () => {
      unsubEvents();
      unsubPresence();
    };
  }, [supabaseConfigured]);

  return {
    supabaseConfigured,
    isWorkerOnline: onlineWorkers.length > 0,
    onlineWorkers,
    agentStates,
    tokenStats,
    recentEvents,
    clearRecentEvents,
  };
}
