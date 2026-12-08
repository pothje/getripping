import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBrandFromSimplePrompt,
  EASY_STARTER_IDEAS,
  getSimpleScoreVerdict,
  mapAutopilotStagesToSimpleSteps,
} from './easyModeLogic';
import { DEFAULT_BRAND_PROFILES } from './efficiencyEngine';

test('buildBrandFromSimplePrompt converts one sentence into a complete BrandDnaProfile', () => {
  const result = buildBrandFromSimplePrompt(
    'Ev yapımı doğal sabunlarımı Instagram üzerinden tanıtmak istiyorum',
    'TikTok',
    DEFAULT_BRAND_PROFILES[0]
  );

  assert.equal(result.primaryPlatform, 'TikTok');
  assert.ok(result.niche.includes('doğal sabunlarımı'));
  assert.ok(result.coreOffer.includes('tanıtmak istiyorum'));
});

test('mapAutopilotStagesToSimpleSteps translates SSE stages to 3 plain-Turkish steps', () => {
  const steps = mapAutopilotStagesToSimpleSteps(
    [
      { stage: 'ab_hook', status: 'completed', label: 'done' },
      { stage: 'compose', status: 'running', label: 'working' },
    ],
    true
  );

  assert.equal(steps.length, 3);
  assert.equal(steps[0].done, true);
  assert.equal(steps[1].active, true);
  assert.equal(steps[2].done, false);
});

test('getSimpleScoreVerdict returns encouraging plain Turkish feedback across tiers', () => {
  assert.equal(getSimpleScoreVerdict(88).tone, 'good');
  assert.equal(getSimpleScoreVerdict(68).tone, 'ok');
  assert.equal(getSimpleScoreVerdict(42).tone, 'fix');
  assert.equal(EASY_STARTER_IDEAS.length, 4);
});
