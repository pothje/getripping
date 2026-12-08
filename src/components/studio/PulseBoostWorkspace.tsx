import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Film,
  Link2,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PULSE_DEMO_PRESET } from '../../data/studioSeeds';
import type {
  ActualVideoOutcome,
  ContentStudioOutput,
  PulseAnalysisDepth,
  PulseAnalysisReport,
  PulseTargetPlatform,
  PulseVideoCategory,
  VideoFrameSample,
} from '../../types/studio';
import {
  computeChannelCalibration,
  extractMonoWavBase64FromVideoFile,
} from '../../utils/audioTools';
import {
  extractVideoFramesFromFile,
  generateDemoKeyframes,
} from '../../utils/mediaTools';
import {
  computeQuestProgress,
  deductCredits,
  getDepthCreditCost,
  validateExternalVideoUrl,
} from '../../utils/studioLogic';

type PulseSubTab = 'analyze' | 'studio' | 'quests';

const PLATFORMS: PulseTargetPlatform[] = [
  'Instagram Reels',
  'TikTok',
  'YouTube Shorts',
  'YouTube Uzun Form',
];

const CATEGORIES: PulseVideoCategory[] = [
  'SaaS / Ürün Demosu',
  'Eğitim / Anlatım',
  'Yemek / Tarif',
  'Kutu Açılımı',
  'Vlog / Hikâye',
  'İnceleme',
];

const DEPTHS: {
  id: PulseAnalysisDepth;
  label: string;
  desc: string;
  multiplier: string;
}[] = [
  { id: 'standard', label: 'Standard', desc: 'Hızlı ön kontrol', multiplier: '1× kredi' },
  { id: 'high', label: 'High Standard', desc: 'Büyüme odaklı', multiplier: '2× kredi' },
  { id: 'legendary', label: 'Legendary (1M+)', desc: 'Cerrahi derinlik', multiplier: '3× kredi' },
];

interface PulseBoostWorkspaceProps {
  credits: number;
  questXp: number;
  reports: PulseAnalysisReport[];
  onCreditsChange: (nextCredits: number) => void;
  onAddQuestXp: (delta: number) => void;
  onReportCreated: (report: PulseAnalysisReport) => void;
  onLogReportOutcome: (reportId: string, outcome: ActualVideoOutcome) => void;
  onAutoRebuildInGetripping?: (report: PulseAnalysisReport) => Promise<void>;
  rebuildingToGetripping?: boolean;
}

export function PulseBoostWorkspace({
  credits,
  questXp,
  reports,
  onCreditsChange,
  onAddQuestXp,
  onReportCreated,
  onLogReportOutcome,
  onAutoRebuildInGetripping,
  rebuildingToGetripping = false,
}: PulseBoostWorkspaceProps) {
  const [subTab, setSubTab] = useState<PulseSubTab>('analyze');
  const [rebuildError, setRebuildError] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'upload' | 'url' | 'demo'>('demo');
  const [title, setTitle] = useState<string>(PULSE_DEMO_PRESET.title);
  const [platform, setPlatform] = useState<PulseTargetPlatform>(
    PULSE_DEMO_PRESET.platform
  );
  const [category, setCategory] = useState<PulseVideoCategory>(
    PULSE_DEMO_PRESET.category
  );
  const [depth, setDepth] = useState<PulseAnalysisDepth>('high');
  const [durationSec, setDurationSec] = useState<number>(
    PULSE_DEMO_PRESET.durationSec
  );
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [notes, setNotes] = useState<string>(PULSE_DEMO_PRESET.notes);

  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [extractedFrames, setExtractedFrames] = useState<VideoFrameSample[]>([]);
  const [extractedAudioBase64, setExtractedAudioBase64] = useState<string | null>(null);
  const [extractedAudioSec, setExtractedAudioSec] = useState<number>(0);
  const [extractingFrames, setExtractingFrames] = useState<boolean>(false);

  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<PulseAnalysisReport | null>(
    reports[0] ?? null
  );
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(0);

  // Outcome calibration editor state
  const [editingOutcomeId, setEditingOutcomeId] = useState<string | null>(null);
  const [outcomeViews, setOutcomeViews] = useState<number>(12500);
  const [outcomeHold3s, setOutcomeHold3s] = useState<number>(64);
  const [outcomeComp, setOutcomeComp] = useState<number>(42);

  // Content Studio State
  const [studioInstructions, setStudioInstructions] = useState<string>(
    'İlk 3 saniyedeki selamlamayı kaldır, merak boşluğu oluşturan doğrudan bir kanca yaz ve 20. saniyede ritim kırıcı ekle.'
  );
  const [studioRefNotes, setStudioRefNotes] = useState<string>('');
  const [studioLoading, setStudioLoading] = useState<boolean>(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [studioOutput, setStudioOutput] = useState<ContentStudioOutput | null>(
    null
  );

  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);

  const estimatedCost = getDepthCreditCost(depth, durationSec);
  const quest = computeQuestProgress(questXp);
  const channelCalibration = computeChannelCalibration(reports);

  const handleFileUpload = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setExtractingFrames(true);
    setUploadedFileName(file.name);
    setTitle(file.name.replace(/\.[^/.]+$/, ''));
    setExtractedAudioBase64(null);
    setExtractedAudioSec(0);

    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    const localUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl(localUrl);

    try {
      const [info, audioResult] = await Promise.all([
        extractVideoFramesFromFile(file, 8),
        extractMonoWavBase64FromVideoFile(file, 75),
      ]);
      setDurationSec(info.durationSec);
      setExtractedFrames(info.frames);
      if (audioResult) {
        setExtractedAudioBase64(audioResult.base64);
        setExtractedAudioSec(audioResult.durationSec);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Video kareleri ve ses kanalı çıkarılırken hata oluştu.'
      );
    } finally {
      setExtractingFrames(false);
    }
  };

  const handleRunAnalysis = async () => {
    setErrorMsg(null);

    if (sourceMode === 'url') {
      const check = validateExternalVideoUrl(videoUrl);
      if (!check.valid) {
        setErrorMsg(check.error ?? 'Geçersiz video bağlantısı.');
        return;
      }
    }

    if (sourceMode === 'upload' && extractedFrames.length === 0 && !notes.trim()) {
      setErrorMsg(
        'Lütfen bir MP4/MOV video dosyası yükleyin veya senaryo notu ekleyin.'
      );
      return;
    }

    const creditCheck = deductCredits(credits, estimatedCost);
    if (!creditCheck.ok) {
      setErrorMsg(creditCheck.error ?? 'Yetersiz kredi.');
      return;
    }

    setAnalyzing(true);
    try {
      const framesToSend =
        sourceMode === 'upload'
          ? extractedFrames
          : sourceMode === 'demo'
          ? generateDemoKeyframes(title || PULSE_DEMO_PRESET.title)
          : [];

      const response = await fetch('/api/pulse/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: sourceMode,
          title: title.trim() || 'Video Taslağı',
          platform,
          category,
          depth,
          durationSec,
          url: sourceMode === 'url' ? videoUrl.trim() : undefined,
          notes: notes.trim(),
          frames: framesToSend,
          audioBase64:
            sourceMode === 'upload' && extractedAudioBase64
              ? extractedAudioBase64
              : undefined,
          audioMimeType: 'audio/wav',
          channelCalibration:
            channelCalibration.loggedCount > 0 ? channelCalibration : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Video analizi tamamlanamadı.');
      }

      const report = data as PulseAnalysisReport;
      onCreditsChange(creditCheck.remaining);
      onAddQuestXp(depth === 'legendary' ? 120 : depth === 'high' ? 80 : 50);
      onReportCreated(report);
      setActiveReport(report);
      setSelectedPointIdx(Math.min(2, Math.max(0, report.retentionCurve.length - 1)));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Sunucu bağlantısında hata oluştu.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const seekVideoToSecond = (second: number) => {
    if (videoPlayerRef.current) {
      videoPlayerRef.current.currentTime = second;
      videoPlayerRef.current.play().catch(() => {});
    }
  };

  const handleSendToStudio = () => {
    if (!activeReport) return;
    setStudioOutput(null);
    setStudioError(null);
    setSubTab('studio');
  };

  const handleRunStudioRevision = async () => {
    setStudioError(null);
    setStudioLoading(true);

    const targetReport = activeReport;
    try {
      const response = await fetch('/api/pulse/studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceReportTitle: targetReport?.title ?? (title || 'Yeni Video Senaryosu'),
          platform: targetReport?.platform ?? platform,
          category: targetReport?.category ?? category,
          diagnosticSummary:
            targetReport?.executiveVerdict ??
            'İlk 3 saniye kancasını güçlendir ve orta bölümdeki düşüşü engelle.',
          dropOffNotes:
            targetReport?.dropOffIssues.map(
              (d) => `[${d.timestamp}] ${d.issueTitle}: ${d.concreteFix}`
            ) ?? [],
          creatorInstructions: studioInstructions,
          referenceNotes: studioRefNotes,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Content Studio revizyonu üretilemedi.');
      }

      setStudioOutput(data as ContentStudioOutput);
      onAddQuestXp(60);
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Content Studio isteği başarısız oldu.'
      );
    } finally {
      setStudioLoading(false);
    }
  };

  // Chart helper for activeReport
  const renderRetentionChart = (report: PulseAnalysisReport) => {
    const pts = report.retentionCurve.length
      ? report.retentionCurve
      : [{ second: 0, retentionPct: 100, eventLabel: 'Açılış', severity: 'good' as const }];
    const maxSec = Math.max(10, report.durationSec, pts[pts.length - 1].second);
    const chartW = 620;
    const chartH = 210;
    const padL = 42;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const plotW = chartW - padL - padR;
    const plotH = chartH - padT - padB;

    const toX = (sec: number) => padL + (sec / maxSec) * plotW;
    const toY = (pct: number) => padT + ((100 - Math.max(0, Math.min(100, pct))) / 100) * plotH;

    const linePts = pts
      .map((p) => `${toX(p.second).toFixed(1)},${toY(p.retentionPct).toFixed(1)}`)
      .join(' ');
    const areaPts = [
      `${toX(pts[0].second).toFixed(1)},${toY(0).toFixed(1)}`,
      ...pts.map((p) => `${toX(p.second).toFixed(1)},${toY(p.retentionPct).toFixed(1)}`),
      `${toX(pts[pts.length - 1].second).toFixed(1)},${toY(0).toFixed(1)}`,
    ].join(' ');

    const focused = pts[selectedPointIdx] ?? pts[0];

    return (
      <div>
        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          role="img"
          aria-label="Yayın öncesi tahmini izleyici tutma ve düşüş eğrisi"
          className="w-full h-auto overflow-visible"
        >
          {[0, 25, 50, 75, 100].map((val) => {
            const y = toY(val);
            return (
              <g key={val}>
                <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#ECE7DC" strokeWidth="1" />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#78716C"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  %{val}
                </text>
              </g>
            );
          })}
          <polygon points={areaPts} fill="#0F5132" fillOpacity="0.09" />
          <polyline points={linePts} fill="none" stroke="#0F5132" strokeWidth="2.2" />
          {pts.map((p, idx) => {
            const cx = toX(p.second);
            const cy = toY(p.retentionPct);
            const isSelected = idx === selectedPointIdx;
            const dotColor =
              p.severity === 'dropoff'
                ? '#DC2626'
                : p.severity === 'watch'
                ? '#D97706'
                : '#0F5132';
            return (
              <g key={`${p.second}-${idx}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 6 : 4}
                  fill={dotColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={chartH - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill={isSelected ? '#1C1917' : '#78716C'}
                  fontWeight={isSelected ? '600' : '400'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {p.second}s
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {pts.map((p, idx) => (
            <button
              key={`${p.second}-${idx}`}
              type="button"
              onClick={() => {
                setSelectedPointIdx(idx);
                seekVideoToSecond(p.second);
              }}
              className={`px-2.5 py-1 font-mono text-xs tabular-figures rounded-sm border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                idx === selectedPointIdx
                  ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                  : 'bg-[#F9F7F2] text-[#44403C] border-[#E5DFD3] hover:border-[#A8A29E]'
              }`}
            >
              {p.second}s · %{p.retentionPct}
            </button>
          ))}
        </div>

        <div className="mt-3 pt-3 border-t border-[#ECE7DC] text-sm text-[#44403C]">
          <span className="font-mono text-xs font-semibold text-[#0F5132] mr-2">
            [{focused.second}. sn · %{focused.retentionPct}]
          </span>
          <span>{focused.eventLabel}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Sub-Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E5DFD3]">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] mb-1">
            <span className="font-semibold text-[#0F5132] whitespace-nowrap">PulseBoost Lab</span>
            <span aria-hidden="true">·</span>
            <span>Yayın Öncesi Çok Modlu Teşhis & Content Studio</span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Yayınlamadan Önce Video Performansını Test Et
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-xs font-mono tabular-figures text-[#57534E]">
            <span>Kalan Kredi: </span>
            <strong className="text-[#1C1917]">{credits}</strong>
            <span className="mx-2 text-[#D6CEBE]">|</span>
            <span>Seviye: </span>
            <strong className="text-[#0F5132]">
              {quest.tier} ({quest.xp} XP)
            </strong>
          </div>

          <div
            role="tablist"
            aria-label="PulseBoost modülleri"
            className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md"
          >
            {(
              [
                { id: 'analyze', label: 'Video Analizi' },
                { id: 'studio', label: 'Content Studio' },
                { id: 'quests', label: `Geçmiş & Quests (${reports.length})` },
              ] as { id: PulseSubTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  subTab === tab.id
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'analyze' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column: Ingestion & Calibration Form */}
          <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#1C1917] mb-2.5">
                1. Video Kaynağı
              </p>
              <div
                role="group"
                aria-label="Video yükleme yöntemi"
                className="grid grid-cols-3 gap-1.5 p-1 bg-[#F5F2EB] border border-[#E5DFD3] rounded-sm"
              >
                <button
                  type="button"
                  aria-pressed={sourceMode === 'upload'}
                  onClick={() => setSourceMode('upload')}
                  className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 text-[11px] sm:text-xs font-medium rounded-xs whitespace-nowrap cursor-pointer ${
                    sourceMode === 'upload'
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Upload className="hidden sm:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>MP4 / MOV</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sourceMode === 'url'}
                  onClick={() => setSourceMode('url')}
                  className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 text-[11px] sm:text-xs font-medium rounded-xs whitespace-nowrap cursor-pointer ${
                    sourceMode === 'url'
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Link2 className="hidden sm:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Bağlantı</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sourceMode === 'demo'}
                  onClick={() => {
                    setSourceMode('demo');
                    setTitle(PULSE_DEMO_PRESET.title);
                    setPlatform(PULSE_DEMO_PRESET.platform);
                    setCategory(PULSE_DEMO_PRESET.category);
                    setDurationSec(PULSE_DEMO_PRESET.durationSec);
                    setNotes(PULSE_DEMO_PRESET.notes);
                  }}
                  className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 text-[11px] sm:text-xs font-medium rounded-xs whitespace-nowrap cursor-pointer ${
                    sourceMode === 'demo'
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Film className="hidden sm:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Örnek Taslak</span>
                </button>
              </div>
            </div>

            {sourceMode === 'upload' && (
              <div className="space-y-3">
                <label
                  htmlFor="pulse-video-file"
                  className="block border border-dashed border-[#C8C0B0] bg-[#FAF8F4] rounded-sm p-5 text-center cursor-pointer hover:border-[#0F5132] transition-colors"
                >
                  <Upload className="w-5 h-5 mx-auto mb-2 text-[#57534E]" aria-hidden="true" />
                  <div className="text-sm font-medium text-[#1C1917]">
                    {uploadedFileName || 'Taslak MP4, MOV veya WebM dosyası seçin'}
                  </div>
                    <div className="text-xs text-[#78716C] mt-1">
                      Tarayıcıda otomatik 8 zaman damgalı kare + 16kHz WAV ses kanalı çıkarılarak gerçek çok modlu analiz yapılır
                    </div>
                    <input
                      id="pulse-video-file"
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>

                  {extractingFrames && (
                    <p className="text-xs text-[#57534E] flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Video kareleri ve ses kanalı çıkarılıyor...</span>
                    </p>
                  )}

                  {uploadedPreviewUrl && (
                    <div className="space-y-2">
                      <video
                        ref={videoPlayerRef}
                        src={uploadedPreviewUrl}
                        controls
                        className="w-full max-h-56 rounded-sm bg-[#1C1917] object-contain"
                      />
                      <div className="font-mono text-[11px] text-[#78716C] tabular-figures">
                        Süre: {durationSec}s · Kare: {extractedFrames.length} adet ·{' '}
                        {extractedAudioBase64
                          ? `Ses kanalı: ${extractedAudioSec}s WAV hazır (ASR aktif)`
                          : 'Ses kanalı bulunamadı (kare + not modu)'}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {sourceMode === 'url' && (
              <div>
                <label
                  htmlFor="pulse-url-input"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Herkese Açık YouTube, TikTok veya Instagram Reels URL
                </label>
                <input
                  id="pulse-url-input"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pulse-title-input"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Video Başlığı
                </label>
                <input
                  id="pulse-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn. İlk 100 Kullanıcı Reels Taslağı"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
                />
              </div>

              <div>
                <label
                  htmlFor="pulse-duration-input"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Video Süresi (saniye)
                </label>
                <input
                  id="pulse-duration-input"
                  type="number"
                  min={5}
                  max={1800}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value) || 45)}
                  className="w-full px-3 py-2 font-mono text-sm tabular-figures bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pulse-platform-select"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  2. Hedef Platform Kuralı
                </label>
                <select
                  id="pulse-platform-select"
                  value={platform}
                  onChange={(e) =>
                    setPlatform(e.target.value as PulseTargetPlatform)
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pulse-category-select"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  İçerik Kategorisi
                </label>
                <select
                  id="pulse-category-select"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as PulseVideoCategory)
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#57534E] mb-2">
                3. Analiz Derinliği (Kredi Maliyeti Önceden Görünür)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DEPTHS.map((d) => {
                  const selected = depth === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDepth(d.id)}
                      className={`text-left p-3 rounded-sm border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#EDF5F0] border-[#0F5132] text-[#1C1917]'
                          : 'bg-[#FAF8F4] border-[#E5DFD3] text-[#57534E] hover:border-[#A8A29E]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1C1917] leading-snug">
                        {d.label}
                      </div>
                      <div className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                        {d.desc}
                      </div>
                      <div className="font-mono text-[10px] font-medium text-[#0F5132] tabular-figures mt-1.5">
                        {d.multiplier}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="pulse-notes-textarea"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Konuşma Metni / Taslak Bağlamı (Opsiyonel)
              </label>
              <textarea
                id="pulse-notes-textarea"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Videoda söylediğiniz cümleleri veya sahne akışını ekleyin..."
                className="w-full px-3 py-2 text-sm leading-relaxed bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="pt-2 border-t border-[#ECE7DC] flex items-center justify-between gap-4">
              <div className="font-mono text-xs text-[#57534E] tabular-figures">
                Maliyet: <strong className="text-[#1C1917]">{estimatedCost} kredi</strong>
              </div>
              <button
                type="button"
                disabled={analyzing || extractingFrames}
                onClick={handleRunAnalysis}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Gemini Analiz Ediyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Yayın Öncesi Testi Başlat</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Diagnostic Results Panel */}
          <div className="xl:col-span-7 space-y-6">
            {!activeReport ? (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-10 text-center">
                <Film className="w-8 h-8 mx-auto mb-3 text-[#78716C]" aria-hidden="true" />
                <h2 className="font-editorial text-xl text-[#1C1917] mb-2">
                  Henüz Yayın Öncesi Rapor Oluşturulmadı
                </h2>
                <p className="text-sm text-[#57534E] max-w-md mx-auto leading-relaxed">
                  Soldan bir MP4/MOV taslağı yükleyin, YouTube/TikTok bağlantısı
                  yapıştırın veya hazır örnek taslakla <strong>Yayın Öncesi Testi Başlat</strong>{' '}
                  düğmesine tıklayarak gerçek Gemini çok modlu teşhis raporunu görün.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 mb-5 border-b border-[#ECE7DC]">
                    <div>
                      <div className="text-xs text-[#78716C] mb-1">
                        {activeReport.platform} · {activeReport.category} ·{' '}
                        {activeReport.depth.toUpperCase()} · {activeReport.durationSec}s
                      </div>
                      <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                        {activeReport.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onAutoRebuildInGetripping && (
                        <button
                          type="button"
                          disabled={rebuildingToGetripping}
                          data-testid="auto-rebuild-btn"
                          onClick={async () => {
                            setRebuildError(null);
                            try {
                              await onAutoRebuildInGetripping(activeReport);
                            } catch (err) {
                              setRebuildError(
                                err instanceof Error
                                  ? err.message
                                  : 'Otomatik yeniden inşa başarısız oldu.'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {rebuildingToGetripping ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              <span>Getripping’de İnşa Ediliyor…</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Düşüşleri Onar → Getripping’de İnşa Et</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSendToStudio}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Content Studio’ya Gönder</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {rebuildError && (
                    <div
                      role="alert"
                      className="mb-4 p-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{rebuildError}</span>
                    </div>
                  )}

                  {/* 5 Tabular Score KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pb-5 mb-6 border-b border-[#ECE7DC]">
                    {[
                      { label: 'Genel Skor', value: activeReport.overallScore },
                      { label: 'Kanca (0–3s)', value: activeReport.hookScore },
                      { label: 'Tempo', value: activeReport.pacingScore },
                      { label: 'Mesaj Netliği', value: activeReport.clarityScore },
                      { label: 'CTA Gücü', value: activeReport.ctaScore },
                    ].map((kpi) => (
                      <div key={kpi.label}>
                        <div className="text-xs text-[#78716C]">{kpi.label}</div>
                        <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures mt-1">
                          {kpi.value}
                          <span className="text-xs font-normal text-[#78716C]">/100</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-sm leading-relaxed text-[#44403C] mb-6">
                    <strong className="text-[#1C1917]">Teşhis Özeti: </strong>
                    {activeReport.executiveVerdict}
                  </p>

                  <div className="mb-6">
                    <h3 className="text-xs font-semibold text-[#1C1917] mb-3">
                      Saniye Bazlı İzleyici Tutma ve Düşüş Eğrisi
                    </h3>
                    {renderRetentionChart(activeReport)}
                  </div>

                  <div className="pt-5 border-t border-[#ECE7DC]">
                    <h3 className="text-xs font-semibold text-[#0F5132] mb-2.5">
                      Videoda İyi Çalışan Unsurlar
                    </h3>
                    <ul className="space-y-1.5 text-sm text-[#44403C]">
                      {activeReport.whatWorks.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2
                            className="w-4 h-4 text-[#0F5132] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Real Audio, Pacing & Transcript Diagnostics */}
                {activeReport.audioDiagnostics && (
                  <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Mic className="w-4 h-4 text-[#0F5132]" aria-hidden="true" />
                        <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                          Ses Ritmi, Konuşma Hızı ve Transkript Kaynağı
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-[#57534E] tabular-figures">
                        {activeReport.audioDiagnostics.transcriptSource === 'audio-asr'
                          ? 'Kaynak: Gerçek Ses Dökümü (Gemini 3.5 ASR)'
                          : activeReport.audioDiagnostics.transcriptSource ===
                            'youtube-captions'
                          ? 'Kaynak: Gerçek YouTube Altyazısı'
                          : 'Kaynak: Senaryo / Kare Çıkarımı'}
                        {activeReport.audioDiagnostics.estimatedWpm
                          ? ` · ~${activeReport.audioDiagnostics.estimatedWpm} kelime/dk`
                          : ''}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-[#44403C]">
                      {activeReport.audioDiagnostics.audioSummary}
                    </p>

                    {activeReport.audioDiagnostics.silenceOrPacingRisks.length > 0 && (
                      <div className="pt-3 border-t border-[#ECE7DC]">
                        <h4 className="text-xs font-semibold text-[#1C1917] mb-2">
                          Ses ve Tempo Riskleri
                        </h4>
                        <ul className="space-y-1.5 text-sm text-[#57534E]">
                          {activeReport.audioDiagnostics.silenceOrPacingRisks.map(
                            (risk, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="font-mono text-xs text-[#9A3412] mt-0.5">
                                  !
                                </span>
                                <span>{risk}</span>
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Drop-off Diagnostic Breakdown */}
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
                  <h3 className="font-editorial text-xl font-medium text-[#1C1917] mb-4">
                    Tespit Edilen Düşüş Noktaları (Drop-Off Analizi)
                  </h3>
                  <div className="divide-y divide-[#ECE7DC]">
                    {activeReport.dropOffIssues.map((issue, idx) => (
                      <div
                        key={`${issue.timestamp}-${idx}`}
                        className="py-4 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-baseline justify-between gap-3 mb-1.5">
                          <div className="text-sm font-semibold text-[#1C1917]">
                            {issue.issueTitle}
                          </div>
                          <button
                            type="button"
                            onClick={() => seekVideoToSecond(issue.second)}
                            className="font-mono text-xs text-[#9A3412] hover:underline tabular-figures shrink-0 cursor-pointer"
                          >
                            {issue.timestamp}
                          </button>
                        </div>
                        <p className="text-sm text-[#57534E] leading-relaxed mb-2">
                          <strong>Neden düşüş olur: </strong>
                          {issue.whyViewersLeave}
                        </p>
                        <p className="text-sm text-[#1C1917] leading-relaxed">
                          <strong className="text-[#0F5132]">Somut düzeltme: </strong>
                          {issue.concreteFix}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Full Timestamped Transcript */}
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                      Tam Zaman Kodlu Transkript ve Akış
                    </h3>
                    <span className="font-mono text-xs text-[#78716C] tabular-figures">
                      {activeReport.transcript.length} bölüm
                    </span>
                  </div>
                  <div className="divide-y divide-[#ECE7DC]">
                    {activeReport.transcript.map((seg, i) => (
                      <div
                        key={`${seg.timestamp}-${i}`}
                        className="py-3 first:pt-0 last:pb-0 grid grid-cols-12 gap-3 text-sm"
                      >
                        <div className="col-span-2 font-mono text-xs text-[#78716C] tabular-figures pt-0.5">
                          {seg.timestamp}
                        </div>
                        <div className="col-span-10">
                          <p className="text-[#1C1917] leading-relaxed">{seg.text}</p>
                          {seg.note && (
                            <p className="text-xs text-[#57534E] mt-1">
                              Not: {seg.note}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {subTab === 'studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-5">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                Content Studio — Senaryo ve Revizyon Masası
              </h2>
              <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                Analiz bulgularına ek talimatlar ve referans notları ekleyerek
                düşüş noktaları temizlenmiş yeni senaryo üretin.
              </p>
            </div>

            {activeReport && (
              <div className="p-3.5 bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm text-xs text-[#44403C] space-y-1">
                <div className="font-semibold text-[#1C1917]">
                  Aktarılan Rapor: {activeReport.title}
                </div>
                <div>
                  {activeReport.platform} · Skor: {activeReport.overallScore}/100 ·{' '}
                  {activeReport.dropOffIssues.length} düşüş noktası aktarıldı
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="studio-instructions"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Üretici Yönergeleri
              </label>
              <textarea
                id="studio-instructions"
                rows={4}
                value={studioInstructions}
                onChange={(e) => setStudioInstructions(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            <div>
              <label
                htmlFor="studio-ref-notes"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Ek Doküman / Ürün Verileri / Hedef CTA
              </label>
              <textarea
                id="studio-ref-notes"
                rows={3}
                value={studioRefNotes}
                onChange={(e) => setStudioRefNotes(e.target.value)}
                placeholder="Örn. 14 günde 114 organik kayıt verisini mutlaka ilk 5 saniyede kullan..."
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            {studioError && (
              <div
                role="alert"
                className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
              >
                {studioError}
              </div>
            )}

            <button
              type="button"
              disabled={studioLoading}
              onClick={handleRunStudioRevision}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 cursor-pointer"
            >
              {studioLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Revize Senaryo Üretiliyor...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Revize Senaryo ve Kancaları Üret</span>
                </>
              )}
            </button>
          </div>

          <div className="xl:col-span-7 space-y-6">
            {!studioOutput ? (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-10 text-center">
                <FileText className="w-7 h-7 mx-auto mb-3 text-[#78716C]" aria-hidden="true" />
                <h3 className="font-editorial text-lg text-[#1C1917] mb-1.5">
                  Content Studio Çıktısı Hazır Bekliyor
                </h3>
                <p className="text-sm text-[#57534E] max-w-md mx-auto">
                  Soldaki yönergeleri onaylayıp <strong>Revize Senaryo ve Kancaları Üret</strong>{' '}
                  düğmesine bastığınızda 3 alternatif kanca, kurgucu kesim listesi
                  ve yenilenmiş senaryo burada oluşturulur.
                </p>
              </div>
            ) : (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-6">
                <div className="pb-4 border-b border-[#ECE7DC]">
                  <p className="font-mono text-xs text-[#0F5132] mb-1">
                    REVİZE SENARYO PAKETİ
                  </p>
                  <h3 className="font-editorial text-2xl font-medium text-[#1C1917]">
                    {studioOutput.revisedTitle}
                  </h3>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#1C1917] mb-3">
                    3 Alternatif İlk 3 Saniye Kancası
                  </h4>
                  <div className="space-y-3">
                    {studioOutput.alternativeHooks.map((h, i) => (
                      <div
                        key={i}
                        className="p-3.5 bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm"
                      >
                        <div className="text-xs font-semibold text-[#0F5132] mb-1">
                          {h.angle}
                        </div>
                        <div className="text-sm font-medium text-[#1C1917] mb-1">
                          &ldquo;{h.hookLine}&rdquo;
                        </div>
                        <div className="text-xs text-[#57534E]">
                          Görsel yönlendirme: {h.visualCue}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-[#ECE7DC]">
                  <h4 className="text-xs font-semibold text-[#1C1917] mb-3">
                    Saniye Bazlı Revize Senaryo
                  </h4>
                  <div className="divide-y divide-[#ECE7DC]">
                    {studioOutput.revisedScript.map((beat, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-baseline gap-3 mb-1">
                          <span className="font-mono text-xs text-[#0F5132] tabular-figures">
                            {beat.timeRange}
                          </span>
                          <span className="text-xs font-semibold text-[#1C1917]">
                            {beat.section}
                          </span>
                        </div>
                        <p className="text-sm text-[#1C1917] leading-relaxed">
                          {beat.spokenLine}
                        </p>
                        <p className="text-xs text-[#78716C] mt-1">
                          Kurgu notu: {beat.editorDirection}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-[#ECE7DC]">
                  <div>
                    <h4 className="text-xs font-semibold text-[#1C1917] mb-2.5">
                      Kurgucu Kesim Kontrol Listesi
                    </h4>
                    <ul className="space-y-2 text-sm text-[#44403C]">
                      {studioOutput.editorCutChecklist.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-mono text-xs text-[#0F5132]">—</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-[#1C1917] mb-2.5">
                      Sonraki Video Fikirleri
                    </h4>
                    <ul className="space-y-2.5 text-sm">
                      {studioOutput.followUpIdeas.map((idea, i) => (
                        <li key={i}>
                          <div className="font-medium text-[#1C1917]">
                            {idea.title}
                          </div>
                          <div className="text-xs text-[#57534E] mt-0.5">
                            {idea.premise}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'quests' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-6">
            <div>
              <p className="font-mono text-xs text-[#0F5132] mb-1">
                CONTENT QUESTS · NANO → MEGA
              </p>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                Seviye: {quest.tier}
              </h2>
              <p className="text-sm text-[#57534E] mt-1">
                {quest.nextTier
                  ? `${quest.nextTier} seviyesine geçmek için ${quest.xpToNext} XP kaldı.`
                  : 'En üst Mega üretici seviyesine ulaştınız.'}
              </p>
              <div className="mt-4">
                <div className="flex justify-between font-mono text-xs tabular-figures text-[#57534E] mb-1.5">
                  <span>{quest.xp} XP</span>
                  <span>%{quest.progressPct}</span>
                </div>
                <div className="w-full h-2.5 bg-[#EFECE4] rounded-xs overflow-hidden">
                  <div
                    className="h-full w-full bg-[#0F5132] origin-left"
                    style={{ transform: `scaleX(${quest.progressPct / 100})` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[#ECE7DC] space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Aylık Kredi Havuzu
                </h3>
                <span className="font-mono text-lg font-semibold text-[#1C1917] tabular-figures">
                  {credits} / 25 kredi
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#57534E]">
                PulseBoost politikasına birebir uygun olarak kullanılmayan aylık
                krediler sonraki döneme devretmez. Yeni fatura dönemini test
                etmek için kredileri yenileyebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => onCreditsChange(25)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#F5F2EB] border border-[#D6CEBE] rounded-sm hover:bg-[#ECE7DC] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Aylık 25 Krediyi Yenile</span>
              </button>
            </div>
            <div className="pt-5 border-t border-[#ECE7DC] space-y-2.5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Kanal Performans Kalibrasyonu
                </h3>
                <span className="font-mono text-xs font-semibold text-[#0F5132] tabular-figures">
                  {channelCalibration.loggedCount} gerçek sonuç
                </span>
              </div>
              {channelCalibration.loggedCount > 0 && (
                <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#ECE7DC] font-mono text-xs tabular-figures">
                  <div>
                    <div className="text-[10px] text-[#78716C]">Ort. İzlenme</div>
                    <div className="font-semibold text-[#1C1917]">
                      {channelCalibration.avgActualViews.toLocaleString('tr-TR')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#78716C]">3 sn Tutma</div>
                    <div className="font-semibold text-[#0F5132]">
                      %{channelCalibration.avgActualHold3sPct}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#78716C]">Tamamlanma</div>
                    <div className="font-semibold text-[#1C1917]">
                      %{channelCalibration.avgActualCompletionPct}
                    </div>
                  </div>
                </div>
              )}
              <p className="text-xs leading-relaxed text-[#57534E]">
                {channelCalibration.calibrationNote}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
            <h2 className="font-editorial text-xl font-medium text-[#1C1917] mb-4">
              Kaydedilmiş Video Analiz Raporları ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-sm text-[#57534E]">
                Henüz kaydedilmiş analiz yok. Video Analizi sekmesinden ilk
                testinizi başlatın.
              </p>
            ) : (
              <div className="divide-y divide-[#ECE7DC]">
                {reports.map((rep) => {
                  const isEditingOutcome = editingOutcomeId === rep.id;
                  return (
                    <div
                      key={rep.id}
                      className="py-4 first:pt-0 last:pb-0 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#1C1917] truncate">
                            {rep.title}
                          </div>
                          <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-2 mt-0.5">
                            <span>{rep.platform}</span>
                            <span>·</span>
                            <span>{rep.depth}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-figures">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {rep.durationSec}s
                            </span>
                            {rep.actualOutcome && (
                              <>
                                <span>·</span>
                                <span className="font-mono text-[#0F5132] font-medium tabular-figures">
                                  Gerçek: {rep.actualOutcome.views.toLocaleString('tr-TR')} izlenme · %{rep.actualOutcome.hold3sPct} (3s)
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-mono text-sm font-semibold text-[#0F5132] tabular-figures">
                            {rep.overallScore}/100
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingOutcome) {
                                setEditingOutcomeId(null);
                              } else {
                                setEditingOutcomeId(rep.id);
                                setOutcomeViews(rep.actualOutcome?.views ?? 12500);
                                setOutcomeHold3s(rep.actualOutcome?.hold3sPct ?? 64);
                                setOutcomeComp(rep.actualOutcome?.completionPct ?? 42);
                              }
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0F5132] border border-[#C6E0D0] bg-[#EDF5F0] rounded-sm hover:bg-[#E0EFE6] cursor-pointer"
                          >
                            {rep.actualOutcome ? 'Sonucu Güncelle' : 'Gerçek Sonuç Gir'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveReport(rep);
                              setSubTab('analyze');
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-[#1C1917] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
                          >
                            Raporu Aç
                          </button>
                        </div>
                      </div>

                      {isEditingOutcome && (
                        <div className="p-3.5 bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm space-y-3">
                          <div className="text-xs font-semibold text-[#1C1917]">
                            Yayın Sonrası Gerçek Performans (Kanal Kalibrasyonunu Besler)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label
                                htmlFor={`outcome-views-${rep.id}`}
                                className="block text-[11px] text-[#57534E] mb-1"
                              >
                                Gerçek İzlenme
                              </label>
                              <input
                                id={`outcome-views-${rep.id}`}
                                type="number"
                                min={0}
                                value={outcomeViews}
                                onChange={(e) => setOutcomeViews(Number(e.target.value) || 0)}
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`outcome-hold3s-${rep.id}`}
                                className="block text-[11px] text-[#57534E] mb-1"
                              >
                                3 sn Tutma (%)
                              </label>
                              <input
                                id={`outcome-hold3s-${rep.id}`}
                                type="number"
                                min={0}
                                max={100}
                                value={outcomeHold3s}
                                onChange={(e) =>
                                  setOutcomeHold3s(
                                    Math.max(0, Math.min(100, Number(e.target.value) || 0))
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`outcome-comp-${rep.id}`}
                                className="block text-[11px] text-[#57534E] mb-1"
                              >
                                Tamamlanma (%)
                              </label>
                              <input
                                id={`outcome-comp-${rep.id}`}
                                type="number"
                                min={0}
                                max={100}
                                value={outcomeComp}
                                onChange={(e) =>
                                  setOutcomeComp(
                                    Math.max(0, Math.min(100, Number(e.target.value) || 0))
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingOutcomeId(null)}
                              className="px-3 py-1.5 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              Vazgeç
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onLogReportOutcome(rep.id, {
                                  views: outcomeViews,
                                  hold3sPct: outcomeHold3s,
                                  completionPct: outcomeComp,
                                  loggedAt: new Date().toISOString().slice(0, 10),
                                });
                                setEditingOutcomeId(null);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] cursor-pointer"
                            >
                              Kalibrasyona Kaydet
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
