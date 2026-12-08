import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChannelCalibration,
  encodeMonoWav,
  extractYoutubeVideoId,
  formatSecondsClock,
  parseWavDurationSec,
  parseYoutubeCaptionXml,
} from './audioTools';
import type { PulseAnalysisReport } from '../types/studio';

test('encodeMonoWav writes valid RIFF/WAVE header and parseWavDurationSec recovers exact duration', () => {
  const sampleRate = 16000;
  const samples = new Float32Array(sampleRate * 2); // 2.0 seconds of silence/tone
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.4;
  }

  const wavBuf = encodeMonoWav(samples, sampleRate);
  const bytes = new Uint8Array(wavBuf);

  assert.equal(bytes.byteLength, 44 + sampleRate * 2 * 2);
  assert.equal(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]), 'RIFF');
  assert.equal(String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]), 'WAVE');
  assert.equal(parseWavDurationSec(bytes), 2);
});

test('extractYoutubeVideoId handles watch, shorts, and youtu.be URLs while rejecting invalid URLs', () => {
  assert.equal(
    extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'dQw4w9WgXcQ'
  );
  assert.equal(
    extractYoutubeVideoId('https://youtu.be/abcDEF123_-?t=12'),
    'abcDEF123_-'
  );
  assert.equal(
    extractYoutubeVideoId('https://youtube.com/shorts/9bZkp7q19f0'),
    '9bZkp7q19f0'
  );
  assert.equal(extractYoutubeVideoId('https://evil.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYoutubeVideoId('https://youtube.com/watch?v=short'), null);
});

test('parseYoutubeCaptionXml extracts timestamped cues and decodes XML entities', () => {
  const sampleXml = `
    <transcript>
      <text start="0.4" dur="2.1">Merhaba &amp; hoş geldiniz</text>
      <text start="3.8" dur="3.0">İlk 3 saniyede &#39;kanca&#39; kritik!</text>
    </transcript>
  `;
  const cues = parseYoutubeCaptionXml(sampleXml);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 0);
  assert.equal(cues[0].text, 'Merhaba & hoş geldiniz');
  assert.equal(cues[1].startSec, 4);
  assert.equal(cues[1].text, "İlk 3 saniyede 'kanca' kritik!");
  assert.equal(formatSecondsClock(65), '01:05');
});

test('computeChannelCalibration calculates personal channel averages from logged outcomes', () => {
  const empty = computeChannelCalibration([]);
  assert.equal(empty.loggedCount, 0);

  const mockBase: Omit<PulseAnalysisReport, 'id' | 'overallScore' | 'actualOutcome'> = {
    createdAt: '2026-12-06T00:00:00Z',
    title: 'Test',
    platform: 'Instagram Reels',
    category: 'SaaS / Ürün Demosu',
    depth: 'standard',
    durationSec: 30,
    creditsSpent: 1,
    sourceMode: 'demo',
    hookScore: 60,
    pacingScore: 60,
    clarityScore: 60,
    ctaScore: 60,
    executiveVerdict: 'Test',
    whatWorks: [],
    retentionCurve: [],
    dropOffIssues: [],
    transcript: [],
    nextVideoAngle: 'Test',
  };

  const reports: PulseAnalysisReport[] = [
    {
      ...mockBase,
      id: 'r1',
      overallScore: 60,
      actualOutcome: { views: 10000, hold3sPct: 70, completionPct: 48, loggedAt: '2026-12-06' },
    },
    {
      ...mockBase,
      id: 'r2',
      overallScore: 80,
      actualOutcome: { views: 20000, hold3sPct: 60, completionPct: 52, loggedAt: '2026-12-06' },
    },
  ];

  const cal = computeChannelCalibration(reports);
  assert.equal(cal.loggedCount, 2);
  assert.equal(cal.avgActualViews, 15000);
  assert.equal(cal.avgActualHold3sPct, 65);
  assert.equal(cal.avgActualCompletionPct, 50);
  assert.equal(cal.avgPredictedScore, 70);
});
