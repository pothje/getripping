import type {
  PulseAnalysisDepth,
  QuestProgress,
  QuestTierName,
  ReelComposition,
  ViralityBrainAudit,
} from '../types/studio';

const ALLOWED_VIDEO_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'instagram.com',
  'www.instagram.com',
]);

const PRIVATE_OR_LOCAL_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)/i;

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  provider?: 'youtube' | 'tiktok' | 'instagram';
  error?: string;
}

export function validateExternalVideoUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Lütfen herkese açık bir video bağlantısı girin.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Geçersiz bağlantı biçimi. https:// ile başlayan tam bir URL girin.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Güvenlik gereği yalnızca https:// bağlantıları kabul edilir.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_LOCAL_HOST_REGEX.test(host)) {
    return {
      valid: false,
      error: 'Yerel veya özel ağ adresleri analiz edilemez.',
    };
  }

  if (!ALLOWED_VIDEO_HOSTS.has(host)) {
    return {
      valid: false,
      error:
        'Yalnızca herkese açık YouTube, TikTok ve Instagram video bağlantıları desteklenir.',
    };
  }

  let provider: 'youtube' | 'tiktok' | 'instagram' = 'instagram';
  if (host.includes('youtube.com') || host === 'youtu.be') {
    provider = 'youtube';
  } else if (host.includes('tiktok.com')) {
    provider = 'tiktok';
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    provider,
  };
}

export function getDepthCreditCost(
  depth: PulseAnalysisDepth,
  durationSec: number
): number {
  const baseByDepth: Record<PulseAnalysisDepth, number> = {
    standard: 1,
    high: 2,
    legendary: 3,
  };
  const durationMultiplier = durationSec > 180 ? 2 : 1;
  return baseByDepth[depth] * durationMultiplier;
}

export function deductCredits(
  currentCredits: number,
  cost: number
): { ok: boolean; remaining: number; error?: string } {
  const safeCost = Math.max(1, Math.round(cost));
  if (currentCredits < safeCost) {
    return {
      ok: false,
      remaining: currentCredits,
      error: `Yetersiz kredi. Bu analiz ${safeCost} kredi gerektiriyor, mevcut bakiyeniz ${currentCredits}.`,
    };
  }
  return {
    ok: true,
    remaining: currentCredits - safeCost,
  };
}

const QUEST_TIERS: { name: QuestTierName; minXp: number }[] = [
  { name: 'Nano', minXp: 0 },
  { name: 'Micro', minXp: 150 },
  { name: 'Mid', minXp: 400 },
  { name: 'Macro', minXp: 800 },
  { name: 'Mega', minXp: 1400 },
];

export function computeQuestProgress(xp: number): QuestProgress {
  const safeXp = Math.max(0, Math.round(xp));
  let currentIdx = 0;

  for (let i = 0; i < QUEST_TIERS.length; i++) {
    if (safeXp >= QUEST_TIERS[i].minXp) {
      currentIdx = i;
    }
  }

  const currentTier = QUEST_TIERS[currentIdx];
  const nextTierObj = QUEST_TIERS[currentIdx + 1] ?? null;

  if (!nextTierObj) {
    return {
      xp: safeXp,
      tier: currentTier.name,
      nextTier: null,
      progressPct: 100,
      xpToNext: 0,
    };
  }

  const span = nextTierObj.minXp - currentTier.minXp;
  const gainedInTier = safeXp - currentTier.minXp;
  const progressPct = Math.min(100, Math.round((gainedInTier / span) * 100));

  return {
    xp: safeXp,
    tier: currentTier.name,
    nextTier: nextTierObj.name,
    progressPct,
    xpToNext: Math.max(0, nextTierObj.minXp - safeXp),
  };
}

export function applyViralityPatchesToComposition(
  composition: ReelComposition,
  audit: ViralityBrainAudit
): ReelComposition {
  if (!audit.patches.length) {
    return composition;
  }

  const patchByOrder = new Map(
    audit.patches.map((patch) => [patch.sceneOrder, patch])
  );

  const updatedScenes = composition.scenes.map((scene) => {
    const patch = patchByOrder.get(scene.order);
    if (!patch) {
      return scene;
    }
    return {
      ...scene,
      headline: patch.suggestedHeadline.trim() || scene.headline,
      voiceover: patch.suggestedVoiceover.trim() || scene.voiceover,
      durationSec: Math.max(
        2,
        Math.min(12, Math.round(patch.suggestedDurationSec || scene.durationSec))
      ),
    };
  });

  const firstScene = updatedScenes[0];
  return {
    ...composition,
    hookUsed: firstScene ? firstScene.headline : composition.hookUsed,
    scenes: updatedScenes,
  };
}

export function evaluateTrialReelOutcome(input: {
  viralityScore: number;
  holdRate3sPct: number;
  saves: number;
  shares: number;
  nonFollowerViews: number;
}): { status: 'promoted' | 'testing' | 'rewrite'; recommendationNote: string } {
  const engagementRate =
    input.nonFollowerViews > 0
      ? ((input.saves + input.shares) / input.nonFollowerViews) * 100
      : 0;

  if (input.holdRate3sPct >= 72 && engagementRate >= 3.5) {
    return {
      status: 'promoted',
      recommendationNote:
        '3 sn tutma ve kaydetme/paylaşım oranı eşiği geçti. Ana akışa terfi ve karusel geri dönüşümü için uygun.',
    };
  }

  if (input.holdRate3sPct < 55 || input.viralityScore < 65) {
    return {
      status: 'rewrite',
      recommendationNote:
        'Takipçi dışı ilk 3 sn tutma düşük kaldı. Ana profili yormadan yeni bir kanca varyasyonuyla tekrar test edin.',
    };
  }

  return {
    status: 'testing',
    recommendationNote:
      'İzlenme sinyali dengeli; 24 saatlik ek Trial Reels verisi toplandıktan sonra ana akış kararı verilebilir.',
  };
}
