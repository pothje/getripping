import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Loader2,
  Play,
  RotateCcw,
  SearchCheck,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  AutopilotRunResult,
  AutopilotStageEvent,
  BrandDnaProfile,
  ChannelCalibrationSummary,
  ContentSprintPlan,
  PulseAnalysisReport,
  ReelComposition,
} from '../../types/studio';
import {
  buildBrandFromSimplePrompt,
  EASY_PLATFORMS,
  EASY_STARTER_IDEAS,
  getSimpleScoreVerdict,
  mapAutopilotStagesToSimpleSteps,
  type EasyGoal,
  type EasyPlatform,
} from '../../utils/easyModeLogic';
import {
  buildSprintCsv,
  buildSprintPlaybookMarkdown,
} from '../../utils/efficiencyEngine';
import { generateSrtFromScenes } from '../../utils/growthOsLogic';

interface EasyModeStudioProps {
  activeBrand: BrandDnaProfile;
  channelCalibration: ChannelCalibrationSummary;
  latestAutopilot: AutopilotRunResult | null;
  sprintPlan: ContentSprintPlan | null;
  latestReport: PulseAnalysisReport | null;
  rebuildingToGetripping: boolean;
  onAutopilotCompleted: (result: AutopilotRunResult) => void;
  onSprintPlanChange: (plan: ContentSprintPlan) => void;
  onReportCreated: (report: PulseAnalysisReport) => void;
  onAutoRebuildFromPulse: (report: PulseAnalysisReport) => Promise<void>;
  onOpenInVideoStudio: (composition: ReelComposition, title?: string) => void;
  onCacheHitRecorded: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function EasyModeStudio({
  activeBrand,
  channelCalibration,
  latestAutopilot,
  sprintPlan,
  latestReport,
  rebuildingToGetripping,
  onAutopilotCompleted,
  onSprintPlanChange,
  onReportCreated,
  onAutoRebuildFromPulse,
  onOpenInVideoStudio,
  onCacheHitRecorded,
}: EasyModeStudioProps) {
  const [goal, setGoal] = useState<EasyGoal>('one-video');
  const [ideaText, setIdeaText] = useState<string>(EASY_STARTER_IDEAS[0].prompt);
  const [platform, setPlatform] = useState<EasyPlatform>('Instagram Reels');

  // One-video autopilot state
  const [runningOne, setRunningOne] = useState<boolean>(false);
  const [stageLogs, setStageLogs] = useState<AutopilotStageEvent[]>([]);
  const [oneResult, setOneResult] = useState<AutopilotRunResult | null>(
    latestAutopilot
  );

  // Week pack state
  const [runningWeek, setRunningWeek] = useState<boolean>(false);
  const [openDayId, setOpenDayId] = useState<string | null>(
    sprintPlan?.days[0]?.id ?? null
  );

  // Check existing video state
  const [checkTitle, setCheckTitle] = useState<string>('');
  const [checkScript, setCheckScript] = useState<string>('');
  const [checkUrl, setCheckUrl] = useState<string>('');
  const [checkingVideo, setCheckingVideo] = useState<boolean>(false);
  const [checkReport, setCheckReport] = useState<PulseAnalysisReport | null>(
    latestReport
  );

  // Shared feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleGenerateOneVideo = async () => {
    if (!ideaText.trim()) {
      setErrorMsg('Önce ne hakkında video yapmak istediğini kısaca yaz veya hazır fikirlerden birine dokun.');
      return;
    }
    setErrorMsg(null);
    setRunningOne(true);
    setOneResult(null);
    setStageLogs([
      {
        stage: 'ab_hook',
        status: 'running',
        label: 'Başlıyor',
      },
    ]);

    const simpleBrand = buildBrandFromSimplePrompt(ideaText, platform, activeBrand);

    try {
      const response = await fetch('/api/studio/autopilot-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: simpleBrand,
          campaignFocus: ideaText.trim(),
          themeStyle: 'studio-dark',
          channelCalibration:
            channelCalibration.loggedCount > 0 ? channelCalibration : undefined,
        }),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => ({}));
        throw new Error(
          (err as { error?: string }).error || 'Video hazırlanırken bir sorun oldu.'
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult: AutopilotRunResult | null = null;
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          let eventName = 'message';
          let dataLine = '';
          for (const line of frame.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine) as Record<string, unknown>;
            if (eventName === 'progress') {
              const ev = parsed as unknown as AutopilotStageEvent;
              setStageLogs((prev) => {
                const idx = prev.findIndex((i) => i.stage === ev.stage);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = ev;
                  return next;
                }
                return [...prev, ev];
              });
            } else if (eventName === 'result' && parsed.result) {
              finalResult = parsed.result as AutopilotRunResult;
            } else if (eventName === 'error') {
              streamError = String(parsed.error || 'Bir hata oluştu.');
            }
          } catch {
            // Ignore partial chunk
          }
        }
      }

      if (streamError) throw new Error(streamError);
      if (!finalResult) throw new Error('Sonuç alınamadı, lütfen tekrar dene.');

      setOneResult(finalResult);
      onAutopilotCompleted(finalResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Video hazırlanırken hata oluştu.'
      );
    } finally {
      setRunningOne(false);
    }
  };

  const handleGenerateWeekPack = async () => {
    if (!ideaText.trim()) {
      setErrorMsg('Önce ne hakkında 7 video yapmak istediğini kısaca yaz veya hazır fikirlerden birine dokun.');
      return;
    }
    setErrorMsg(null);
    setRunningWeek(true);

    const simpleBrand = buildBrandFromSimplePrompt(ideaText, platform, activeBrand);

    try {
      const res = await fetch('/api/studio/sprint-factory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: simpleBrand,
          campaignGoal: ideaText.trim(),
          themeStyle: 'studio-dark',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '7 günlük paket hazırlanamadı.');
      }
      const plan = data.plan as ContentSprintPlan;
      if (data.cacheHit) onCacheHitRecorded();
      onSprintPlanChange(plan);
      if (plan.days[0]) setOpenDayId(plan.days[0].id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : '7 günlük paket sırasında hata oluştu.'
      );
    } finally {
      setRunningWeek(false);
    }
  };

  const handleCheckVideo = async (useDemo = false) => {
    setErrorMsg(null);
    setCheckingVideo(true);

    const titleToUse = useDemo
      ? 'Ürün Tanıtım Videom (Örnek)'
      : checkTitle.trim() || 'Videom';
    const scriptToUse = useDemo
      ? 'Merhaba arkadaşlar bugün size yeni ürünümüzden bahsetmek istiyorum. Ürünümüz çok güzel özelliklere sahip. Profildeki linkten inceleyebilirsiniz.'
      : checkScript.trim();

    if (!useDemo && !scriptToUse && !checkUrl.trim()) {
      setCheckingVideo(false);
      setErrorMsg('Lütfen videoda söylediklerini kısaca yaz, video bağlantısı yapıştır veya "Örnek Videoyla Dene" düğmesine bas.');
      return;
    }

    try {
      const trimmedUrl = useDemo ? '' : checkUrl.trim();
      const res = await fetch('/api/pulse/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: trimmedUrl ? 'url' : 'demo',
          title: titleToUse,
          platform,
          category: activeBrand.niche || 'Genel',
          depth: 'standard',
          durationSec: 35,
          url: trimmedUrl || undefined,
          notes:
            scriptToUse ||
            'Kısa video taslağı. Açılış ve izleyici tutma hızını kontrol et.',
          channelCalibration:
            channelCalibration.loggedCount > 0 ? channelCalibration : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          (data as { error?: string }).error || 'Video kontrol edilemedi.'
        );
      }
      const report = data as PulseAnalysisReport;
      setCheckReport(report);
      onReportCreated(report);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Kontrol sırasında hata oluştu.'
      );
    } finally {
      setCheckingVideo(false);
    }
  };

  const simpleSteps = mapAutopilotStagesToSimpleSteps(stageLogs, runningOne);
  const verdict = checkReport ? getSimpleScoreVerdict(checkReport.overallScore) : null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Warm, Crystal-Clear Hero Question */}
      <div className="text-center space-y-2.5">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917] text-balance">
          Bugün ne yapmak istiyorsun?
        </h1>
        <p className="text-sm sm:text-base text-[#57534E] max-w-xl mx-auto">
          Tek bir seçenek seç, fikrini bir cümleyle yaz — gerisini senin yerine biz hazırlayalım.
        </p>
      </div>

      {/* STEP 1: 3 Giant Unmistakable Goal Cards */}
      <div
        role="radiogroup"
        aria-label="Yapmak istediğin işlemi seç"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        {(
          [
            {
              id: 'one-video' as const,
              title: '1 Video Hazırla',
              desc: 'Sözleri, sahneleri ve paylaşım yazıları tek tuşla hazır.',
              icon: Wand2,
              testid: 'goal-one-video',
            },
            {
              id: 'week-pack' as const,
              title: '7 Günlük Paket',
              desc: 'Pazartesi’den Pazar’a 1 haftalık 7 video birden.',
              icon: Calendar,
              testid: 'goal-week',
            },
            {
              id: 'check-video' as const,
              title: 'Videonu Kontrol Et',
              desc: 'Paylaşmadan önce puanını gör ve hatalarını düzelt.',
              icon: SearchCheck,
              testid: 'goal-check',
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const selected = goal === card.id;
          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={card.testid}
              onClick={() => {
                setGoal(card.id);
                setErrorMsg(null);
              }}
              className={`text-left p-5 rounded-sm border transition-colors cursor-pointer space-y-2.5 ${
                selected
                  ? 'bg-[#FFFFFF] border-[#0F5132] ring-1 ring-[#0F5132]'
                  : 'bg-[#FFFFFF] border-[#E5DFD3] hover:border-[#C6BEB0]'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon
                  className={`w-5 h-5 ${
                    selected ? 'text-[#0F5132]' : 'text-[#57534E]'
                  }`}
                  aria-hidden="true"
                />
                {selected && (
                  <span className="text-xs font-medium text-[#0F5132]">
                    Seçili
                  </span>
                )}
              </div>
              <div className="font-editorial text-lg font-medium text-[#1C1917]">
                {card.title}
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {card.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* STEP 2: Ultra-Simple Single Input Box (for 1 Video & 7-Day Pack) */}
      {(goal === 'one-video' || goal === 'week-pack') && (
        <section
          aria-label="Video fikrini yaz"
          className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-2.5">
            <label
              htmlFor="easy-idea-input"
              className="block font-editorial text-xl font-medium text-[#1C1917]"
            >
              {goal === 'one-video'
                ? '1. Ne hakkında video yapacaksın?'
                : '1. Bu hafta ne hakkında 7 video hazırlayalım?'}
            </label>
            <textarea
              id="easy-idea-input"
              data-testid="easy-idea-input"
              rows={3}
              value={ideaText}
              onChange={(e) => setIdeaText(e.target.value)}
              placeholder="Örnek: El yapımı kahve dükkanımı tanıtmak ve yeni müşteriler çekmek istiyorum..."
              className="w-full px-4 py-3.5 text-base text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm focus:outline-none focus:border-[#0F5132]"
            />

            {/* 4 Instant Tap-to-Fill Starter Ideas */}
            <div className="space-y-1.5 pt-1">
              <div className="text-xs text-[#78716C]">
                Ne yazacağını bilmiyorsan birine dokun:
              </div>
              <div className="flex flex-wrap gap-2">
                {EASY_STARTER_IDEAS.map((idea) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => setIdeaText(idea.prompt)}
                    className="px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm hover:border-[#0F5132] hover:bg-[#EDF5F0]/50 transition-colors cursor-pointer"
                  >
                    {idea.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Simple Platform Picker */}
          <div className="space-y-2 pt-4 border-t border-[#ECE7DC]">
            <div className="text-sm font-medium text-[#1C1917]">
              2. Nerede paylaşacaksın?
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {EASY_PLATFORMS.map((p) => {
                const active = platform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    className={`py-3 px-3 text-sm font-medium rounded-sm border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C1917] text-[#FFFFFF] border-[#1C1917]'
                        : 'bg-[#FAF8F4] text-[#44403C] border-[#E5DFD3] hover:border-[#C6BEB0]'
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-4 text-sm text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ONE GIANT IMPOSSIBLE-TO-MISS PRIMARY BUTTON */}
          <button
            type="button"
            disabled={runningOne || runningWeek}
            data-testid="easy-generate-btn"
            onClick={
              goal === 'one-video'
                ? handleGenerateOneVideo
                : handleGenerateWeekPack
            }
            className="w-full py-4 px-6 text-base font-semibold text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            {runningOne || runningWeek ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                <span>
                  {goal === 'one-video'
                    ? 'Videon hazırlanıyor, birkaç saniye bekle...'
                    : '7 günlük tüm videoların hazırlanıyor...'}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <span>
                  {goal === 'one-video'
                    ? 'Videomu Hemen Hazırla'
                    : '7 Günlük Videolarımı Hazırla'}
                </span>
              </>
            )}
          </button>
        </section>
      )}

      {/* LIVE FRIENDLY 3-STEP PROGRESS (For 1 Video) */}
      {goal === 'one-video' && runningOne && (
        <div
          data-testid="easy-progress"
          className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-3"
        >
          <div className="font-editorial text-lg font-medium text-[#1C1917]">
            Senin için çalışıyoruz...
          </div>
          <ol className="space-y-2.5">
            {simpleSteps.map((step) => (
              <li
                key={step.stepNumber}
                className="flex items-center gap-3 text-sm text-[#44403C]"
              >
                {step.done ? (
                  <CheckCircle2
                    className="w-5 h-5 text-[#0F5132] shrink-0"
                    aria-hidden="true"
                  />
                ) : step.active ? (
                  <Loader2
                    className="w-5 h-5 text-[#1E3A8A] animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="w-5 h-5 inline-flex items-center justify-center font-mono text-xs text-[#78716C] border border-[#D6CEBE] rounded-sm shrink-0">
                    {step.stepNumber}
                  </span>
                )}
                <span className={step.done ? 'text-[#0F5132] font-medium' : ''}>
                  {step.title}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* STEP 3A: READY RESULT FOR 1 VIDEO */}
      {goal === 'one-video' && oneResult && !runningOne && (
        <section
          aria-label="Hazırlanan video sonucu"
          data-testid="easy-result-card"
          className="bg-[#FFFFFF] border border-[#0F5132]/40 rounded-sm p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#ECE7DC]">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0F5132]">
                Videon Hazır · {oneResult.composition.scenes.length} sahne
              </div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                {oneResult.composition.title}
              </h2>
              <p className="text-sm text-[#57534E]">
                İlk cümlen: <strong>“{oneResult.winningHook}”</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOneResult(null)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm hover:text-[#1C1917] self-start cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Yeni Yap</span>
            </button>
          </div>

          {/* Plain-Language 5-Scene Reading List */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Videoda sırayla ne söyleyeceksin?
            </h3>
            <div className="divide-y divide-[#ECE7DC] border border-[#ECE7DC] rounded-sm">
              {oneResult.composition.scenes.map((scene) => (
                <div
                  key={scene.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-start gap-3"
                >
                  <div className="font-mono text-xs text-[#78716C] tabular-figures sm:w-28 whitespace-nowrap shrink-0 pt-0.5">
                    Sahne {scene.order} · {scene.durationSec} sn
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="text-sm font-semibold text-[#1C1917]">
                      {scene.headline}
                    </div>
                    <p className="text-sm text-[#44403C] leading-relaxed">
                      “{scene.voiceover}”
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ready-to-Copy Social Media Caption */}
          {oneResult.omniPack.assets[0] && (
            <div className="p-4 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C1917]">
                  Paylaşım Açıklaman ({oneResult.omniPack.assets[0].platform})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const a = oneResult.omniPack.assets[0];
                    handleCopyText(
                      'easy-caption',
                      `${a.headlineOrHook}\n\n${a.bodyCopy}\n\n${a.callToAction}\n\n${a.hashtags.join(' ')}`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
                >
                  {copiedId === 'easy-caption' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" aria-hidden="true" />
                      <span className="text-[#0F5132]">Kopyalandı</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Yazıyı Kopyala</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-[#44403C] leading-relaxed">
                {oneResult.omniPack.assets[0].bodyCopy}
              </p>
            </div>
          )}

          {/* Big Friendly Final Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              data-testid="easy-open-studio-btn"
              onClick={() =>
                onOpenInVideoStudio(
                  oneResult.composition,
                  oneResult.composition.title
                )
              }
              className="py-3.5 px-5 text-sm font-semibold text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Videoyu İzle, Seslendir & İndir</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadFile(
                  'alt-yazi.srt',
                  oneResult.srtContent,
                  'text/plain;charset=utf-8'
                )
              }
              className="py-3.5 px-5 text-sm font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Alt Yazı Dosyasını İndir (.srt)</span>
            </button>
          </div>
        </section>
      )}

      {/* STEP 3B: READY RESULT FOR 7-DAY PACK */}
      {goal === 'week-pack' && sprintPlan && !runningWeek && (
        <section
          aria-label="7 günlük hazır videolar"
          data-testid="easy-week-results"
          className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#ECE7DC]">
            <div>
              <div className="text-xs font-medium text-[#0F5132]">
                1 Haftalık Planın Hazır
              </div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                7 Günlük Video Listesi
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    'haftalik-plan.csv',
                    buildSprintCsv(sprintPlan),
                    'text/csv;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0F5132] bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm hover:bg-[#DFEFE5] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tüm Haftayı İndir (Excel)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    'haftalik-metinler.md',
                    buildSprintPlaybookMarkdown(sprintPlan),
                    'text/markdown;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Metin Kitabını İndir</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#ECE7DC] border border-[#ECE7DC] rounded-sm">
            {sprintPlan.days.map((day) => {
              const isOpen = openDayId === day.id;
              return (
                <div key={day.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs text-[#78716C]">
                        <strong className="text-[#1E3A8A]">{day.dayLabel}</strong>
                        {' · '}Saat {day.publishSlot}
                      </div>
                      <div className="font-editorial text-lg font-medium text-[#1C1917]">
                        {day.composition.title}
                      </div>
                      <div className="text-xs text-[#57534E]">
                        İlk cümle: “{day.hookLine}”
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenDayId(isOpen ? null : day.id)}
                        className="px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
                      >
                        {isOpen ? 'Gizle' : 'Sözleri Gör'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenInVideoStudio(
                            day.composition,
                            `${day.dayLabel}: ${day.composition.title}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] cursor-pointer"
                      >
                        <span>İzle & İndir</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="pt-3 border-t border-[#ECE7DC] space-y-3">
                      <ol className="space-y-2">
                        {day.composition.scenes.map((s) => (
                          <li key={s.id} className="text-sm text-[#44403C]">
                            <strong className="text-[#1C1917]">
                              Sahne {s.order} ({s.durationSec} sn):
                            </strong>{' '}
                            “{s.voiceover}”
                          </li>
                        ))}
                      </ol>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(`day-cap-${day.id}`, day.captions.instagram)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
                        >
                          {copiedId === `day-cap-${day.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#0F5132]" aria-hidden="true" />
                              <span className="text-[#0F5132]">Açıklama Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Paylaşım Yazısını Kopyala</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            downloadFile(
                              `gun-${day.dayNumber}.srt`,
                              generateSrtFromScenes(day.composition.scenes),
                              'text/plain;charset=utf-8'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm hover:text-[#1C1917] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Alt Yazı İndir</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2 & 3C: ULTRA-SIMPLE VIDEO CHECKER */}
      {goal === 'check-video' && (
        <div className="space-y-6">
          <section
            aria-label="Hazır videonu kontrol et"
            className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                Paylaşmadan önce videonu kontrol edelim
              </h2>
              <p className="text-sm text-[#57534E]">
                Videoda söylediklerini kısaca yaz veya YouTube/TikTok linkini yapıştır. İstersen önce tek tuşla örnek videoyla dene.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="easy-check-title"
                  className="block text-sm font-medium text-[#1C1917] mb-1.5"
                >
                  Videonun konusu nedir? (İsteğe bağlı)
                </label>
                <input
                  id="easy-check-title"
                  type="text"
                  value={checkTitle}
                  onChange={(e) => setCheckTitle(e.target.value)}
                  placeholder="Örnek: Yeni kahve makinemin tanıtımı"
                  className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="easy-check-script"
                  className="block text-sm font-medium text-[#1C1917] mb-1.5"
                >
                  Videoda neler söylüyorsun?
                </label>
                <textarea
                  id="easy-check-script"
                  rows={3}
                  value={checkScript}
                  onChange={(e) => setCheckScript(e.target.value)}
                  placeholder="Videonun konuşma metnini veya özetini buraya yapıştır..."
                  className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="easy-check-url"
                  className="block text-sm font-medium text-[#1C1917] mb-1.5"
                >
                  Veya video bağlantısı yapıştır (İsteğe bağlı)
                </label>
                <input
                  id="easy-check-url"
                  type="url"
                  value={checkUrl}
                  onChange={(e) => setCheckUrl(e.target.value)}
                  placeholder="https://www.youtube.com/shorts/..."
                  className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 p-4 text-sm text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={checkingVideo}
                data-testid="easy-check-submit-btn"
                onClick={() => handleCheckVideo(false)}
                className="py-3.5 px-5 text-sm font-semibold text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {checkingVideo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Kontrol ediliyor...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Videomu Kontrol Et</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={checkingVideo}
                data-testid="easy-check-demo-btn"
                onClick={() => handleCheckVideo(true)}
                className="py-3.5 px-5 text-sm font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>Örnek Videoyla Hemen Dene</span>
              </button>
            </div>
          </section>

          {/* Plain-Language Check Result */}
          {checkReport && verdict && (
            <section
              aria-label="Video kontrol sonucu"
              data-testid="easy-check-result"
              className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#ECE7DC]">
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[#78716C]">
                    Kontrol Sonucu · {checkReport.title}
                  </div>
                  <h3 className="font-editorial text-2xl font-medium text-[#1C1917]">
                    {verdict.headline}
                  </h3>
                  <p className="text-sm text-[#57534E]">{verdict.summary}</p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-xs text-[#78716C]">Video Puanı</div>
                  <div className="font-mono text-4xl font-semibold text-[#0F5132] tabular-figures">
                    {checkReport.overallScore}
                    <span className="text-lg text-[#78716C]">/100</span>
                  </div>
                </div>
              </div>

              {checkReport.dropOffIssues.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Neleri düzeltirsen daha çok izlenir?
                  </div>
                  <ul className="space-y-2">
                    {checkReport.dropOffIssues.map((issue, idx) => (
                      <li
                        key={`${issue.timestamp}-${idx}`}
                        className="p-4 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm space-y-1"
                      >
                        <div className="text-xs font-mono text-[#9A3412]">
                          {issue.timestamp} · {issue.issueTitle}
                        </div>
                        <p className="text-sm text-[#1C1917]">{issue.concreteFix}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                disabled={rebuildingToGetripping}
                data-testid="easy-autofix-btn"
                onClick={async () => {
                  setErrorMsg(null);
                  try {
                    await onAutoRebuildFromPulse(checkReport);
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error
                        ? err.message
                        : 'Video otomatik düzeltilemedi.'
                    );
                  }
                }}
                className="w-full py-4 px-5 text-base font-semibold text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {rebuildingToGetripping ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>Hatalar düzeltilip yeni video hazırlanıyor...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-5 h-5" aria-hidden="true" />
                    <span>Hataları Otomatik Düzelt ve Yeni Video Yap</span>
                  </>
                )}
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
