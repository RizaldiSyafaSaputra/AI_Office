import fs from 'node:fs/promises';
import {
  CreateTaskPayloadSchema,
  RevisePlanPayloadSchema,
  type PlannedStepItem,
} from '@office/contracts';
import {
  createCommandsRepository,
  createLogsRepository,
  createProjectsRepository,
  createTasksRepository,
  type OfficeSupabaseClient,
  type ProjectRow,
  type TaskCommandRow,
  type TaskRow,
} from '@office/database';
import {
  GitBranchService,
  PathSandbox,
  RepoMapBuilder,
} from '@office/workspace-tools';
import { NotificationHub } from './NotificationHub';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Satu pintu pemroses seluruh perintah (baik dari Web Command Console maupun Telegram Bot).
 * Mengimplementasikan Approval Gate, Git Auto-Branch Isolation, & Sinkronisasi 2 Arah.
 */
export class CommandDispatcher {
  private readonly commandsRepo;
  private readonly tasksRepo;
  private readonly projectsRepo;
  private readonly logsRepo;

  constructor(
    client: OfficeSupabaseClient,
    private readonly hub: NotificationHub,
  ) {
    this.commandsRepo = createCommandsRepository(client);
    this.tasksRepo = createTasksRepository(client);
    this.projectsRepo = createProjectsRepository(client);
    this.logsRepo = createLogsRepository(client);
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

    let repoPreviewLines: string[] = [];
    const folderExists = await this.directoryExists(project.local_path);

    if (folderExists) {
      const sandbox = new PathSandbox(project.local_path);
      const mapper = new RepoMapBuilder(sandbox);
      const compactMap = await mapper.buildCompactMap({
        maxDepth: 3,
        maxFiles: 25,
      });
      repoPreviewLines = compactMap.split('\n').filter(Boolean).slice(0, 6);
    }

    const steps = this.draftHeuristicSteps(task.prompt, repoPreviewLines);
    const planMarkdown = [
      `### 📋 Rencana Kerja Aria — ${project.name}`,
      `**Instruksi:** ${task.prompt}`,
      folderExists
        ? `**Workspace Lokal:** \`${project.local_path}\` (${repoPreviewLines.length}+ file terindeks secara *read-only*)`
        : `⚠️ **Catatan:** Folder \`${project.local_path}\` tidak ditemukan di PC ini.`,
      '',
      '**Pembagian Tugas Spesialis:**',
      ...steps.map(
        (s) => `- **#${s.stepOrder} [@${s.assignedAgent}]** ${s.title}`,
      ),
      '',
      '_Mode Keamanan: Kode tidak akan disentuh sebelum Anda menekan **Jalankan Plan**, dan seluruh eksekusi diisolasi pada Git branch terpisah._',
    ].join('\n');

    await this.tasksRepo.saveTaskPlanAndSteps({
      taskId: task.id,
      planMarkdown,
      steps,
    });

    await this.logsRepo.appendActivityLog({
      taskId: task.id,
      agentId: 'manager',
      model: 'phase2-planner',
      actionType: 'PLAN_DRAFTED',
      message: `Rencana kerja (${steps.length} langkah) siap menunggu persetujuan Boss.`,
    });

    await this.hub.emitAgentVisualState({
      taskId: task.id,
      agentId: 'manager',
      state: 'IDLE',
      targetZone: 'desk',
      bubbleText: 'Menunggu klik [Jalankan Plan] dari Boss...',
    });

    const updatedTask = await this.requireTask(task.id);
    const savedSteps = await this.tasksRepo.listTaskSteps(task.id);

    await this.hub.notifyAllChannels({
      task: updatedTask,
      project,
      steps: savedSteps,
      headline: `📝 Rencana kerja untuk "${project.name}" siap di-review!`,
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

    // 2. Eksekusi Bertahap Tiap Spesialis (Dry-Run Safe Pipeline di Phase 2; LLM Execution di Phase 3)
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

      await this.logsRepo.appendActivityLog({
        taskId: task.id,
        agentId: step.assigned_agent,
        model: 'phase2-runner',
        actionType: 'STEP_EXEC',
        message: `[Phase 2 Safe Pipeline] Menyiapkan langkah #${step.step_order}: ${step.title}`,
      });

      await sleep(900);

      await this.tasksRepo.updateStepStatus({
        stepId: step.id,
        status: 'DONE',
        outputNotes:
          'Alur eksekusi & Git sandbox terverifikasi (siap disambungkan ke eksekutor Gemini pada Phase 3).',
      });
    }

    // 3. Verifikasi di Server Rack
    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'VERIFYING',
    });

    await this.hub.emitAgentVisualState({
      taskId: task.id,
      agentId: 'backend',
      state: 'WORKING',
      targetZone: 'server_rack',
      bubbleText: 'Memeriksa status Git diff & build...',
    });
    await sleep(700);

    const diffSummary = branchName
      ? await git.getDiffStatSummary(project.default_branch)
      : gitNote || 'Mode non-Git.';

    const summaryText = [
      branchName
        ? `Safety branch aktif: \`${branchName}\``
        : 'Berjalan tanpa Git branch.',
      `Ringkasan Diff: ${diffSummary}`,
    ].join('\n');

    await this.tasksRepo.updateTaskStatus({
      taskId: task.id,
      status: 'REVIEW_READY',
      resultSummary: summaryText,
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
    for (const agentId of ['manager', 'researcher', 'frontend', 'backend']) {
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

  private async directoryExists(dirPath: string): Promise<boolean> {
    try {
      const stat = await fs.stat(dirPath);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }
}
