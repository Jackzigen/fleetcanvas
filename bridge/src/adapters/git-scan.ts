import { execFile } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  ConflictParticipant,
  FileConflict,
  GitFileChange,
  PresenceRecord,
  WorkspaceNode
} from '../types.js';
import { deriveModulePath, normalizeRelativePath } from '../types.js';

const execFileAsync = promisify(execFile);

export type GitCommandRunner = (
  args: string[],
  cwd: string,
  timeoutMs: number
) => Promise<{ stdout: string; stderr: string }>;

export interface GitWorkspaceScanResult {
  workspaceId: string;
  workspacePath: string;
  isGitRepo: boolean;
  repoKey: string | null;
  branch: string | null;
  dirtyFiles: GitFileChange[];
  modules: string[];
  scannedAt: number;
  error?: string;
}

const defaultGitRunner: GitCommandRunner = async (args, cwd, timeoutMs) => {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0'
    }
  });
  return { stdout, stderr };
};

/**
 * Parses `git status --porcelain=v1 -uall` output into structured file changes.
 */
export function parseGitStatusPorcelain(output: string): GitFileChange[] {
  const changes: GitFileChange[] = [];
  const seen = new Set<string>();

  for (const rawLine of output.split(/\r?\n/)) {
    if (rawLine.length < 4) continue;
    const statusCode = rawLine.slice(0, 2);
    let rawPath = rawLine.slice(3).trim();
    if (!rawPath) continue;

    // Handle rename format: `old/path -> new/path`
    const arrowIndex = rawPath.indexOf(' -> ');
    if (arrowIndex !== -1) {
      rawPath = rawPath.slice(arrowIndex + 4).trim();
    }
    // Strip surrounding quotes if Git quoted special chars
    if (rawPath.startsWith('"') && rawPath.endsWith('"') && rawPath.length >= 2) {
      rawPath = rawPath.slice(1, -1).replace(/\\"/g, '"');
    }

    const filePath = normalizeRelativePath(rawPath);
    if (!filePath || seen.has(filePath)) continue;
    seen.add(filePath);

    const indexStatus = statusCode[0] ?? ' ';
    const untracked = statusCode === '??';
    const staged = !untracked && indexStatus !== ' ' && indexStatus !== '?';

    changes.push({
      filePath,
      statusCode,
      added: 0,
      removed: 0,
      staged,
      untracked
    });
  }

  return changes;
}

/**
 * Parses `git diff --numstat` output into a per-file line delta map.
 */
export function parseGitDiffNumstat(output: string): Map<string, { added: number; removed: number }> {
  const map = new Map<string, { added: number; removed: number }>();

  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const parts = rawLine.split('\t');
    if (parts.length < 3) continue;
    const addedRaw = parts[0] ?? '0';
    const removedRaw = parts[1] ?? '0';
    const filePart = parts.slice(2).join('\t').trim();
    if (!filePart) continue;

    const added = addedRaw === '-' ? 0 : Number.parseInt(addedRaw, 10) || 0;
    const removed = removedRaw === '-' ? 0 : Number.parseInt(removedRaw, 10) || 0;
    const filePath = normalizeRelativePath(filePart);
    const prev = map.get(filePath);
    map.set(filePath, {
      added: (prev?.added ?? 0) + added,
      removed: (prev?.removed ?? 0) + removed
    });
  }

  return map;
}

/**
 * Scans one workspace directory for Git worktree status and diff stats.
 * Safely degrades (never throws) for non-Git folders, empty dirs, or missing paths.
 */
export async function scanWorkspaceGit(
  workspaceId: string,
  workspacePath: string,
  options?: { runner?: GitCommandRunner; timeoutMs?: number; now?: number }
): Promise<GitWorkspaceScanResult> {
  const runner = options?.runner ?? defaultGitRunner;
  const timeoutMs = options?.timeoutMs ?? 2500;
  const scannedAt = options?.now ?? Date.now();

  if (!workspacePath || !existsSync(workspacePath)) {
    return {
      workspaceId,
      workspacePath,
      isGitRepo: false,
      repoKey: null,
      branch: null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: '目录不存在或路径为空'
    };
  }

  let commonDirRaw = '';
  try {
    const commonDirResult = await runner(['rev-parse', '--git-common-dir'], workspacePath, timeoutMs);
    commonDirRaw = commonDirResult.stdout.trim();
  } catch {
    // Non-Git folder workspace: valid scenario, degrade cleanly.
    return {
      workspaceId,
      workspacePath,
      isGitRepo: false,
      repoKey: null,
      branch: null,
      dirtyFiles: [],
      modules: [],
      scannedAt
    };
  }

  const resolvedCommonDir = commonDirRaw
    ? path.resolve(workspacePath, commonDirRaw)
    : path.resolve(workspacePath);
  let repoKey = resolvedCommonDir;
  try {
    repoKey = realpathSync(resolvedCommonDir);
  } catch {
    // Keep resolved path when running against mocked runners or virtual paths
  }

  const [branchRes, statusRes, unstagedRes, stagedRes] = await Promise.allSettled([
    runner(['rev-parse', '--abbrev-ref', 'HEAD'], workspacePath, timeoutMs),
    runner(['status', '--porcelain=v1', '-uall'], workspacePath, timeoutMs),
    runner(['diff', '--numstat'], workspacePath, timeoutMs),
    runner(['diff', '--cached', '--numstat'], workspacePath, timeoutMs)
  ]);

  const branch =
    branchRes.status === 'fulfilled' ? branchRes.value.stdout.trim() || null : null;

  const dirtyFiles =
    statusRes.status === 'fulfilled' ? parseGitStatusPorcelain(statusRes.value.stdout) : [];

  const unstagedStats =
    unstagedRes.status === 'fulfilled'
      ? parseGitDiffNumstat(unstagedRes.value.stdout)
      : new Map<string, { added: number; removed: number }>();
  const stagedStats =
    stagedRes.status === 'fulfilled'
      ? parseGitDiffNumstat(stagedRes.value.stdout)
      : new Map<string, { added: number; removed: number }>();

  for (const file of dirtyFiles) {
    const u = unstagedStats.get(file.filePath);
    const s = stagedStats.get(file.filePath);
    file.added = (u?.added ?? 0) + (s?.added ?? 0);
    file.removed = (u?.removed ?? 0) + (s?.removed ?? 0);
  }

  const moduleSet = new Set<string>();
  for (const file of dirtyFiles) {
    const mod = deriveModulePath(file.filePath);
    if (mod) moduleSet.add(mod);
  }

  return {
    workspaceId,
    workspacePath,
    isGitRepo: true,
    repoKey,
    branch,
    dirtyFiles,
    modules: Array.from(moduleSet).sort(),
    scannedAt
  };
}

/**
 * Pure cross-worktree file collision detector.
 * Compares dirty file sets across all Git worktrees belonging to the same repository (`repoKey`).
 * Intersection across >= 2 distinct worktrees emits a FileConflict event.
 */
export function detectWorktreeConflicts(
  workspaces: WorkspaceNode[],
  agents: PresenceRecord[],
  existingConflicts: readonly FileConflict[] = [],
  now: number = Date.now()
): FileConflict[] {
  const previousById = new Map<string, FileConflict>();
  for (const conflict of existingConflicts) {
    previousById.set(conflict.id, conflict);
  }

  // Group active Git workspaces by canonical repository key
  const byRepo = new Map<string, WorkspaceNode[]>();
  for (const ws of workspaces) {
    if (!ws.isGitRepo || !ws.repoKey) continue;
    const list = byRepo.get(ws.repoKey) ?? [];
    list.push(ws);
    byRepo.set(ws.repoKey, list);
  }

  // Index agents by workspaceId (prefer active non-disconnected agents)
  const agentsByWorkspace = new Map<string, PresenceRecord[]>();
  for (const agent of agents) {
    if (!agent.workspaceId || agent.state === 'disconnected') continue;
    const list = agentsByWorkspace.get(agent.workspaceId) ?? [];
    list.push(agent);
    agentsByWorkspace.set(agent.workspaceId, list);
  }

  const conflicts: FileConflict[] = [];

  for (const [repoKey, repoWorkspaces] of byRepo.entries()) {
    if (repoWorkspaces.length < 2) continue;

    // filePath -> list of workspaces touching that file
    const fileToWorkspaces = new Map<string, WorkspaceNode[]>();
    for (const ws of repoWorkspaces) {
      const uniqueFiles = new Set(ws.dirtyFiles.map((f) => normalizeRelativePath(f.filePath)));
      for (const filePath of uniqueFiles) {
        if (!filePath) continue;
        const touching = fileToWorkspaces.get(filePath) ?? [];
        touching.push(ws);
        fileToWorkspaces.set(filePath, touching);
      }
    }

    for (const [filePath, touchingWorkspaces] of fileToWorkspaces.entries()) {
      if (touchingWorkspaces.length < 2) continue;

      const participants: ConflictParticipant[] = [];
      let hasActiveWorkingAgent = false;

      for (const ws of touchingWorkspaces) {
        const wsAgents = agentsByWorkspace.get(ws.id) ?? [];
        if (wsAgents.length === 0) {
          participants.push({
            agentId: `worktree:${ws.id}`,
            agentName: ws.branch ?? ws.name,
            workspaceId: ws.id,
            workspaceName: ws.name,
            branch: ws.branch
          });
        } else {
          for (const agent of wsAgents) {
            if (agent.state === 'working' || agent.state === 'waiting' || agent.state === 'blocked') {
              hasActiveWorkingAgent = true;
            }
            participants.push({
              agentId: agent.id,
              agentName: agent.name,
              workspaceId: ws.id,
              workspaceName: ws.name,
              branch: ws.branch
            });
          }
        }
      }

      const conflictId = `${repoKey}::${filePath}`;
      const existing = previousById.get(conflictId);

      conflicts.push({
        id: conflictId,
        repoKey,
        filePath,
        severity: hasActiveWorkingAgent || touchingWorkspaces.length >= 2 ? 'critical' : 'warning',
        participants,
        detectedAt: existing?.detectedAt ?? now,
        lastSeenAt: now
      });
    }
  }

  return conflicts.sort((a, b) => a.filePath.localeCompare(b.filePath));
}

export interface GitScanAdapterOptions {
  intervalMs?: number;
  timeoutMs?: number;
  runner?: GitCommandRunner;
  getWorkspaces: () => Array<{ id: string; path: string; hostId: string | null }>;
  onScanResults: (results: GitWorkspaceScanResult[]) => void;
  onError?: (error: Error) => void;
}

/**
 * Tier 1C Adapter: polls local worktrees every 2 seconds (configurable)
 * to feed real dirty-file sets and collision signals into the state machine.
 */
export class GitScanAdapter {
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private readonly runner: GitCommandRunner;
  private readonly getWorkspaces: GitScanAdapterOptions['getWorkspaces'];
  private readonly onScanResults: GitScanAdapterOptions['onScanResults'];
  private readonly onError?: GitScanAdapterOptions['onError'];

  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  constructor(options: GitScanAdapterOptions) {
    this.intervalMs = options.intervalMs ?? 2000;
    this.timeoutMs = options.timeoutMs ?? 2500;
    this.runner = options.runner ?? defaultGitRunner;
    this.getWorkspaces = options.getWorkspaces;
    this.onScanResults = options.onScanResults;
    this.onError = options.onError;
  }

  async scanOnce(now = Date.now()): Promise<GitWorkspaceScanResult[]> {
    if (this.inFlight) return [];
    this.inFlight = true;
    try {
      const targets = this.getWorkspaces().filter(
        (ws) => Boolean(ws.path) && (ws.hostId === null || ws.hostId === 'local')
      );
      if (targets.length === 0) {
        this.onScanResults([]);
        return [];
      }

      const results = await Promise.all(
        targets.map((ws) =>
          scanWorkspaceGit(ws.id, ws.path, {
            runner: this.runner,
            timeoutMs: this.timeoutMs,
            now
          })
        )
      );
      this.onScanResults(results);
      return results;
    } catch (error) {
      this.onError?.(error instanceof Error ? error : new Error(String(error)));
      return [];
    } finally {
      this.inFlight = false;
    }
  }

  start(): void {
    if (this.timer) return;
    void this.scanOnce();
    this.timer = setInterval(() => {
      void this.scanOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
