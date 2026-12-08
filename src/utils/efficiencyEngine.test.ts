import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSprintCsv,
  buildSprintMasterSrt,
  buildSprintPlaybookMarkdown,
  computeEfficiencyMetrics,
  cycleSprintDayStatus,
  filterCommandPaletteActions,
} from './efficiencyEngine';
import { EfficiencyCache, mapWithConcurrency } from '../server/efficiencyCache';
import type { ContentSprintPlan } from '../types/studio';

const samplePlan: ContentSprintPlan = {
  id: 'sprint-1',
  createdAt: '2026-12-08T10:00:00.000Z',
  brandName: 'MetricFlow',
  niche: 'SaaS Büyüme',
  platform: 'Instagram Reels',
  totalDurationMs: 8400,
  cacheHit: false,
  days: [
    {
      id: 'day-1',
      dayNumber: 1,
      dayLabel: 'Gün 1 · Pazartesi',
      publishSlot: '18:30',
      contentPillar: 'Karşıt Fikir',
      status: 'hazir',
      hookLine: 'Reklam bütçesini ikiye katlamak neden büyümeyi yavaşlatır?',
      predictedScore: 88,
      composition: {
        id: 'comp-day-1',
        createdAt: '2026-12-08T10:00:00.000Z',
        productName: 'MetricFlow',
        targetAudience: 'SaaS kurucuları',
        brandTone: 'Keskin',
        title: 'Reklam Yerine Organik Motor',
        hookUsed: 'Reklam bütçesini ikiye katlamak neden büyümeyi yavaşlatır?',
        themeStyle: 'studio-dark',
        scenes: [
          {
            id: 's1',
            order: 1,
            durationSec: 4,
            role: 'hook',
            headline: 'Reklam Tuzağı',
            caption: 'İlk 3 saniyede kanıt',
            voiceover: 'Reklam bütçesini ikiye katlamak neden büyümeyi yavaşlatır?',
            visualDirection: 'Hızlı grafik yakınlaşması',
            accentColor: '#1E3A8A',
          },
          {
            id: 's2',
            order: 2,
            durationSec: 6,
            role: 'cta',
            headline: 'Ücretsiz Denetim',
            caption: 'Yoruma BÜYÜME yaz',
            voiceover: 'Şablonu almak için yoruma büyüme yazın.',
            visualDirection: 'Ekran CTA kartı',
            accentColor: '#0F5132',
          },
        ],
      },
      captions: {
        instagram: 'IG açıklama, "tırnaklı" örnek',
        tiktok: 'TikTok açıklama',
        youtube: 'YouTube Shorts açıklama',
        x: 'X gönderisi',
        linkedin: 'LinkedIn gönderisi',
      },
    },
  ],
};

test('buildSprintCsv produces UTF-8 BOM CSV with RFC-4180 escaping', () => {
  const csv = buildSprintCsv(samplePlan);
  assert.ok(csv.startsWith('\uFEFFGun,Yayin_Saati,Icerik_Sutunu'));
  assert.ok(csv.includes('"IG açıklama, ""tırnaklı"" örnek"'));
  assert.ok(csv.includes('Gün 1 · Pazartesi'));
});

test('buildSprintMasterSrt and buildSprintPlaybookMarkdown bundle scenes and captions cleanly', () => {
  const srt = buildSprintMasterSrt(samplePlan);
  assert.ok(srt.includes('00:00:00,000 --> 00:00:04,000'));
  assert.ok(srt.includes('00:00:04,000 --> 00:00:10,000'));

  const md = buildSprintPlaybookMarkdown(samplePlan);
  assert.ok(md.includes('# 7 Günlük Otonom İçerik Fabrikası — MetricFlow'));
  assert.ok(md.includes('**LinkedIn:** LinkedIn gönderisi'));
});

test('cycleSprintDayStatus and computeEfficiencyMetrics compute accurate ROI counts', () => {
  assert.equal(cycleSprintDayStatus('taslak'), 'onaylandi');
  assert.equal(cycleSprintDayStatus('onaylandi'), 'hazir');
  assert.equal(cycleSprintDayStatus('hazir'), 'taslak');

  const metrics = computeEfficiencyMetrics({
    reports: [],
    sprintPlan: samplePlan,
    autopilotRuns: [],
    cacheHitsCount: 3,
  });
  assert.equal(metrics.totalAssetsProduced, 6);
  assert.equal(metrics.readySprintDays, 1);
  assert.equal(metrics.estimatedHoursSaved, 1.8);
});

test('EfficiencyCache caches responses and coalesces concurrent identical requests', async () => {
  const cache = new EfficiencyCache({ maxEntries: 10, ttlMs: 5000 });
  let executions = 0;

  const slowProducer = async () => {
    executions += 1;
    await new Promise((r) => setTimeout(r, 25));
    return { score: 94 };
  };

  // Fire two identical requests concurrently -> must coalesce to 1 producer execution
  const [first, second] = await Promise.all([
    cache.runCached('test', { q: 'saas' }, slowProducer),
    cache.runCached('test', { q: 'saas' }, slowProducer),
  ]);

  assert.equal(executions, 1);
  assert.equal(first.value.score, 94);
  assert.equal(second.value.score, 94);
  assert.equal(second.cacheHit, true);

  // Subsequent hit must return cached result without invoking producer
  const third = await cache.runCached('test', { q: 'saas' }, slowProducer);
  assert.equal(executions, 1);
  assert.equal(third.cacheHit, true);
});

test('mapWithConcurrency preserves original order while bounding concurrency', async () => {
  let active = 0;
  let peakActive = 0;

  const out = await mapWithConcurrency([10, 20, 30, 40, 50], 2, async (n) => {
    active += 1;
    peakActive = Math.max(peakActive, active);
    await new Promise((r) => setTimeout(r, 10));
    active -= 1;
    return n * 2;
  });

  assert.deepEqual(out, [20, 40, 60, 80, 100]);
  assert.ok(peakActive <= 2);
});

test('filterCommandPaletteActions supports Turkish case-insensitive matching', () => {
  const actions = [
    {
      id: 'a1',
      label: '7 Günlük İçerik Fabrikası',
      category: 'Otomasyon' as const,
      description: 'Toplu kampanya üret',
      keywords: 'sprint csv paket',
    },
    {
      id: 'a2',
      label: 'Çalışma Alanını Yedekle',
      category: 'Dışa Aktar' as const,
      description: 'JSON yedeği indir',
      keywords: 'backup json',
    },
  ];

  const matched = filterCommandPaletteActions(actions, 'İÇERİK');
  assert.equal(matched.length, 1);
  assert.equal(matched[0].id, 'a1');
});
