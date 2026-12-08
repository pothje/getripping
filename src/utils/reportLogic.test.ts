import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPARISON_ROWS, PLATFORMS } from '../data/reportData';
import {
  computeOperationalEstimate,
  computeRecommendation,
  filterComparisonRows,
  generateMarkdownReport,
} from './reportLogic';

test('filterComparisonRows returns all rows for Tümü and empty query', () => {
  const result = filterComparisonRows(COMPARISON_ROWS, 'Tümü', '');
  assert.equal(result.length, COMPARISON_ROWS.length);
});

test('filterComparisonRows filters by category accurately', () => {
  const costRows = filterComparisonRows(COMPARISON_ROWS, 'Maliyet', '');
  assert.ok(costRows.length >= 2);
  assert.ok(costRows.every((row) => row.category === 'Maliyet'));
});

test('filterComparisonRows supports Turkish case-insensitive search', () => {
  const claudeRows = filterComparisonRows(COMPARISON_ROWS, 'Tümü', 'claude');
  assert.ok(claudeRows.length >= 2);
  const turkishQuery = filterComparisonRows(COMPARISON_ROWS, 'Tümü', 'İSTANBUL_YOK_BOYLE_KELIME');
  assert.equal(turkishQuery.length, 0);
});

test('computeOperationalEstimate accounts for Claude Max ownership and depth credits', () => {
  const withoutClaude = computeOperationalEstimate({
    monthlyVideos: 20,
    hasClaudeMax: false,
    pulseDepth: 'standard',
  });
  const withClaude = computeOperationalEstimate({
    monthlyVideos: 20,
    hasClaudeMax: true,
    pulseDepth: 'legendary',
  });

  assert.equal(withoutClaude.getrippingTotalUsd, 199);
  assert.equal(withClaude.getrippingTotalUsd, 99);
  assert.ok(withClaude.pulseboostEstimatedCredits > withoutClaude.pulseboostEstimatedCredits);
  assert.ok(withoutClaude.pulseboostManualHours > withoutClaude.getrippingManualHours);
});

test('computeRecommendation identifies Getripping for developer SaaS Instagram automation', () => {
  const rec = computeRecommendation({
    goal: 'automate',
    platforms: 'instagram_only',
    techComfort: 'developer',
    contentStyle: 'saas_volume',
  });
  assert.equal(rec.target, 'getripping');
  assert.ok(rec.getrippingFitPct > 65);
  assert.equal(rec.getrippingFitPct + rec.pulseboostFitPct, 100);
});

test('computeRecommendation identifies PulseBoost for multi-platform no-code creator', () => {
  const rec = computeRecommendation({
    goal: 'optimize',
    platforms: 'multi_platform',
    techComfort: 'no_code',
    contentStyle: 'creator_craft',
  });
  assert.equal(rec.target, 'pulseboost');
  assert.ok(rec.pulseboostFitPct > 65);
});

test('computeRecommendation identifies hybrid when user explicitly wants both goals', () => {
  const rec = computeRecommendation({
    goal: 'both',
    platforms: 'multi_platform',
    techComfort: 'developer',
    contentStyle: 'saas_volume',
  });
  assert.equal(rec.target, 'hybrid');
  assert.equal(rec.actionSteps.length, 3);
});

test('generateMarkdownReport produces structured Turkish Markdown with both platforms', () => {
  const md = generateMarkdownReport(PLATFORMS, COMPARISON_ROWS);
  assert.ok(md.includes('Getripping (Ripping)'));
  assert.ok(md.includes('PulseBoost AI (Pulse)'));
  assert.ok(md.includes('| Boyut | Kategori | Getripping | PulseBoost AI |'));
});
