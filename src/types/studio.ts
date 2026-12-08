export type WorkspaceMode = 'command' | 'pulseboost' | 'getripping' | 'report';

export type PulseTargetPlatform =
  | 'Instagram Reels'
  | 'TikTok'
  | 'YouTube Shorts'
  | 'YouTube Uzun Form';

export type PulseVideoCategory =
  | 'SaaS / Ürün Demosu'
  | 'Eğitim / Anlatım'
  | 'Yemek / Tarif'
  | 'Kutu Açılımı'
  | 'Vlog / Hikâye'
  | 'İnceleme';

export type PulseAnalysisDepth = 'standard' | 'high' | 'legendary';

export interface VideoFrameSample {
  second: number;
  mimeType: 'image/jpeg';
  data: string; // base64 without data-url prefix
}

export interface PulseAudioDiagnostics {
  hasRealAudio: boolean;
  hasRealTranscript: boolean;
  transcriptSource: 'audio-asr' | 'youtube-captions' | 'notes-inferred';
  estimatedWpm?: number;
  audioSummary: string;
  silenceOrPacingRisks: string[];
  rawTranscriptSnippet?: string;
}

export interface ActualVideoOutcome {
  views: number;
  hold3sPct: number;
  completionPct: number;
  loggedAt: string;
}

export interface ChannelCalibrationSummary {
  loggedCount: number;
  avgActualViews: number;
  avgActualHold3sPct: number;
  avgActualCompletionPct: number;
  avgPredictedScore: number;
  calibrationNote: string;
}

export interface PulseAnalyzeRequest {
  mode: 'upload' | 'url' | 'demo';
  title: string;
  platform: PulseTargetPlatform;
  category: PulseVideoCategory;
  depth: PulseAnalysisDepth;
  durationSec: number;
  url?: string;
  notes?: string;
  frames?: VideoFrameSample[];
  audioBase64?: string;
  audioMimeType?: 'audio/wav' | 'audio/mp3' | 'audio/webm';
  channelCalibration?: ChannelCalibrationSummary;
}

export interface RetentionPoint {
  second: number;
  retentionPct: number;
  eventLabel: string;
  severity: 'good' | 'watch' | 'dropoff';
}

export interface DropOffIssue {
  timestamp: string;
  second: number;
  issueTitle: string;
  whyViewersLeave: string;
  concreteFix: string;
}

export interface TranscriptSegment {
  timestamp: string;
  second: number;
  text: string;
  note?: string;
}

export interface PulseAnalysisReport {
  id: string;
  createdAt: string;
  title: string;
  platform: PulseTargetPlatform;
  category: PulseVideoCategory;
  depth: PulseAnalysisDepth;
  durationSec: number;
  creditsSpent: number;
  sourceMode: 'upload' | 'url' | 'demo';
  sourceUrl?: string;
  overallScore: number;
  hookScore: number;
  pacingScore: number;
  clarityScore: number;
  ctaScore: number;
  executiveVerdict: string;
  whatWorks: string[];
  retentionCurve: RetentionPoint[];
  dropOffIssues: DropOffIssue[];
  transcript: TranscriptSegment[];
  nextVideoAngle: string;
  audioDiagnostics?: PulseAudioDiagnostics;
  actualOutcome?: ActualVideoOutcome;
}

export interface ContentStudioRequest {
  sourceReportTitle: string;
  platform: PulseTargetPlatform;
  category: PulseVideoCategory;
  diagnosticSummary: string;
  dropOffNotes: string[];
  creatorInstructions: string;
  referenceNotes: string;
}

export interface ContentStudioOutput {
  revisedTitle: string;
  alternativeHooks: { angle: string; hookLine: string; visualCue: string }[];
  revisedScript: {
    timeRange: string;
    section: string;
    spokenLine: string;
    editorDirection: string;
  }[];
  editorCutChecklist: string[];
  followUpIdeas: { title: string; premise: string }[];
}

export type QuestTierName = 'Nano' | 'Micro' | 'Mid' | 'Macro' | 'Mega';

export interface QuestProgress {
  xp: number;
  tier: QuestTierName;
  nextTier: QuestTierName | null;
  progressPct: number;
  xpToNext: number;
}

/* ---------------- Getripping Engine Types ---------------- */

export type TtsVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface SceneTtsAudio {
  sceneId: string;
  sceneOrder: number;
  audioBase64: string; // complete WAV file (audio/wav, 24kHz mono 16-bit)
  durationSec: number;
  voiceName: TtsVoiceName;
}

export interface TrackedCreator {
  id: string;
  handle: string;
  niche: string;
  avgViews: string;
  topFormat: string;
}

export interface MinedHookPattern {
  id: string;
  hookTemplate: string;
  psychologicalTrigger: string;
  sourceHandle: string;
  estimatedHoldRate: string;
  whyItWorks: string;
}

export interface ReelScene {
  id: string;
  order: number;
  durationSec: number;
  role: 'hook' | 'problem' | 'proof' | 'payoff' | 'cta';
  headline: string;
  caption: string;
  voiceover: string;
  visualDirection: string;
  accentColor: string;
  bgImageDataUrl?: string; // optional uploaded product screenshot / B-roll image
}

export interface ReelComposition {
  id: string;
  createdAt: string;
  productName: string;
  targetAudience: string;
  brandTone: string;
  title: string;
  hookUsed: string;
  themeStyle: 'editorial-light' | 'studio-dark' | 'lapis-contrast';
  scenes: ReelScene[];
}

export interface ViralityBrainPatch {
  sceneOrder: number;
  timestamp: string;
  issue: string;
  aiTellDetected: boolean;
  suggestedHeadline: string;
  suggestedVoiceover: string;
  suggestedDurationSec: number;
}

export interface ViralityBrainAudit {
  viralityScore: number;
  hookStrength: number;
  humanAuthenticity: number;
  loopability: number;
  verdict: string;
  retentionCurve: { second: number; retentionPct: number }[];
  patches: ViralityBrainPatch[];
}

export interface TrialReelExperiment {
  id: string;
  compositionId: string;
  title: string;
  hookUsed: string;
  viralityScore: number;
  publishedAt: string;
  nonFollowerViews: number;
  holdRate3sPct: number;
  saves: number;
  shares: number;
  status: 'testing' | 'promoted' | 'rewrite';
  recommendationNote: string;
}

export interface RepurposePack {
  carouselTitle: string;
  slides: { slideNumber: number; heading: string; body: string; visualNote: string }[];
  abHookVariants: { label: string; hookLine: string; targetSegment: string }[];
}

/* ---------------- Growth Command Center (100x Unified OS) Types ---------------- */

export interface GroundedWebSource {
  title: string;
  uri: string;
}

export interface TrendRadarAngle {
  id: string;
  title: string;
  hookTemplate: string;
  platformFit: string;
  urgency: 'erken-fırsat' | 'yükselen' | 'zirve';
  trigger: string;
  executionTip: string;
}

export interface TrendRadarResult {
  niche: string;
  platform: string;
  searchedAt: string;
  summary: string;
  angles: TrendRadarAngle[];
  sources: GroundedWebSource[];
}

export interface AbVariantCurvePoint {
  second: number;
  retentionPct: number;
}

export interface AbHookVariantResult {
  id: 'A' | 'B' | 'C';
  label: string;
  angleType: string;
  hookLine: string;
  openingVisual: string;
  predictedScore: number;
  hold3sPct: number;
  completionPct: number;
  shareMultiplier: string;
  psychologicalEdge: string;
  weakness: string;
  retentionCurve: AbVariantCurvePoint[];
}

export interface AbArenaResult {
  id: string;
  topic: string;
  platform: string;
  winnerId: 'A' | 'B' | 'C';
  verdict: string;
  variants: AbHookVariantResult[];
}

export interface OmniPlatformAsset {
  platform: 'Instagram Reels' | 'TikTok' | 'YouTube Shorts' | 'X / Twitter' | 'LinkedIn';
  headlineOrHook: string;
  bodyCopy: string;
  callToAction: string;
  hashtags: string[];
  thumbnailText: string;
}

export interface OmniChannelPack {
  generatedAt: string;
  sourceTitle: string;
  assets: OmniPlatformAsset[];
}

export interface AutoRebuildMetadata {
  sourceReportId: string;
  sourceTitle: string;
  previousScore: number;
  fixedDropOffCount: number;
  repairHighlights: string[];
}

export interface BrandDnaProfile {
  id: string;
  name: string;
  productName: string;
  niche: string;
  targetAudience: string;
  brandTone: string;
  coreOffer: string;
  forbiddenCliches: string;
  primaryPlatform: 'Instagram Reels' | 'TikTok' | 'YouTube Shorts' | 'LinkedIn Video';
}

export interface AutopilotStageEvent {
  stage: 'ab_hook' | 'compose' | 'parallel_polish' | 'done' | 'error';
  status: 'running' | 'completed' | 'error';
  label: string;
  detail?: string;
  elapsedMs?: number;
}

export interface AutopilotRunResult {
  id: string;
  createdAt: string;
  totalDurationMs: number;
  cacheHit: boolean;
  winningHook: string;
  abArena: AbArenaResult;
  composition: ReelComposition;
  viralityAudit: ViralityBrainAudit;
  appliedPatchesCount: number;
  omniPack: OmniChannelPack;
  srtContent: string;
}

export type SprintDayStatus = 'taslak' | 'onaylandi' | 'hazir';

export interface SprintDayItem {
  id: string;
  dayNumber: number;
  dayLabel: string;
  publishSlot: string;
  contentPillar: string;
  status: SprintDayStatus;
  hookLine: string;
  predictedScore: number;
  composition: ReelComposition;
  captions: {
    instagram: string;
    tiktok: string;
    youtube: string;
    x: string;
    linkedin: string;
  };
}

export interface ContentSprintPlan {
  id: string;
  createdAt: string;
  brandName: string;
  niche: string;
  platform: string;
  totalDurationMs: number;
  cacheHit: boolean;
  days: SprintDayItem[];
}

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  credits: number;
  questXp: number;
  reports: PulseAnalysisReport[];
  creators: TrackedCreator[];
  minedHooks: MinedHookPattern[];
  composition: ReelComposition;
  trialReels: TrialReelExperiment[];
  brandProfiles?: BrandDnaProfile[];
  activeBrandId?: string;
  sprintPlan?: ContentSprintPlan | null;
}


