import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAbComparisonSummary,
  computeGrowthOsOverview,
  formatSrtTimestamp,
  generateSrtFromScenes,
  sanitizeExternalCitationUrl,
  validateWorkspaceBackup,
} from './growthOsLogic';
import type { AbHookVariantResult, ReelScene } from '../types/studio';

test('formatSrtTimestamp and generateSrtFromScenes produce valid SubRip captions', () => {
  assert.equal(formatSrtTimestamp(0), '00:00:00,000');
  assert.equal(formatSrtTimestamp(65.25), '00:01:05,250');

  const scenes: ReelScene[] = [
    {
      id: 's1',
      order: 1,
      durationSec: 4,
      role: 'hook',
      headline: 'Başlık 1',
      caption: 'Alt 1',
      voiceover: 'İlk dört saniyede izleyiciyi yakala.',
      visualDirection: 'Yakın plan',
      accentColor: '#1E3A8A',
    },
    {
      id: 's2',
      order: 2,
      durationSec: 6,
      role: 'proof',
      headline: 'Başlık 2',
      caption: 'Alt 2',
      voiceover: 'İşte canlı ürün kanıtı.',
      visualDirection: 'Ekran kaydı',
      accentColor: '#0F5132',
    },
  ];

  const srt = generateSrtFromScenes(scenes);
  assert.match(srt, /1\n00:00:00,000 --> 00:00:04,000\nİlk dört saniyede izleyiciyi yakala\./);
  assert.match(srt, /2\n00:00:04,000 --> 00:00:10,000\nİşte canlı ürün kanıtı\./);
});

test('buildAbComparisonSummary ranks highest scoring variant and computes deltas', () => {
  const variants: AbHookVariantResult[] = [
    {
      id: 'A',
      label: 'Varyant A',
      angleType: 'Veri Şoku',
      hookLine: 'Hook A',
      openingVisual: 'Visual A',
      predictedScore: 78,
      hold3sPct: 68,
      completionPct: 39,
      shareMultiplier: '1.8x',
      psychologicalEdge: 'Merak',
      weakness: 'Klasik giriş',
      retentionCurve: [],
    },
    {
      id: 'B',
      label: 'Varyant B',
      angleType: 'Karşıt Fikir',
      hookLine: 'Hook B',
      openingVisual: 'Visual B',
      predictedScore: 91,
      hold3sPct: 82,
      completionPct: 54,
      shareMultiplier: '2.9x',
      psychologicalEdge: 'Bilişsel kırılım',
      weakness: 'Riskli ton',
      retentionCurve: [],
    },
  ];

  const summary = buildAbComparisonSummary(variants);
  assert.ok(summary);
  assert.equal(summary.winner.id, 'B');
  assert.equal(summary.runnerUp?.id, 'A');
  assert.equal(summary.hold3sDelta, 14);
  assert.equal(summary.completionDelta, 15);
  assert.equal(summary.scoreDelta, 13);
});

test('computeGrowthOsOverview aggregates cross-workspace readiness accurately', () => {
  const overview = computeGrowthOsOverview({
    reports: [
      {
        id: 'r1',
        createdAt: '2026-12-07',
        title: 'Test',
        platform: 'Instagram Reels',
        category: 'SaaS / Ürün Demosu',
        depth: 'high',
        durationSec: 35,
        creditsSpent: 2,
        sourceMode: 'demo',
        overallScore: 84,
        hookScore: 86,
        pacingScore: 82,
        clarityScore: 85,
        ctaScore: 80,
        executiveVerdict: 'Güçlü',
        whatWorks: [],
        retentionCurve: [],
        dropOffIssues: [],
        transcript: [],
        nextVideoAngle: 'Devam',
        actualOutcome: { views: 22000, hold3sPct: 74, completionPct: 48, loggedAt: '2026-12-07' },
      },
    ],
    trialReels: [
      {
        id: 't1',
        compositionId: 'c1',
        title: 'Deney',
        hookUsed: 'Hook',
        viralityScore: 88,
        publishedAt: '2026-12-07',
        nonFollowerViews: 5000,
        holdRate3sPct: 75,
        saves: 210,
        shares: 95,
        status: 'promoted',
        recommendationNote: 'Yayına al',
      },
    ],
    minedHooks: [
      { id: 'h1', hookTemplate: '1', psychologicalTrigger: 'x', sourceHandle: '@a', estimatedHoldRate: '%70', whyItWorks: 'y' },
      { id: 'h2', hookTemplate: '2', psychologicalTrigger: 'x', sourceHandle: '@b', estimatedHoldRate: '%72', whyItWorks: 'y' },
      { id: 'h3', hookTemplate: '3', psychologicalTrigger: 'x', sourceHandle: '@c', estimatedHoldRate: '%75', whyItWorks: 'y' },
    ],
  });

  assert.equal(overview.totalReports, 1);
  assert.equal(overview.avgPulseScore, 84);
  assert.equal(overview.calibratedOutcomesCount, 1);
  assert.equal(overview.promotedTrialsCount, 1);
  assert.equal(overview.closedLoopReadinessPct, 100);
});

test('validateWorkspaceBackup accepts valid v1 backup and rejects malformed payloads', () => {
  const invalid = validateWorkspaceBackup({ version: 2, credits: -5 });
  assert.equal(invalid.ok, false);

  const valid = validateWorkspaceBackup({
    version: 1,
    exportedAt: '2026-12-07T00:00:00Z',
    credits: 20,
    questXp: 250,
    reports: [],
    creators: [],
    minedHooks: [],
    trialReels: [],
    composition: {
      id: 'c1',
      createdAt: '2026-12-07',
      productName: 'Test',
      targetAudience: 'SaaS',
      brandTone: 'Net',
      title: 'T',
      hookUsed: 'H',
      themeStyle: 'studio-dark',
      scenes: [
        {
          id: 's1',
          order: 1,
          durationSec: 4,
          role: 'hook',
          headline: 'H',
          caption: 'C',
          voiceover: 'V',
          visualDirection: 'D',
          accentColor: '#000',
        },
      ],
    },
  });
  assert.equal(valid.ok, true);
});

test('sanitizeExternalCitationUrl allows https/http and blocks javascript/data schemes', () => {
  assert.equal(
    sanitizeExternalCitationUrl('https://example.com/trend?a=1'),
    'https://example.com/trend?a=1'
  );
  assert.equal(sanitizeExternalCitationUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalCitationUrl('data:text/html,hi'), null);
});
