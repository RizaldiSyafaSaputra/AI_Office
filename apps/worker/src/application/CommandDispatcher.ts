import fs from 'node:fs/promises';
import {
  McpManager,
  ProviderRegistry,
  TokenBudgetGuard,
} from '@office/ai-core';
import {
  CreateTaskPayloadSchema,
  DEFAULT_MAX_TOKENS_PER_TASK,
  RevisePlanPayloadSchema,
  type PlannedStepItem,
} from '@office/contracts';
import {
  createCommandsRepository,
  createLogsRepository,
  createOfficeSettingsRepository,
  createProjectsRepository,
  createTasksRepository,
  type OfficeCharacterRow,
  type OfficeSupabaseClient,
  type ProjectRow,
  type TaskCommandRow,
  type TaskRow,
} from '@office/database';
import { getStaffProfile } from '../config/staff.registry';
import {
  GitBranchService,
  PathSandbox,
  RepoMapBuilder,
} from '@office/workspace-tools';
import { AriaManagerAgent } from '../agents/manager.agent';
import { createSpecialistAgent } from '../agents/specialist.registry';
import { buildWorkspaceToolsForAgent } from '../tools/workspaceTools.factory';
import { AutoMemoryUpdater } from './MemoryUpdater';
import { NotificationHub } from './NotificationHub';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface CommandDispatcherOptions {
  googleApiKey?: string;
  maxTokensPerTask?: number;
  mcpManager?: McpManager;
}

/**
 * Satu pintu pemroses seluruh perintah (baik dari Web Command Console maupun Telegram Bot).
 * Mengimplementasikan Gemini Manager Planning (Phase 3A), Approval Gate, Git Isolation, & Sinkronisasi 2 Arah.
 */
export class CommandDispatcher {
  private readonly commandsRepo;
  private readonly tasksRepo;
  private readonly projectsRepo;
  private readonly logsRepo;
  private readonly settingsRepo;
  private readonly memoryUpdater: AutoMemoryUpdater;
  private readonly mcpManager: McpManager | null;
  private readonly providerRegistry: ProviderRegistry | null;
  private readonly managerAgent: AriaManagerAgent | null;
  private readonly maxTokensPerTask: number;

  constructor(
    client: OfficeSupabaseClient,
    private readonly hub: NotificationHub,
    options: CommandDispatcherOptions = {},
  ) {
    this.commandsRepo = createCommandsRepository(client);
    this.tasksRepo = createTasksRepository(client);
    this.projectsRepo = createProjectsRepository(client);
    this.logsRepo = createLogsRepository(client);
    this.settingsRepo = createOfficeSettingsRepository(client);
    this.memoryUpdater = new AutoMemoryUpdater(client);
    this.mcpManager = options.mcpManager ?? null;
    this.maxTokensPerTask =
      options.maxTokensPerTask ?? DEFAULT_MAX_TOKENS_PER_TASK;

    const apiKey = options.googleApiKey?.trim() ?? '';
    if (apiKey.length > 15 && apiKey !== 'AIzaSy...') {
      this.providerRegistry = new ProviderRegistry({ googleApiKey: apiKey });
      this.managerAgent = new AriaManagerAgent(this.providerRegistry);
    } else {
      this.providerRegistry = null;
      this.managerAgent = null;
    }
  }

  async processPendingQueue(): Promise<void> {
    const pending = await this.commandsRepo.listPendingCommands(10);
    for (const cmd of pending) {
      await this.handleSingleCommand(cmd.id);
    }
  }

  async handleSingleCommand(commandId: string): Promise<void> {
    const claimed = await this.commandsRepo.claimCommand(commandId);
    if (!claimed) return;

    try {
      await this.dispatchClaimed(claimed);
      await this.commandsRepo.markCommandExecuted(claimed.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[CommandDispatcher] Gagal memproses ${claimed.id}:`, msg);
      await this.commandsRepo.markCommandFailed(claimed.id, msg);

      if (claimed.task_id) {
        const task = await this.tasksRepo.getTaskById(claimed.task_id);
        const project = await this.projectsRepo.getProjectById(
          claimed.project_id,
        );
        if (task && project) {
          await this.hub.emitAgentVisualState({
            taskId: task.id,
            agentId: 'manager',
            state: 'ERROR_FIXING',
            targetZone: 'desk',
            bubbleText: msg.slice(0, 80),
          });
          await this.hub.notifyAllChannels({
            task,
            project,
            headline: `⚠️ Perintah ${claimed.command_type} tertahan: ${msg}`,
          });
        }
      }
    }
  }

  private async dispatchClaimed(cmd: TaskCommandRow): Promise<void> {
    console.log(
      `[CommandDispatcher] ${cmd.command_type} via '${cmd.source_channel}'`,
    );

    const project = await this.projectsRepo.getProjectById(cmd.project_id);
    if (!project) {
      throw new Error(`Project dengan ID '${cmd.project_id}' tidak ditemukan.`);
    }

    switch (cmd.command_type) {
      case 'CREATE_TASK':
        await this.handleCreateTask(cmd, project);
        break;
      case 'REVISE_PLAN':
        await this.handleRevisePlan(cmd, project);
        break;
      case 'APPROVE_PLAN':
        await this.handleApprovePlan(cmd, project);
        break;
      case 'MERGE_BRANCH':
        await this.handleMergeBranch(cmd, project);
        break;
      case 'ROLLBACK_BRANCH':
        await this.handleRollbackBranch(cmd, project);
        break;
      case 'CANCEL_TASK':
        await this.handleCancelTask(cmd, project);
        break;
    }
  }

  private async handleCreateTask(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    const payload = CreateTaskPayloadSchema.parse(cmd.payload);
    const task = await this.tasksRepo.createTask({
      projectId: project.id,
      originChannel: cmd.source_channel,
      prompt: payload.prompt,
      telegramChatId: payload.telegramChatId ?? null,
      telegramMessageId: payload.telegramMessageId ?? null,
    });

    await this.buildAndPublishPlan(task, project);
  }

  private async handleRevisePlan(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    if (!cmd.task_id) throw new Error('task_id wajib diisi untuk REVISE_PLAN.');
    const task = await this.requireTask(cmd.task_id);

    if (task.status !== 'WAITING_APPROVAL') {
      return; // Idempotent ignore jika status sudah berubah
    }

    const { feedback } = RevisePlanPayloadSchema.parse(cmd.payload);
    const updatedPrompt = `${task.prompt}\n\n[Revisi Boss]: ${feedback}`;

    await this.tasksRepo.clearTaskSteps(task.id);
    await this.tasksRepo.updateTaskPrompt(task.id, updatedPrompt);

    const refreshed = await this.requireTask(task.id);
    await this.buildAndPublishPlan(refreshed, project);
  }

  /**
   * Read-only Repo-Map inspection & penyusunan Rencana Kerja (WAITING_APPROVAL).
   * Tidak menyentuh atau mengubah file apa pun sebelum di-approve Boss.
   */
  private async buildAndPublishPlan(
    task: TaskRow,
    project: ProjectRow,
  ): Promise<void> {
    await this.hub.emitAgentVisualState({
      taskId: task.id,
      agentId: 'manager',
      state: 'WORKING',
      targetZone: 'desk',
      bubbleText: `Memindai Repo-Map ${project.name} (Read-Only)...`,
    });

    let compactMap = '';
    let repoPreviewLines: string[] = [];
    const folderExists = await this.directoryExists(project.local_path);

    if (folderExists) {
      const sandbox = new PathSandbox(project.local_path);
      const mapper = new RepoMapBuilder(sandbox);
      compactMap = await mapper.buildCompactMap({
        maxDepth: 3,
        maxFiles: 40,
      });
      repoPreviewLines = compactMap.split('\n').filter(Boolean);
    }

    const memories = await this.projectsRepo.getProjectMemories(project.id);
    const projectMemoryText = memories
      .map((m) => `## ${m.memory_key}\n${m.content}`)
      .join('\n\n');

    let steps: PlannedStepItem[];
    let planSummary = '';
    let plannerSource = 'fallback-heuristic';

    if (this.providerRegistry && this.managerAgent) {
      try {
        const { activeWorkers, managerProfile } =
          await this.syncDynamicOfficeSettings();
        const runtimeManager = managerProfile
          ? new AriaManagerAgent(this.providerRegistry, managerProfile)
          : this.managerAgent;

        const activeSpecialists = activeWorkers
          .filter((w) => w.id !== 'manager')
          .map((w) => ({
            id: w.id,
            displayName: w.display_name,
            roleTitle: w.role_title,
            division: w.division,
          }));

        const budgetGuard = new TokenBudgetGuard(this.maxTokensPerTask);
        const aiResult = await runtimeManager.createPlan({
          projectName: project.name,
          instruction: task.prompt,
          projectMemory: projectMemoryText || undefined,
          repoMapSnippet: compactMap || undefined,
          activeSpecialists,
          budgetGuard,
          hooks: {
            onVisualStateChange: (ev) =>
              this.hub.emitAgentVisualState({ taskId: task.id, ...ev }),
            onTokenUsage: async (u) => {
              await this.tasksRepo.addTaskTokenUsage({
                taskId: task.id,
                inputTokens: u.inputTokens,
                outputTokens: u.outputTokens,
                cachedTokens: u.cachedTokens,
              });
              await this.hub.emitTokenUpdated({
                taskId: task.id,
                agentId: u.agentId,
                inputTokens: u.inputTokens,
                outputTokens: u.outputTokens,
                cachedTokens: u.cachedTokens,
              });
            },
            onActivityLog: (log) =>
              this.logsRepo.appendActivityLog({
                taskId: task.id,
                ...log,
              }),
          },
        });

        steps = aiResult.plan.steps;
        planSummary = `${aiResult.plan.summary} (Risiko: ${aiResult.plan.estimatedRisk.toUpperCase()})`;
        plannerSource = `${runtimeManager.profile.provider}/${runtimeManager.profile.model}`;
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[AriaManagerAgent] Gagal memanggil Gemini (${errMsg}), menggunakan fallback planner.`,
        );
        steps = this.draftHeuristicSteps(
          task.prompt,
          repoPreviewLines.slice(0, 6),
        );
        planSummary = `Fallback planner digunakan (${errMsg.slice(0, 120)})`;
      }
    } else {
      steps = this.draftHeuristicSteps(
        task.prompt,
        repoPreviewLines.slice(0, 6),
      );
      planSummary = 'Mode planner heuristik (GOOGLE_GENERATIVE_AI_API_KEY belum diisi).';
    }

    const planMarkdown = [
      `### 📋 Rencana Kerja Aria (${plannerSource}) — ${project.name}`,
      `**Ringkasan:** ${planSummary}`,
      `**Instruksi:** ${task.prompt}`,
      folderExists
        ? `**Workspace Lokal:** \`${project.local_path}\` (${repoPreviewLines.length} file terindeks *read-only*)`
        : `⚠️ **Catatan:** Folder \`${project.local_path}\` tidak ditemukan di PC ini.`,
      '',
      '**Pembagian Tugas Spesialis:**',
      ...steps.map((s) => {
        const filesNote =
          s.targetFiles.length > 0
            ? ` — Target: \`${s.targetFiles.join('`, `')}\``
            : '';
        return `- **#${s.stepOrder} [@${s.assignedAgent}]** ${s.title}${filesNote}`;
      }),
      '',
      '_Mode Keamanan: Kode tidak disentuh sebelum Anda menekan **Jalankan Plan**, dan seluruh eksekusi diisolasi pada Git branch terpisah._',
    ].join('\n');

    await this.tasksRepo.saveTaskPlanAndSteps({
      taskId: task.id,
      planMarkdown,
      steps,
    });

    await this.hub.emitAgentVisualState({
      taskId: task.id,
      agentId: 'manager',
      state: 'IDLE',
      targetZone: 'desk',
      bubbleText: `Plan siap (${plannerSource}) — Menunggu approval Boss...`,
    });

    const updatedTask = await this.requireTask(task.id);
    const savedSteps = await this.tasksRepo.listTaskSteps(task.id);

    await this.hub.notifyAllChannels({
      task: updatedTask,
      project,
      steps: savedSteps,
      headline: `📝 Rencana kerja Aria (${plannerSource}) untuk "${project.name}" siap di-review!`,
      extraNotes: planSummary,
    });
  }

  private async handleApprovePlan(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    if (!cmd.task_id) throw new Error('task_id wajib diisi untuk APPROVE_PLAN.');
    const task = await this.requireTask(cmd.task_id);

    if (task.status !== 'WAITING_APPROVAL') {
      return; // Idempotent lock: abaikan klik ganda Web + Telegram
    }

    const sandbox = new PathSandbox(project.local_path);
    const git = new GitBranchService(sandbox);

    let branchName: string | null = null;
    let gitNote = '';

    if (await this.directoryExists(project.local_path)) {
      const prep = await git.prepareTaskBranch(task.id);
      branchName = prep.branchName;
      if (prep.warning) {
        gitNote = prep.warning;
      }
    }

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'IN_PROGRESS',
      gitBranch: branchName,
    });

    const steps = await this.tasksRepo.listTaskSteps(task.id);
    const involvedAgents = Array.from(
      new Set(['manager', ...steps.map((s) => s.assigned_agent)]),
    );

    // 1. Briefing di Ruang Meeting
    for (const agentId of involvedAgents) {
      await this.hub.emitAgentVisualState({
        taskId: task.id,
        agentId,
        state: 'BRIEFING',
        targetZone: 'meeting',
        bubbleText:
          agentId === 'manager'
            ? `Membagi tugas di branch ${branchName ?? 'lokal'}...`
            : 'Mendengarkan briefing Aria...',
      });
    }
    await sleep(1200);

    // 2. Eksekusi Bertahap Tiap Spesialis (Phase 3B: Surgical File Editing Nyata di Safety Branch)
    const folderExists = await this.directoryExists(project.local_path);
    const memories = await this.projectsRepo.getProjectMemories(project.id);
    const projectMemoryText = memories
      .map((m) => `## ${m.memory_key}\n${m.content}`)
      .join('\n\n');

    const budgetGuard = new TokenBudgetGuard(this.maxTokensPerTask);
    const handoverNotes: string[] = [];
    const { characterMap } = await this.syncDynamicOfficeSettings();

    for (const step of steps) {
      await this.tasksRepo.updateStepStatus({
        stepId: step.id,
        status: 'RUNNING',
      });

      await this.hub.emitAgentVisualState({
        taskId: task.id,
        agentId: step.assigned_agent,
        state: 'WORKING',
        targetZone: 'desk',
        bubbleText: step.title,
      });

      if (this.providerRegistry && folderExists) {
        try {
          const specialist = createSpecialistAgent(
            step.assigned_agent,
            this.providerRegistry,
            characterMap.get(step.assigned_agent),
          );

          const onToolActivity = (bubbleText: string) =>
            this.hub.emitAgentVisualState({
              taskId: task.id,
              agentId: step.assigned_agent,
              state: 'WORKING',
              targetZone: bubbleText.includes('Menjalankan')
                ? 'server_rack'
                : 'desk',
              bubbleText,
            });

          const workspaceTools = buildWorkspaceToolsForAgent(
            step.assigned_agent,
            {
              projectRootPath: project.local_path,
              onToolActivity,
              onSaveProjectMemory: async (memoryKey, content) => {
                await this.projectsRepo.upsertProjectMemory({
                  projectId: project.id,
                  memoryKey,
                  content,
                  updatedByAgent: step.assigned_agent,
                });
              },
            },
          );

          const mcpTools =
            this.mcpManager && specialist.profile.allowedMcpServers.length > 0
              ? await this.mcpManager.getToolsForServers(
                  specialist.profile.allowedMcpServers,
                  { onToolActivity },
                )
              : {};

          const tools = { ...workspaceTools, ...mcpTools };

          const stepPrompt = [
            `Project: ${project.name}`,
            `Instruksi Utama Boss: ${task.prompt}`,
            `Sub-Task Anda (#${step.step_order}): ${step.title}`,
            step.target_files.length > 0
              ? `File Target Utama: ${step.target_files.join(', ')}`
              : 'File Target: Gunakan get_repo_map jika perlu memilih file relevan.',
            handoverNotes.length > 0
              ? `Catatan dari Spesialis Sebelumnya:\n${handoverNotes.join('\n')}`
              : '',
            'Laksanakan sub-task ini secara langsung, hemat token, dan laporkan ringkasannya.',
          ]
            .filter(Boolean)
            .join('\n\n');

          const runRes = await specialist.run({
            userPrompt: stepPrompt,
            projectMemory: projectMemoryText || undefined,
            tools,
            budgetGuard,
            hooks: {
              onVisualStateChange: (ev) =>
                this.hub.emitAgentVisualState({ taskId: task.id, ...ev }),
              onTokenUsage: async (u) => {
                await this.tasksRepo.addTaskTokenUsage({
                  taskId: task.id,
                  inputTokens: u.inputTokens,
                  outputTokens: u.outputTokens,
                  cachedTokens: u.cachedTokens,
                });
                await this.hub.emitTokenUpdated({
                  taskId: task.id,
                  agentId: u.agentId,
                  inputTokens: u.inputTokens,
                  outputTokens: u.outputTokens,
                  cachedTokens: u.cachedTokens,
                });
              },
              onActivityLog: (log) =>
                this.logsRepo.appendActivityLog({
                  taskId: task.id,
                  ...log,
                }),
            },
          });

          const conciseNote = runRes.text.trim().slice(0, 600);
          handoverNotes.push(
            `- [#${step.step_order} @${step.assigned_agent}]: ${conciseNote}`,
          );

          await this.tasksRepo.updateStepStatus({
            stepId: step.id,
            status: 'DONE',
            outputNotes: conciseNote,
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          await this.tasksRepo.updateStepStatus({
            stepId: step.id,
            status: 'FAILED',
            outputNotes: errMsg,
          });
          await this.tasksRepo.updateTaskStatus({
            taskId: task.id,
            status: 'FAILED',
            resultSummary: `Gagal pada langkah #${step.step_order} (@${step.assigned_agent}): ${errMsg}`,
          });
          throw err;
        }
      } else {
        await this.logsRepo.appendActivityLog({
          taskId: task.id,
          agentId: step.assigned_agent,
          model: 'dry-run-runner',
          actionType: 'STEP_EXEC',
          message: `[Dry-Run] Langkah #${step.step_order}: ${step.title}`,
        });
        await sleep(700);
        await this.tasksRepo.updateStepStatus({
          stepId: step.id,
          status: 'DONE',
          outputNotes: 'Dry-run selesai (API Key Gemini atau folder lokal tidak aktif).',
        });
      }
    }

    // 3. Auto-Commit di Safety Branch & Verifikasi Diff di Server Rack
    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'VERIFYING',
    });

    await this.hub.emitAgentVisualState({
      taskId: task.id,
      agentId: 'backend',
      state: 'WORKING',
      targetZone: 'server_rack',
      bubbleText: 'Menyimpan commit di safety branch & memeriksa diff...',
    });

    let committed = false;
    if (branchName && folderExists) {
      committed = await git.commitAllTaskChanges(
        `feat(ai-office): ${task.prompt.slice(0, 60)}`,
      );
    }

    const diffSummary = branchName
      ? await git.getDiffStatSummary(project.default_branch)
      : gitNote || 'Mode non-Git.';

    const diffPatch = branchName
      ? await git.getUnifiedDiffPatch(project.default_branch)
      : null;

    const summaryText = [
      branchName
        ? `Safety branch aktif: \`${branchName}\` (${committed ? 'Perubahan di-commit otomatis' : 'Tidak ada file baru di-commit'})`
        : 'Berjalan tanpa Git branch.',
      `Ringkasan Diff:\n${diffSummary}`,
      handoverNotes.length > 0 ? `\nCatatan Tim:\n${handoverNotes.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'REVIEW_READY',
      resultSummary: summaryText,
      diffPatch,
    });

    // 4. Selesai & Kembali ke Lounge
    for (const agentId of involvedAgents) {
      await this.hub.emitAgentVisualState({
        taskId: task.id,
        agentId,
        state: 'CELEBRATING',
        targetZone: 'lounge',
        bubbleText: 'Tugas siap di-review Boss!',
      });
    }

    const readyTask = await this.requireTask(task.id);
    const finalSteps = await this.tasksRepo.listTaskSteps(task.id);

    await this.hub.notifyAllChannels({
      task: readyTask,
      project,
      steps: finalSteps,
      headline: `✅ Eksekusi selesai di branch ${branchName ?? 'lokal'} — Menunggu keputusan Merge / Rollback.`,
      extraNotes: summaryText,
    });
  }

  private async handleMergeBranch(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    if (!cmd.task_id) throw new Error('task_id wajib diisi untuk MERGE_BRANCH.');
    const task = await this.requireTask(cmd.task_id);

    if (task.status !== 'REVIEW_READY') return;

    let mergedNote = 'Status ditandai Merged.';
    if (task.git_branch && (await this.directoryExists(project.local_path))) {
      const git = new GitBranchService(new PathSandbox(project.local_path));
      const { mergedInto } = await git.mergeTaskBranchInto(
        task.git_branch,
        project.default_branch,
      );
      mergedNote = `Branch \`${task.git_branch}\` berhasil di-merge ke \`${mergedInto}\` dan dibersihkan.`;
    }

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'MERGED',
      resultSummary: mergedNote,
    });

    // Auto-update Project Memory pasca-Merge (0 token Gemini tambahan!)
    if (await this.directoryExists(project.local_path)) {
      await this.memoryUpdater.refreshAfterMerge({ project, task });
    }

    await this.resetTeamToLounge(task.id);
    const updated = await this.requireTask(task.id);

    await this.hub.notifyAllChannels({
      task: updated,
      project,
      headline: `🔀 Berhasil Merge! ${mergedNote}`,
    });
  }

  private async handleRollbackBranch(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    if (!cmd.task_id)
      throw new Error('task_id wajib diisi untuk ROLLBACK_BRANCH.');
    const task = await this.requireTask(cmd.task_id);

    if (task.status !== 'REVIEW_READY' && task.status !== 'FAILED') return;

    let rollbackNote = 'Tugas di-rollback.';
    if (task.git_branch && (await this.directoryExists(project.local_path))) {
      const git = new GitBranchService(new PathSandbox(project.local_path));
      const { returnedTo } = await git.rollbackTaskBranch(
        task.git_branch,
        project.default_branch,
      );
      rollbackNote = `Branch \`${task.git_branch}\` dihapus bersih, kembali ke \`${returnedTo}\`.`;
    }

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'ROLLED_BACK',
      resultSummary: rollbackNote,
    });

    await this.resetTeamToLounge(task.id);
    const updated = await this.requireTask(task.id);

    await this.hub.notifyAllChannels({
      task: updated,
      project,
      headline: `⏪ Rollback selesai! ${rollbackNote}`,
    });
  }

  private async handleCancelTask(
    cmd: TaskCommandRow,
    project: ProjectRow,
  ): Promise<void> {
    if (!cmd.task_id) throw new Error('task_id wajib diisi untuk CANCEL_TASK.');
    const task = await this.requireTask(cmd.task_id);

    if (
      task.status === 'MERGED' ||
      task.status === 'ROLLED_BACK' ||
      task.status === 'CANCELLED'
    ) {
      return;
    }

    if (task.git_branch && (await this.directoryExists(project.local_path))) {
      const git = new GitBranchService(new PathSandbox(project.local_path));
      await git.rollbackTaskBranch(task.git_branch, project.default_branch);
    }

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'CANCELLED',
      resultSummary: `Dibatalkan oleh Boss via ${cmd.source_channel.toUpperCase()}.`,
    });

    await this.resetTeamToLounge(task.id);
    const updated = await this.requireTask(task.id);

    await this.hub.notifyAllChannels({
      task: updated,
      project,
      headline: `🛑 Tugas dibatalkan.`,
    });
  }

  private draftHeuristicSteps(
    prompt: string,
    repoSample: string[],
  ): PlannedStepItem[] {
    const lower = prompt.toLowerCase();
    const steps: PlannedStepItem[] = [
      {
        stepOrder: 1,
        assignedAgent: 'researcher',
        title: 'Analisis konteks kode terkait & dokumentasi referensi',
        targetFiles: repoSample.slice(0, 2),
      },
    ];

    let order = 2;
    const mentionsUi =
      /ui|halaman|page|tombol|button|chart|modal|tabel|filter|css|tailwind|tampilan|komponen|frontend/i.test(
        lower,
      );
    const mentionsBackend =
      /api|backend|database|query|sql|supabase|controller|auth|route|validasi|server/i.test(
        lower,
      );

    if (mentionsUi || !mentionsBackend) {
      steps.push({
        stepOrder: order++,
        assignedAgent: 'frontend',
        title: 'Implementasi & pembaruan komponen UI / Frontend',
        targetFiles: [],
      });
    }

    if (mentionsBackend) {
      steps.push({
        stepOrder: order++,
        assignedAgent: 'backend',
        title: 'Pembaruan logika API / Backend & validasi tipe data',
        targetFiles: [],
      });
    }

    steps.push({
      stepOrder: order,
      assignedAgent: 'backend',
      title: 'Verifikasi kompilasi TypeScript & pemeriksaan Git diff',
      targetFiles: [],
    });

    return steps;
  }

  private async resetTeamToLounge(taskId: string): Promise<void> {
    const coreIds = ['manager', 'researcher', 'frontend', 'backend'];
    const stepAgents: string[] = [];
    try {
      const steps = await this.tasksRepo.listTaskSteps(taskId);
      for (const s of steps) {
        stepAgents.push(s.assigned_agent);
      }
    } catch {
      // Abaikan jika gagal mengambil daftar steps
    }
    const allAgents = Array.from(new Set([...coreIds, ...stepAgents]));
    for (const agentId of allAgents) {
      await this.hub.emitAgentVisualState({
        taskId,
        agentId,
        state: 'IDLE',
        targetZone: 'lounge',
      });
    }
  }

  private async requireTask(taskId: string): Promise<TaskRow> {
    const task = await this.tasksRepo.getTaskById(taskId);
    if (!task) throw new Error(`Task '${taskId}' tidak ditemukan.`);
    return task;
  }

  private async syncDynamicOfficeSettings() {
    const characterMap = new Map<string, OfficeCharacterRow>();
    let activeWorkers: OfficeCharacterRow[] = [];

    try {
      const [providers, workers] = await Promise.all([
        this.settingsRepo.listProviders(),
        this.settingsRepo.listActiveAiWorkers(),
      ]);

      if (this.providerRegistry) {
        this.providerRegistry.syncDynamicProviders(
          providers.map((p) => ({
            id: p.id,
            sdkType: p.sdk_type,
            baseUrl: p.base_url,
            envKeyName: p.env_key_name,
            isEnabled: p.is_enabled,
          })),
        );
      }

      activeWorkers = workers;
      for (const w of workers) {
        characterMap.set(w.id, w);
      }
    } catch (err) {
      console.warn(
        '[CommandDispatcher] Gagal memuat pengaturan AI dinamis, menggunakan profil default:',
        err instanceof Error ? err.message : String(err),
      );
    }

    const dbManager = characterMap.get('manager');
    const baseManager = getStaffProfile('manager');
    const managerProfile =
      dbManager && dbManager.provider_id
        ? {
            ...baseManager,
            displayName: dbManager.display_name,
            roleTitle: dbManager.role_title,
            provider: dbManager.provider_id,
            model: dbManager.model_id,
          }
        : undefined;

    return { activeWorkers, characterMap, managerProfile };
  }

  private async directoryExists(dirPath: string): Promise<boolean> {
    try {
      const stat = await fs.stat(dirPath);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }
}
