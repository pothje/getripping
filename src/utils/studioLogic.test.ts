import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyViralityPatchesToComposition,
  computeQuestProgress,
  deductCredits,
  evaluateTrialReelOutcome,
  getDepthCreditCost,
  validateExternalVideoUrl,
} from './studioLogic';
import type { ReelComposition, ViralityBrainAudit } from '../types/studio';

test('validateExternalVideoUrl accepts public YouTube, TikTok, and Instagram HTTPS URLs', () => {
  const yt = validateExternalVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.valid, true);
  assert.equal(yt.provider, 'youtube');

  const tt = validateExternalVideoUrl('https://www.tiktok.com/@creator/video/123456');
  assert.equal(tt.valid, true);
  assert.equal(tt.provider, 'tiktok');

  const ig = validateExternalVideoUrl('https://www.instagram.com/reel/ABC123/');
  assert.equal(ig.valid, true);
  assert.equal(ig.provider, 'instagram');
});

test('validateExternalVideoUrl blocks HTTP, localhost, private IPs, and non-allowlisted domains', () => {
  assert.equal(validateExternalVideoUrl('http://www.youtube.com/watch?v=1').valid, false);
  assert.equal(validateExternalVideoUrl('https://127.0.0.1/admin').valid, false);
  assert.equal(validateExternalVideoUrl('https://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateExternalVideoUrl('https://localhost:3000/api').valid, false);
  assert.equal(validateExternalVideoUrl('https://evil.example.com/video.mp4').valid, false);
});

test('getDepthCreditCost and deductCredits enforce depth multipliers and insufficient credit checks', () => {
  assert.equal(getDepthCreditCost('standard', 45), 1);
  assert.equal(getDepthCreditCost('high', 45), 2);
  assert.equal(getDepthCreditCost('legendary', 45), 3);
  assert.equal(getDepthCreditCost('legendary', 300), 6);

  const ok = deductCredits(10, 3);
  assert.equal(ok.ok, true);
  assert.equal(ok.remaining, 7);

  const fail = deductCredits(2, 3);
  assert.equal(fail.ok, false);
  assert.equal(fail.remaining, 2);
});

test('computeQuestProgress maps XP smoothly from Nano to Mega', () => {
  const nano = computeQuestProgress(75);
  assert.equal(nano.tier, 'Nano');
  assert.equal(nano.nextTier, 'Micro');
  assert.equal(nano.progressPct, 50);

  const mega = computeQuestProgress(1600);
  assert.equal(mega.tier, 'Mega');
  assert.equal(mega.nextTier, null);
  assert.equal(mega.progressPct, 100);
});

test('applyViralityPatchesToComposition mutates targeted scene headlines, voiceovers, and durations', () => {
  const comp: ReelComposition = {
    id: 'comp-1',
    createdAt: '2026-12-05T10:00:00Z',
    productName: 'TestSaaS',
    targetAudience: 'Kurucular',
    brandTone: 'Net',
    title: 'Test Reel',
    hookUsed: 'Eski Kanca',
    themeStyle: 'studio-dark',
    scenes: [
      {
        id: 's1',
        order: 1,
        durationSec: 5,
        role: 'hook',
        headline: 'Eski Kanca',
        caption: 'Eski',
        voiceover: 'Eski seslendirme',
        visualDirection: 'Zoom',
        accentColor: '#1E3A8A',
      },
      {
        id: 's2',
        order: 2,
        durationSec: 6,
        role: 'proof',
        headline: 'Kanıt',
        caption: 'Kanıt',
        voiceover: 'Kanıt seslendirme',
        visualDirection: 'Cut',
        accentColor: '#0F5132',
      },
    ],
  };

  const audit: ViralityBrainAudit = {
    viralityScore: 74,
    hookStrength: 68,
    humanAuthenticity: 80,
    loopability: 72,
    verdict: 'Kanca hızlandırılmalı.',
    retentionCurve: [{ second: 0, retentionPct: 100 }],
    patches: [
      {
        sceneOrder: 1,
        timestamp: '00:00',
        issue: 'İlk sahne çok uzun',
        aiTellDetected: true,
        suggestedHeadline: 'Yeni Keskin Kanca',
        suggestedVoiceover: '3 saniyede kanıtlanan yeni kanca.',
        suggestedDurationSec: 3,
      },
    ],
  };

  const patched = applyViralityPatchesToComposition(comp, audit);
  assert.equal(patched.hookUsed, 'Yeni Keskin Kanca');
  assert.equal(patched.scenes[0].headline, 'Yeni Keskin Kanca');
  assert.equal(patched.scenes[0].durationSec, 3);
  assert.equal(patched.scenes[1].headline, 'Kanıt');
});

test('evaluateTrialReelOutcome promotes strong Trial Reels and flags weak hooks for rewrite', () => {
  const promoted = evaluateTrialReelOutcome({
    viralityScore: 86,
    holdRate3sPct: 78,
    saves: 140,
    shares: 85,
    nonFollowerViews: 4200,
  });
  assert.equal(promoted.status, 'promoted');

  const rewrite = evaluateTrialReelOutcome({
    viralityScore: 58,
    holdRate3sPct: 48,
    saves: 12,
    shares: 4,
    nonFollowerViews: 1500,
  });
  assert.equal(rewrite.status, 'rewrite');
});
