import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBriefSignals,
  SCENARIO_PRESETS,
  simulateCustomScenario,
  validateScenarioInput,
  type CustomScenarioInput,
} from './scenarioSimulator';

test('extractBriefSignals detects Turkish operational keywords accurately', () => {
  const rippingSignals = extractBriefSignals(
    'SaaS ürünümüz için Claude Code ile günlük otomatik Trial Reels ve karusel üretmek istiyoruz.'
  );
  assert.ok(rippingSignals.some((s) => s.favors === 'getripping'));
  assert.ok(rippingSignals.length >= 3);

  const pulseSignals = extractBriefSignals(
    'YouTube uzun form ve TikTok için kamera önü çekim yapıyorum, kodsuz arayüzle retention düşüşlerini görmek istiyorum.'
  );
  assert.ok(pulseSignals.some((s) => s.favors === 'pulseboost'));
  assert.ok(pulseSignals.length >= 3);

  assert.deepEqual(extractBriefSignals('   '), []);
});

test('validateScenarioInput rejects empty name and empty channels', () => {
  const base = SCENARIO_PRESETS[0].input;
  assert.equal(validateScenarioInput(base).valid, true);
  assert.equal(
    validateScenarioInput({ ...base, scenarioName: '   ' }).valid,
    false
  );
  assert.equal(
    validateScenarioInput({ ...base, channels: [] }).valid,
    false
  );
});

test('simulateCustomScenario recommends Getripping for SaaS high-volume Reels automation preset', () => {
  const preset = SCENARIO_PRESETS.find((p) => p.id === 'saas-growth')!;
  const result = simulateCustomScenario(preset.input);

  assert.equal(result.winner, 'getripping');
  assert.ok(result.getrippingScore > result.pulseboostScore);
  assert.equal(result.getrippingFitPct + result.pulseboostFitPct, 100);
  assert.equal(result.dimensions.length, 6);
  assert.equal(result.projections.getripping.monthlyCostMidUsd, 99);
  assert.equal(result.projections.getripping.budgetFit, 'ok');
});

test('simulateCustomScenario recommends PulseBoost for multi-platform no-code creator preset', () => {
  const preset = SCENARIO_PRESETS.find((p) => p.id === 'multi-creator')!;
  const result = simulateCustomScenario(preset.input);

  assert.equal(result.winner, 'pulseboost');
  assert.ok(result.pulseboostScore > result.getrippingScore);
  assert.equal(result.getrippingFitPct + result.pulseboostFitPct, 100);
  assert.equal(result.projections.getripping.budgetFit, 'over');
  assert.equal(result.projections.pulseboost.budgetFit, 'ok');
});

test('simulateCustomScenario flags tight hours and detects hybrid balance when priorities overlap', () => {
  const hybridPreset = SCENARIO_PRESETS.find((p) => p.id === 'hybrid-agency')!;
  const hybridRes = simulateCustomScenario(hybridPreset.input);
  assert.equal(hybridRes.winner, 'hybrid');

  const tightInput: CustomScenarioInput = {
    scenarioName: 'Çok Dar Zamanlı Çoklu Kanal',
    scenarioBrief: 'YouTube ve TikTok için kodsuz retention analizi',
    monthlyVideos: 40,
    monthlyBudgetUsd: 80,
    weeklyHoursAvailable: 3,
    channels: ['YouTube Uzun Form', 'TikTok'],
    hasTechnicalSetup: false,
    hasClaudeMax: false,
    pulseDepth: 'standard',
    automationPriority: 2,
    diagnosticDepthPriority: 5,
    creativeControlPriority: 4,
  };
  const tightRes = simulateCustomScenario(tightInput);
  assert.equal(tightRes.projections.pulseboost.hoursFit, 'tight');
  assert.ok(tightRes.dimensions.every((d) => d.getripping >= 0 && d.getripping <= 100));
  assert.ok(tightRes.dimensions.every((d) => d.pulseboost >= 0 && d.pulseboost <= 100));
});
