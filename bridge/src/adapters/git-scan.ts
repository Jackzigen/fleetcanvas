import { execFile } from 'node:child_process';
import { existsSync, lstatSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  ConflictParticipant,
  CursorState,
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

export type GitScanOutcomeStatus = 'ok' | 'not-git' | 'error';

export interface GitWorkspaceScanResult {
  workspaceId: string;
  workspacePath: string;
  status?: GitScanOutcomeStatus;
  isGitRepo: boolean;
  repoKey: string | null;
  worktreeKey?: string | null;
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
      GIT_TERMINAL_PROMPT: '0',
      LC_ALL: 'C'
    }
  });
  return { stdout, stderr };
};

function normalizeGitPath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

function resolveCanonicalPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function extractErrorDetails(error: unknown): {
  message: string;
  stderr: string;
  code: string | number | undefined;
  exitCode: number | undefined;
  killed: boolean;
  signal: string | null;
} {
  if (typeof error === 'object' && error !== null) {
    const rec = error as {
      message?: unknown;
      stderr?: unknown;
      code?: unknown;
      status?: unknown;
      killed?: unknown;
      signal?: unknown;
    };
    const code =
      typeof rec.code === 'string' || typeof rec.code === 'number' ? rec.code : undefined;
    const exitCode =
      typeof rec.code === 'number'
        ? rec.code
        : typeof rec.status === 'number'
          ? rec.status
          : undefined;
    return {
      message: typeof rec.message === 'string' ? rec.message : String(error),
      stderr: typeof rec.stderr === 'string' ? rec.stderr : '',
      code,
      exitCode,
      killed: rec.killed === true,
      signal: typeof rec.signal === 'string' ? rec.signal : null
    };
  }
  return {
    message: String(error),
    stderr: '',
    code: undefined,
    exitCode: undefined,
    killed: false,
    signal: null
  };
}

function checkGitEntryAtDir(dir: string): 'present' | 'absent' | 'inaccessible' {
  try {
    lstatSync(path.join(dir, '.git'));
    return 'present';
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      return 'absent';
    }
    return 'inaccessible';
  }
}

function inspectGitMetadataPresence(workspacePath: string): 'present' | 'absent' | 'inaccessible' {
  const rawResolved = path.resolve(workspacePath);
  const rawCheck = checkGitEntryAtDir(rawResolved);
  if (rawCheck !== 'absent') {
    return rawCheck;
  }

  let current = resolveCanonicalPath(workspacePath);
  while (true) {
    const check = checkGitEntryAtDir(current);
    if (check !== 'absent') {
      return check;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return 'absent';
    }
    current = parent;
  }
}

function isConfirmedNotGitRepoError(error: unknown, workspacePath: string): boolean {
  const details = extractErrorDetails(error);
  if (
    details.killed ||
    details.signal !== null ||
    details.code === 'ETIMEDOUT' ||
    details.code === 'ENOENT' ||
    details.code === 'EACCES' ||
    details.code === 'EPERM' ||
    /timed?\s*out/i.test(details.message)
  ) {
    return false;
  }
  if (details.exitCode !== 128) {
    return false;
  }
  const stderrOrMessage = details.stderr.trim() || details.message;
  const isGenericNotRepoDiscovery =
    /not a git repository\s*\(or any (?:of the parent directories|parent up to mount point)\b/i.test(
      stderrOrMessage
    );
  if (!isGenericNotRepoDiscovery) {
    return false;
  }
  // Only confirm non-Git when `.git` is completely absent across the workspace and ancestor chain
  // so corrupted `.git` dirs/files/symlinks (including folder workspaces pointing into Git repos)
  // degrade safely and preserve previously detected conflicts.
  return inspectGitMetadataPresence(workspacePath) === 'absent';
}

/**
 * Parses `git status --porcelain=v1 -uall -z` (preferred, NUL-delimited) as well as
 * newline-delimited `--porcelain=v1` output into structured file changes.
 */
export function parseGitStatusPorcelain(output: string): GitFileChange[] {
  const changes: GitFileChange[] = [];
  const seen = new Set<string>();

  if (output.includes('\0')) {
    const tokens = output.split('\0');
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry || entry.length < 4) continue;
      const statusCode = entry.slice(0, 2);
      const rawPath = entry.slice(3);
      if (!rawPath) continue;

      const isRenameOrCopy =
        statusCode[0] === 'R' ||
        statusCode[0] === 'C' ||
        statusCode[1] === 'R' ||
        statusCode[1] === 'C';

      let renamedFrom: string | undefined;
      if (isRenameOrCopy && i + 1 < tokens.length) {
        const prevRaw = tokens[i + 1] ?? '';
        i += 1;
        const normalizedPrev = normalizeGitPath(prevRaw);
        if (normalizedPrev) {
          renamedFrom = normalizedPrev;
        }
      }

      const filePath = normalizeGitPath(rawPath);
      if (!filePath || seen.has(filePath)) continue;
      seen.add(filePath);

      const indexStatus = statusCode[0] ?? ' ';
      const untracked = statusCode === '??';
      const staged = !untracked && indexStatus !== ' ' && indexStatus !== '?';

      changes.push({
        filePath,
        ...(renamedFrom ? { renamedFrom } : {}),
        statusCode,
        added: 0,
        removed: 0,
        staged,
        untracked
      });
    }
    return changes;
  }

  for (const rawLine of output.split(/\r?\n/)) {
    if (rawLine.length < 4) continue;
    const statusCode = rawLine.slice(0, 2);
    let rawPath = rawLine.slice(3).trim();
    if (!rawPath) continue;

    let renamedFrom: string | undefined;
    // Handle rename format: `old/path -> new/path`
    const arrowIndex = rawPath.indexOf(' -> ');
    if (arrowIndex !== -1) {
      const oldPart = rawPath.slice(0, arrowIndex).trim();
      renamedFrom = normalizeRelativePath(oldPart.replace(/^"|"$/g, '')) || undefined;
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
      ...(renamedFrom ? { renamedFrom } : {}),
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
 * Parses `git diff --numstat -z` (preferred, NUL-delimited) as well as newline-delimited
 * `--numstat` output into a per-file line delta map.
 */
export function parseGitDiffNumstat(output: string): Map<string, { added: number; removed: number }> {
  const map = new Map<string, { added: number; removed: number }>();

  const record = (filePath: string, addedRaw: string, removedRaw: string) => {
    const normalized = normalizeGitPath(filePath);
    if (!normalized) return;
    const added = addedRaw === '-' ? 0 : Number.parseInt(addedRaw, 10) || 0;
    const removed = removedRaw === '-' ? 0 : Number.parseInt(removedRaw, 10) || 0;
    const prev = map.get(normalized);
    map.set(normalized, {
      added: (prev?.added ?? 0) + added,
      removed: (prev?.removed ?? 0) + removed
    });
  };

  if (output.includes('\0')) {
    const tokens = output.split('\0');
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry) continue;
      const parts = entry.split('\t');
      if (parts.length < 3) continue;
      const addedRaw = parts[0] ?? '0';
      const removedRaw = parts[1] ?? '0';
      const filePart = parts.slice(2).join('\t');

      // In `git diff --numstat -z`, renames emit `<added>\t<removed>\t\0<oldPath>\0<newPath>\0`
      if (filePart === '' && i + 2 < tokens.length) {
        const newPath = tokens[i + 2] ?? '';
        i += 2;
        if (newPath) {
          record(newPath, addedRaw, removedRaw);
        }
        continue;
      }

      if (filePart) {
        record(filePart, addedRaw, removedRaw);
      }
    }
    return map;
  }

  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const parts = rawLine.split('\t');
    if (parts.length < 3) continue;
    const addedRaw = parts[0] ?? '0';
    const removedRaw = parts[1] ?? '0';
    const filePart = parts.slice(2).join('\t').trim();
    if (!filePart) continue;
    record(filePart, addedRaw, removedRaw);
  }

  return map;
}

/**
 * Scans one workspace directory for Git worktree status and diff stats.
 * Explicitly distinguishes three outcomes:
 * - `ok`: confirmed Git worktree and authoritative `git status` completed (empty dirtyFiles = clean)
 * - `not-git`: confirmed non-Git folder workspace
 * - `error`: missing dir, timeout, or failed git command (callers must preserve previous state as stale)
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
      status: 'error',
      isGitRepo: false,
      repoKey: null,
      worktreeKey: null,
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
  } catch (error) {
    if (isConfirmedNotGitRepoError(error, workspacePath)) {
      return {
        workspaceId,
        workspacePath,
        status: 'not-git',
        isGitRepo: false,
        repoKey: null,
        worktreeKey: null,
        branch: null,
        dirtyFiles: [],
        modules: [],
        scannedAt
      };
    }
    const details = extractErrorDetails(error);
    const metadataPresence = inspectGitMetadataPresence(workspacePath);
    const errorMessage =
      details.killed || details.code === 'ETIMEDOUT' || /timed?\s*out/i.test(details.message)
        ? 'Git 仓库探测超时'
        : metadataPresence !== 'absent'
          ? `Git 元数据损坏或暂不可用：${details.stderr.trim() || details.message}`
          : details.stderr.trim() || details.message;
    return {
      workspaceId,
      workspacePath,
      status: 'error',
      isGitRepo: false,
      repoKey: null,
      worktreeKey: null,
      branch: null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: errorMessage
    };
  }

  const resolvedCommonDir = commonDirRaw
    ? path.resolve(workspacePath, commonDirRaw)
    : path.resolve(workspacePath);
  const repoKey = resolveCanonicalPath(resolvedCommonDir);

  let worktreeKey = resolveCanonicalPath(workspacePath);
  try {
    const topLevelResult = await runner(['rev-parse', '--show-toplevel'], workspacePath, timeoutMs);
    const topRaw = topLevelResult.stdout.trim();
    if (topRaw) {
      worktreeKey = resolveCanonicalPath(path.resolve(workspacePath, topRaw));
    }
  } catch (error) {
    const details = extractErrorDetails(error);
    if (
      details.killed ||
      details.signal !== null ||
      details.code === 'ETIMEDOUT' ||
      /timed?\s*out/i.test(details.message)
    ) {
      return {
        workspaceId,
        workspacePath,
        status: 'error',
        isGitRepo: true,
        repoKey,
        worktreeKey: null,
        branch: null,
        dirtyFiles: [],
        modules: [],
        scannedAt,
        error: 'Git 工作树路径探测超时'
      };
    }
    // Keep canonical workspacePath when running bare/mocked repositories without --show-toplevel
  }

  const [branchRes, statusRes, unstagedRes, stagedRes] = await Promise.allSettled([
    runner(['rev-parse', '--abbrev-ref', 'HEAD'], workspacePath, timeoutMs),
    runner(['status', '--porcelain=v1', '-uall', '-z'], workspacePath, timeoutMs),
    runner(['diff', '--numstat', '-z'], workspacePath, timeoutMs),
    runner(['diff', '--cached', '--numstat', '-z'], workspacePath, timeoutMs)
  ]);

  if (statusRes.status !== 'fulfilled') {
    const details = extractErrorDetails(statusRes.reason);
    const errMsg =
      details.killed || details.code === 'ETIMEDOUT' || /timed?\s*out/i.test(details.message)
        ? 'git status 扫描超时'
        : `git status 失败：${details.message}`;
    return {
      workspaceId,
      workspacePath,
      status: 'error',
      isGitRepo: true,
      repoKey,
      worktreeKey,
      branch: branchRes.status === 'fulfilled' ? branchRes.value.stdout.trim() || null : null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: errMsg
    };
  }

  const branch =
    branchRes.status === 'fulfilled' ? branchRes.value.stdout.trim() || null : null;

  const dirtyFiles = parseGitStatusPorcelain(statusRes.value.stdout);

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
    status: 'ok',
    isGitRepo: true,
    repoKey,
    worktreeKey,
    branch,
    dirtyFiles,
    modules: Array.from(moduleSet).sort(),
    scannedAt
  };
}

function physicalWorktreeIdentity(ws: WorkspaceNode): string {
  if (ws.worktreeKey) return ws.worktreeKey;
  if (ws.path) return resolveCanonicalPath(ws.path);
  return `ws:${ws.id}`;
}

/**
 * Pure cross-worktree file collision detector.
 * Compares dirty file sets across distinct physical Git worktrees belonging to the same repository (`repoKey`).
 * Duplicate workspace IDs pointing to the same physical worktree are deduplicated and never self-collide.
 * Intersection across >= 2 distinct physical worktrees emits a FileConflict event.
 */
export function detectWorktreeConflicts(
  workspaces: WorkspaceNode[],
  agents: PresenceRecord[],
  existingConflicts: readonly FileConflict[] = [],
  now: number = Date.now(),
  cursors: readonly CursorState[] = []
): FileConflict[] {
  const previousById = new Map<string, FileConflict>();
  for (const conflict of existingConflicts) {
    previousById.set(conflict.id, conflict);
  }

  const cursorByAgent = new Map<string, CursorState>();
  for (const cursor of cursors) {
    cursorByAgent.set(cursor.agentId, cursor);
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

    // filePath -> map of physicalWorktreeKey -> list of WorkspaceNodes referencing that physical worktree
    const fileToPhysicalWorktrees = new Map<string, Map<string, WorkspaceNode[]>>();
    for (const ws of repoWorkspaces) {
      const physicalKey = physicalWorktreeIdentity(ws);
      const uniqueFiles = new Set<string>();
      for (const f of ws.dirtyFiles) {
        const fp = normalizeGitPath(f.filePath);
        if (fp) uniqueFiles.add(fp);
        if (f.renamedFrom) {
          const rf = normalizeGitPath(f.renamedFrom);
          if (rf) uniqueFiles.add(rf);
        }
      }
      for (const filePath of uniqueFiles) {
        const physMap = fileToPhysicalWorktrees.get(filePath) ?? new Map<string, WorkspaceNode[]>();
        const wsList = physMap.get(physicalKey) ?? [];
        wsList.push(ws);
        physMap.set(physicalKey, wsList);
        fileToPhysicalWorktrees.set(filePath, physMap);
      }
    }

    for (const [filePath, physMap] of fileToPhysicalWorktrees.entries()) {
      // Must involve at least 2 distinct physical Git worktrees
      if (physMap.size < 2) continue;

      const participants: ConflictParticipant[] = [];
      let hasActiveWorkingAgent = false;

      for (const wsGroup of physMap.values()) {
        const representativeWs = wsGroup[0];
        if (!representativeWs) continue;

        const groupAgents: PresenceRecord[] = [];
        for (const ws of wsGroup) {
          const list = agentsByWorkspace.get(ws.id);
          if (list) groupAgents.push(...list);
        }

        const isAgentActive = (a: PresenceRecord) =>
          a.state === 'working' || a.state === 'waiting' || a.state === 'blocked';

        if (groupAgents.some(isAgentActive)) {
          hasActiveWorkingAgent = true;
        }

        // Prefer agents whose cursor explicitly targets this colliding file
        const matchedCursorAgents = groupAgents.filter((agent) => {
          const cursorPath = cursorByAgent.get(agent.id)?.filePath;
          return cursorPath ? normalizeGitPath(cursorPath) === filePath : false;
        });

        const attributedAgents =
          matchedCursorAgents.length > 0
            ? matchedCursorAgents
            : groupAgents.length === 1
              ? groupAgents
              : [];

        if (attributedAgents.length === 0) {
          participants.push({
            agentId: `worktree:${representativeWs.id}`,
            agentName: representativeWs.branch ?? representativeWs.name,
            workspaceId: representativeWs.id,
            workspaceName: representativeWs.name,
            branch: representativeWs.branch
          });
        } else {
          for (const agent of attributedAgents) {
            const agentWs = wsGroup.find((w) => w.id === agent.workspaceId) ?? representativeWs;
            participants.push({
              agentId: agent.id,
              agentName: agent.name,
              workspaceId: agentWs.id,
              workspaceName: agentWs.name,
              branch: agentWs.branch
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
        severity: hasActiveWorkingAgent ? 'critical' : 'warning',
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
  onScanResults: (results: GitWorkspaceScanResult[], scanGeneration: number) => void;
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
  private stopped = false;
  private scanGeneration = 0;

  constructor(options: GitScanAdapterOptions) {
    this.intervalMs = options.intervalMs ?? 2000;
    this.timeoutMs = options.timeoutMs ?? 2500;
    this.runner = options.runner ?? defaultGitRunner;
    this.getWorkspaces = options.getWorkspaces;
    this.onScanResults = options.onScanResults;
    this.onError = options.onError;
  }

  async scanOnce(now = Date.now()): Promise<GitWorkspaceScanResult[]> {
    if (this.inFlight || this.stopped) return [];
    this.inFlight = true;
    const gen = ++this.scanGeneration;

    try {
      const targets = this.getWorkspaces().filter(
        (ws) => Boolean(ws.path) && (ws.hostId === null || ws.hostId === 'local')
      );
      if (targets.length === 0) {
        if (!this.stopped && gen === this.scanGeneration) {
          this.onScanResults([], gen);
        }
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

      if (this.stopped || gen !== this.scanGeneration) {
        return [];
      }

      this.onScanResults(results, gen);
      return results;
    } catch (error) {
      if (!this.stopped && gen === this.scanGeneration) {
        this.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
      return [];
    } finally {
      this.inFlight = false;
    }
  }

  start(): void {
    if (this.timer) return;
    this.stopped = false;
    void this.scanOnce();
    this.timer = setInterval(() => {
      void this.scanOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    this.stopped = true;
    this.scanGeneration += 1;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
