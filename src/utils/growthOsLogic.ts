import type {
  AbHookVariantResult,
  MinedHookPattern,
  PulseAnalysisReport,
  ReelComposition,
  ReelScene,
  TrackedCreator,
  TrialReelExperiment,
  WorkspaceBackupPayload,
} from '../types/studio';

export function formatSrtTimestamp(totalSeconds: number): string {
  const safeMs = Math.max(0, Math.round(totalSeconds * 1000));
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const millis = safeMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export function generateSrtFromScenes(scenes: ReelScene[]): string {
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return '';
  }

  let cursorSec = 0;
  const blocks: string[] = [];

  scenes.forEach((scene, idx) => {
    const duration = Math.max(1, Number(scene.durationSec) || 3);
    const start = formatSrtTimestamp(cursorSec);
    const end = formatSrtTimestamp(cursorSec + duration);
    const text = (scene.voiceover || scene.caption || scene.headline || '').trim();
    if (text) {
      blocks.push(`${idx + 1}\n${start} --> ${end}\n${text}`);
    }
    cursorSec += duration;
  });

  return blocks.join('\n\n') + (blocks.length > 0 ? '\n' : '');
}

export interface AbComparisonSummary {
  winner: AbHookVariantResult;
  runnerUp: AbHookVariantResult | null;
  hold3sDelta: number;
  completionDelta: number;
  scoreDelta: number;
}

export function buildAbComparisonSummary(
  variants: AbHookVariantResult[]
): AbComparisonSummary | null {
  if (!Array.isArray(variants) || variants.length === 0) {
    return null;
  }

  const ranked = [...variants].sort((a, b) => {
    if (b.predictedScore !== a.predictedScore) {
      return b.predictedScore - a.predictedScore;
    }
    return b.hold3sPct - a.hold3sPct;
  });

  const winner = ranked[0];
  const runnerUp = ranked[1] ?? null;

  return {
    winner,
    runnerUp,
    hold3sDelta: runnerUp ? Math.round(winner.hold3sPct - runnerUp.hold3sPct) : 0,
    completionDelta: runnerUp
      ? Math.round(winner.completionPct - runnerUp.completionPct)
      : 0,
    scoreDelta: runnerUp
      ? Math.round(winner.predictedScore - runnerUp.predictedScore)
      : 0,
  };
}

export interface GrowthOsOverviewMetrics {
  totalReports: number;
  avgPulseScore: number;
  calibratedOutcomesCount: number;
  promotedTrialsCount: number;
  activeTrialsCount: number;
  minedHooksCount: number;
  closedLoopReadinessPct: number;
}

export function computeGrowthOsOverview(params: {
  reports: PulseAnalysisReport[];
  trialReels: TrialReelExperiment[];
  minedHooks: MinedHookPattern[];
}): GrowthOsOverviewMetrics {
  const { reports, trialReels, minedHooks } = params;
  const totalReports = reports.length;
  const avgPulseScore =
    totalReports > 0
      ? Math.round(
          reports.reduce((acc, r) => acc + (Number(r.overallScore) || 0), 0) /
            totalReports
        )
      : 0;
  const calibratedOutcomesCount = reports.filter((r) => Boolean(r.actualOutcome)).length;
  const promotedTrialsCount = trialReels.filter((t) => t.status === 'promoted').length;
  const activeTrialsCount = trialReels.length;
  const minedHooksCount = minedHooks.length;

  // Readiness reflects how many links in the closed-loop workflow have real data
  let readiness = 25; // baseline workspace ready
  if (totalReports > 0) readiness += 25;
  if (calibratedOutcomesCount > 0) readiness += 20;
  if (minedHooksCount >= 3) readiness += 15;
  if (promotedTrialsCount > 0) readiness += 15;

  return {
    totalReports,
    avgPulseScore,
    calibratedOutcomesCount,
    promotedTrialsCount,
    activeTrialsCount,
    minedHooksCount,
    closedLoopReadinessPct: Math.min(100, readiness),
  };
}

export function validateWorkspaceBackup(
  raw: unknown
): { ok: true; data: WorkspaceBackupPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Geçersiz yedek dosyası: JSON nesnesi bekleniyor.' };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    return {
      ok: false,
      error: 'Desteklenmeyen yedek sürümü. Yalnızca v1 yedekleri içe aktarılabilir.',
    };
  }

  if (
    typeof obj.credits !== 'number' ||
    !Number.isFinite(obj.credits) ||
    obj.credits < 0 ||
    obj.credits > 10000
  ) {
    return { ok: false, error: 'Yedek dosyasındaki kredi değeri geçersiz.' };
  }

  if (
    typeof obj.questXp !== 'number' ||
    !Number.isFinite(obj.questXp) ||
    obj.questXp < 0 ||
    obj.questXp > 1_000_000
  ) {
    return { ok: false, error: 'Yedek dosyasındaki Quest XP değeri geçersiz.' };
  }

  if (
    !Array.isArray(obj.reports) ||
    !Array.isArray(obj.creators) ||
    !Array.isArray(obj.minedHooks) ||
    !Array.isArray(obj.trialReels)
  ) {
    return { ok: false, error: 'Yedek dosyasındaki çalışma listeleri eksik veya bozuk.' };
  }

  const comp = obj.composition as ReelComposition | undefined;
  if (!comp || typeof comp !== 'object' || !Array.isArray(comp.scenes) || comp.scenes.length === 0) {
    return { ok: false, error: 'Yedek dosyasındaki video kompozisyonu eksik.' };
  }

  return {
    ok: true,
    data: {
      version: 1,
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      credits: Math.round(obj.credits),
      questXp: Math.round(obj.questXp),
      reports: (obj.reports as PulseAnalysisReport[]).slice(0, 50),
      creators: (obj.creators as TrackedCreator[]).slice(0, 30),
      minedHooks: (obj.minedHooks as MinedHookPattern[]).slice(0, 30),
      composition: comp,
      trialReels: (obj.trialReels as TrialReelExperiment[]).slice(0, 50),
    },
  };
}

export function sanitizeExternalCitationUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
