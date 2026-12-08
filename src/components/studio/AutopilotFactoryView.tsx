import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Subtitles,
  Zap,
} from 'lucide-react';
import type {
  AutopilotRunResult,
  AutopilotStageEvent,
  BrandDnaProfile,
  ChannelCalibrationSummary,
  ContentSprintPlan,
  ReelComposition,
  SprintDayItem,
  SprintDayStatus,
} from '../../types/studio';
import {
  buildSprintCsv,
  buildSprintMasterSrt,
  buildSprintPlaybookMarkdown,
  cycleSprintDayStatus,
} from '../../utils/efficiencyEngine';
import { generateSrtFromScenes } from '../../utils/growthOsLogic';

interface AutopilotFactoryViewProps {
  mode: 'autopilot' | 'factory';
  activeBrand: BrandDnaProfile;
  channelCalibration: ChannelCalibrationSummary;
  latestAutopilot: AutopilotRunResult | null;
  sprintPlan: ContentSprintPlan | null;
  onAutopilotCompleted: (result: AutopilotRunResult) => void;
  onSprintPlanChange: (plan: ContentSprintPlan) => void;
  onLoadCompositionInStudio: (composition: ReelComposition, noticeTitle?: string) => void;
  onCacheHitRecorded: () => void;
}

const STATUS_LABELS: Record<SprintDayStatus, { label: string; color: string; bg: string }> = {
  taslak: { label: 'Taslak', color: '#57534E', bg: '#F5F2EB' },
  onaylandi: { label: 'Onaylandı', color: '#1E3A8A', bg: '#EEF2FF' },
  hazir: { label: 'Yayına Hazır', color: '#0F5132', bg: '#EDF5F0' },
};

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AutopilotFactoryView({
  mode,
  activeBrand,
  channelCalibration,
  latestAutopilot,
  sprintPlan,
  onAutopilotCompleted,
  onSprintPlanChange,
  onLoadCompositionInStudio,
  onCacheHitRecorded,
}: AutopilotFactoryViewProps) {
  // Autopilot state
  const [campaignFocus, setCampaignFocus] = useState<string>(
    'İlk 3 saniyede kanıt gösteren organik kullanıcı kazanım videosu'
  );
  const [themeStyle, setThemeStyle] =
    useState<ReelComposition['themeStyle']>('studio-dark');
  const [autopilotRunning, setAutopilotRunning] = useState<boolean>(false);
  const [autopilotError, setAutopilotError] = useState<string | null>(null);
  const [stageLogs, setStageLogs] = useState<AutopilotStageEvent[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 7-Day Sprint Factory state
  const [sprintGoal, setSprintGoal] = useState<string>(
    'Haftalık organik keşfet erişimini ve ücretsiz deneme kayıtlarını 3 katına çıkarma'
  );
  const [sprintLoading, setSprintLoading] = useState<boolean>(false);
  const [sprintError, setSprintError] = useState<string | null>(null);
  const [expandedDayId, setExpandedDayId] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRunAutopilot = async () => {
    setAutopilotError(null);
    setAutopilotRunning(true);
    setStageLogs([
      {
        stage: 'ab_hook',
        status: 'running',
        label: '1/3 · A/B Kanca Arenası başlatılıyor',
        detail: `${activeBrand.productName} Marka DNA profili yükleniyor...`,
      },
    ]);

    try {
      const response = await fetch('/api/studio/autopilot-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: activeBrand,
          campaignFocus: campaignFocus.trim(),
          themeStyle,
          channelCalibration:
            channelCalibration.loggedCount > 0 ? channelCalibration : undefined,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
          (errData as { error?: string }).error || 'Otopilot akışı başlatılamadı.'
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
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!dataLine) continue;

          try {
            const parsed = JSON.parse(dataLine) as Record<string, unknown>;
            if (eventName === 'progress') {
              const ev = parsed as unknown as AutopilotStageEvent;
              setStageLogs((prev) => {
                const idx = prev.findIndex((item) => item.stage === ev.stage);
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
              streamError = String(parsed.error || 'Otopilot hatası oluştu.');
            }
          } catch {
            // Ignore malformed SSE fragment
          }
        }
      }

      if (streamError) {
        throw new Error(streamError);
      }
      if (!finalResult) {
        throw new Error('Otopilot akışı sonuç döndürmeden kapandı.');
      }

      onAutopilotCompleted(finalResult);
    } catch (err) {
      setAutopilotError(
        err instanceof Error ? err.message : 'Tek Tıkla Otopilot çalıştırılamadı.'
      );
    } finally {
      setAutopilotRunning(false);
    }
  };

  const handleRunSprintFactory = async (bypassCache = false) => {
    setSprintError(null);
    setSprintLoading(true);
    try {
      const res = await fetch('/api/studio/sprint-factory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: activeBrand,
          campaignGoal: sprintGoal.trim(),
          themeStyle,
          bypassCache,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '7 Günlük İçerik Fabrikası üretilemedi.');
      }
      const plan = data.plan as ContentSprintPlan;
      if (data.cacheHit) {
        onCacheHitRecorded();
      }
      onSprintPlanChange(plan);
      if (plan.days[0]) {
        setExpandedDayId(plan.days[0].id);
      }
    } catch (err) {
      setSprintError(
        err instanceof Error ? err.message : '7 Günlük fabrika sırasında hata oluştu.'
      );
    } finally {
      setSprintLoading(false);
    }
  };

  const handleToggleDayStatus = (day: SprintDayItem) => {
    if (!sprintPlan) return;
    const nextStatus = cycleSprintDayStatus(day.status);
    onSprintPlanChange({
      ...sprintPlan,
      days: sprintPlan.days.map((d) =>
        d.id === day.id ? { ...d, status: nextStatus } : d
      ),
    });
  };

  if (mode === 'autopilot') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Launch Form */}
        <div className="xl:col-span-4 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#0F5132] mb-1">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PARALEL SSE BORU HATTI</span>
            </div>
            <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
              Tek Tıkla Tam Otopilot
            </h2>
            <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
              6 manuel adımı tek düğmeye indirir: A/B kanca yarışı → 5 sahnelik 9:16 senaryo → paralel Virality Brain yaması, .srt alt yazı ve 5 platform yayın paketi.
            </p>
          </div>

          <div className="p-3 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm space-y-1 text-xs">
            <div className="text-[11px] font-mono text-[#78716C]">AKTİF MARKA DNA</div>
            <div className="font-medium text-[#1C1917]">
              {activeBrand.productName} · {activeBrand.primaryPlatform}
            </div>
            <div className="text-[#57534E] line-clamp-2">{activeBrand.coreOffer}</div>
          </div>

          <div>
            <label
              htmlFor="autopilot-focus"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Kampanya Odağı / Video Konusu
            </label>
            <textarea
              id="autopilot-focus"
              rows={3}
              value={campaignFocus}
              onChange={(e) => setCampaignFocus(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
            />
          </div>

          <div>
            <label
              htmlFor="autopilot-theme"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              9:16 Görsel Tema
            </label>
            <select
              id="autopilot-theme"
              value={themeStyle}
              onChange={(e) =>
                setThemeStyle(e.target.value as ReelComposition['themeStyle'])
              }
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
            >
              <option value="studio-dark">Studio Koyu (Yüksek Kontrast)</option>
              <option value="editorial-light">Editoryal Açık (Müze Tonu)</option>
              <option value="lapis-contrast">Lapis Kontrast (Kurumsal)</option>
            </select>
          </div>

          {autopilotError && (
            <div className="flex items-start gap-2 p-3 text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{autopilotError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={autopilotRunning}
            data-testid="run-autopilot-btn"
            onClick={handleRunAutopilot}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {autopilotRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Otopilot Boru Hattı Çalışıyor...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>Tek Tıkla Tam Otopilotu Başlat</span>
              </>
            )}
          </button>
        </div>

        {/* Right Live SSE Progress + Result Deck */}
        <div className="xl:col-span-8 space-y-5">
          {stageLogs.length > 0 && (
            <div
              data-testid="autopilot-progress"
              className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="font-mono text-xs font-semibold text-[#1C1917]">
                  CANLI OTOPİLOT AKIŞI (SSE)
                </div>
                {latestAutopilot && !autopilotRunning && (
                  <span className="font-mono text-xs text-[#0F5132] tabular-figures">
                    Toplam {(latestAutopilot.totalDurationMs / 1000).toFixed(1)} sn
                  </span>
                )}
              </div>

              <ol className="space-y-2">
                {stageLogs.map((ev) => (
                  <li
                    key={ev.stage}
                    className="flex items-start justify-between gap-3 p-2.5 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {ev.status === 'running' ? (
                        <Loader2
                          className="w-4 h-4 text-[#1E3A8A] animate-spin mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="w-4 h-4 text-[#0F5132] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#1C1917]">
                          {ev.label}
                        </div>
                        {ev.detail && (
                          <div className="text-[11px] text-[#57534E] mt-0.5 line-clamp-2">
                            {ev.detail}
                          </div>
                        )}
                      </div>
                    </div>
                    {typeof ev.elapsedMs === 'number' && (
                      <span className="font-mono text-[11px] text-[#78716C] tabular-figures shrink-0">
                        {(ev.elapsedMs / 1000).toFixed(1)}s
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {!latestAutopilot && !autopilotRunning ? (
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-10 text-center space-y-3">
              <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                Uçtan Uca Otonom Video + 5 Platform Paketi
              </h3>
              <p className="text-sm text-[#57534E] max-w-lg mx-auto leading-relaxed">
                Soldaki <strong>Tek Tıkla Tam Otopilotu Başlat</strong> düğmesine bastığınızda sistem önce 3 kancayı yarıştırır, kazanan açılıştan 5 sahnelik 9:16 videoyu kurar, ardından Virality Brain yamasını, .srt alt yazısını ve 5 platform metnini paralel olarak tamamlar.
              </p>
            </div>
          ) : latestAutopilot ? (
            <div data-testid="autopilot-results" className="space-y-5">
              {/* Winner & Instant Actions */}
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#ECE7DC]">
                  <div>
                    <div className="font-mono text-xs text-[#0F5132]">
                      OTOPİLOT TAMAMLANDI · VİRALİTY {latestAutopilot.viralityAudit.viralityScore}/100 ·{' '}
                      {latestAutopilot.appliedPatchesCount} OTOMATİK YAMA UYGULANDI
                    </div>
                    <h3 className="font-editorial text-2xl font-medium text-[#1C1917] mt-1">
                      {latestAutopilot.composition.title}
                    </h3>
                    <p className="text-xs text-[#57534E] mt-1">
                      Kazanan Kanca (Varyant {latestAutopilot.abArena.winnerId}): “
                      {latestAutopilot.winningHook}”
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${latestAutopilot.composition.productName
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/gi, '-')}-otopilot.srt`,
                          latestAutopilot.srtContent,
                          'text/plain;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
                    >
                      <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>.SRT İndir</span>
                    </button>

                    <button
                      type="button"
                      data-testid="autopilot-open-studio-btn"
                      onClick={() =>
                        onLoadCompositionInStudio(
                          latestAutopilot.composition,
                          `Otopilot: ${latestAutopilot.composition.title}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] cursor-pointer"
                    >
                      <span>9:16 Stüdyoda Aç</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Compact 5-Scene Storyboard */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  {latestAutopilot.composition.scenes.map((scene) => (
                    <div
                      key={scene.id}
                      className="p-3 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm space-y-1"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#78716C] tabular-figures">
                        <span>0{scene.order} · {scene.role.toUpperCase()}</span>
                        <span>{scene.durationSec}s</span>
                      </div>
                      <div className="text-xs font-semibold text-[#1C1917] leading-snug">
                        {scene.headline}
                      </div>
                      <p className="text-[11px] text-[#57534E] line-clamp-3 leading-relaxed">
                        {scene.voiceover}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5-Platform Ready Distribution Grid */}
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-[#ECE7DC] pb-3">
                  <div>
                    <div className="font-mono text-xs text-[#1E3A8A]">
                      PARALEL 5 PLATFORM DAĞITIM PAKETİ
                    </div>
                    <h4 className="font-editorial text-lg font-medium text-[#1C1917]">
                      Kopyala-Yapıştır Yayına Hazır Metinler
                    </h4>
                  </div>
                  <span className="font-mono text-xs text-[#78716C] tabular-figures">
                    {latestAutopilot.omniPack.assets.length} platform
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {latestAutopilot.omniPack.assets.map((asset) => {
                    const copyText = `${asset.headlineOrHook}\n\n${asset.bodyCopy}\n\n${asset.callToAction}\n\n${asset.hashtags.join(' ')}`;
                    const key = `auto-${asset.platform}`;
                    return (
                      <div
                        key={asset.platform}
                        className="p-4 border border-[#ECE7DC] bg-[#FAF8F4]/60 rounded-sm flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#1E3A8A]">
                              {asset.platform}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(key, copyText)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              {copiedKey === key ? (
                                <>
                                  <Check className="w-3 h-3 text-[#0F5132]" aria-hidden="true" />
                                  <span className="text-[#0F5132]">Kopyalandı</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                  <span>Kopyala</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="text-xs font-semibold text-[#1C1917]">
                            {asset.headlineOrHook}
                          </div>
                          <p className="text-xs text-[#44403C] leading-relaxed">
                            {asset.bodyCopy}
                          </p>
                          <div className="text-[11px] font-medium text-[#0F5132]">
                            CTA: {asset.callToAction}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-[#ECE7DC] text-[11px] text-[#78716C]">
                          <strong className="text-[#44403C]">Kapak:</strong> {asset.thumbnailText}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // MODE B: 7-DAY AUTONOMOUS CONTENT SPRINT FACTORY
  return (
    <div className="space-y-5">
      {/* Top Batch Generator Control Panel */}
      <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#1E3A8A]">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>TOPLU HAFTALIK ÜRETİM MOTORU · 7 VİDEO + 35 PLATFORM METNİ</span>
            </div>
            <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
              7 Günlük Otonom İçerik Fabrikası
            </h2>
            <p className="text-xs text-[#57534E] leading-relaxed max-w-2xl">
              Tek tek video üretmek yerine, aktif Marka DNA’sından tek istekte 7 stratejik sütuna yayılmış 7 tam 5 sahnelik video + 35 platform metni + toplu .csv yayın takvimi üretin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sprintPlan && (
              <button
                type="button"
                disabled={sprintLoading}
                onClick={() => handleRunSprintFactory(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Taze Üret</span>
              </button>
            )}
            <button
              type="button"
              disabled={sprintLoading}
              data-testid="run-sprint-factory-btn"
              onClick={() => handleRunSprintFactory(false)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {sprintLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>7 Günlük Kampanya İnşa Ediliyor...</span>
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  <span>7 Günlük Kampanyayı Üret</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-[#ECE7DC]">
          <div className="lg:col-span-9">
            <label
              htmlFor="sprint-goal-input"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Haftalık Kampanya Hedefi ({activeBrand.name})
            </label>
            <input
              id="sprint-goal-input"
              type="text"
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
            />
          </div>
          <div className="lg:col-span-3">
            <label
              htmlFor="sprint-theme-select"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Varsayılan Render Teması
            </label>
            <select
              id="sprint-theme-select"
              value={themeStyle}
              onChange={(e) =>
                setThemeStyle(e.target.value as ReelComposition['themeStyle'])
              }
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
            >
              <option value="studio-dark">Studio Koyu</option>
              <option value="editorial-light">Editoryal Açık</option>
              <option value="lapis-contrast">Lapis Kontrast</option>
            </select>
          </div>
        </div>

        {sprintError && (
          <div className="flex items-start gap-2 p-3 text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{sprintError}</span>
          </div>
        )}
      </div>

      {/* Bulk Export Bar & 7-Day Production Board */}
      {!sprintPlan ? (
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-10 text-center space-y-3">
          <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
            Haftalık Yayın Takvimi ve 7 Video Burada Oluşturulur
          </h3>
          <p className="text-sm text-[#57534E] max-w-lg mx-auto leading-relaxed">
            Yukarıdaki <strong>7 Günlük Kampanyayı Üret</strong> düğmesine bastığınızda Pazartesi’den Pazar’a 7 farklı içerik sütunu, her biri 5 sahnelik senaryosu, zaman kodlu alt yazısı ve 5 platform metniyle tek seferde hazırlanır.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            data-testid="sprint-export-bar"
            className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <strong className="text-[#1C1917]">{sprintPlan.brandName}</strong>
              <span className="text-[#78716C]">·</span>
              <span className="font-mono text-[#0F5132] tabular-figures">
                {sprintPlan.days.length} video · {sprintPlan.days.length * 5} platform metni
              </span>
              <span className="text-[#78716C]">·</span>
              <span className="font-mono text-[#57534E] tabular-figures">
                {sprintPlan.cacheHit
                  ? `Önbellekten ${(sprintPlan.totalDurationMs / 1000).toFixed(2)}s`
                  : `${(sprintPlan.totalDurationMs / 1000).toFixed(1)}s üretim`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="export-sprint-csv-btn"
                onClick={() =>
                  downloadTextFile(
                    `7-gunluk-yayin-takvimi-${sprintPlan.createdAt.slice(0, 10)}.csv`,
                    buildSprintCsv(sprintPlan),
                    'text/csv;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F5132] bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm hover:bg-[#DFEFE5] cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Yayın Takvimi (.csv)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `7-gunluk-uretim-kitabi-${sprintPlan.createdAt.slice(0, 10)}.md`,
                    buildSprintPlaybookMarkdown(sprintPlan),
                    'text/markdown;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Üretim Kitabı (.md)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `7-gunluk-alt-yazi-paketi-${sprintPlan.createdAt.slice(0, 10)}.srt`,
                    buildSprintMasterSrt(sprintPlan),
                    'text/plain;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Toplu .SRT</span>
              </button>
            </div>
          </div>

          <div
            data-testid="sprint-factory-results"
            className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm divide-y divide-[#ECE7DC]"
          >
            {sprintPlan.days.map((day) => {
              const statusStyle = STATUS_LABELS[day.status];
              const isOpen = expandedDayId === day.id;
              return (
                <article key={day.id} className="p-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-mono font-semibold text-[#1E3A8A]">
                          {day.dayLabel}
                        </span>
                        <span className="font-mono text-[#78716C] tabular-figures">
                          {day.publishSlot}
                        </span>
                        <span className="text-[#78716C]">·</span>
                        <span className="font-medium text-[#44403C]">
                          {day.contentPillar}
                        </span>
                        <span className="text-[#78716C]">·</span>
                        <span className="font-mono font-semibold text-[#0F5132] tabular-figures">
                          {day.predictedScore}/100
                        </span>
                      </div>
                      <h3 className="font-editorial text-lg font-medium text-[#1C1917]">
                        {day.composition.title}
                      </h3>
                      <p className="text-xs text-[#57534E]">
                        <strong>Kanca:</strong> “{day.hookLine}”
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDayStatus(day)}
                        title="Durumu ilerletmek için tıklayın"
                        style={{ color: statusStyle.color, backgroundColor: statusStyle.bg }}
                        className="px-2.5 py-1.5 text-[11px] font-medium border border-[#E5DFD3] rounded-sm cursor-pointer"
                      >
                        {statusStyle.label}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `gun-${day.dayNumber}.srt`,
                            generateSrtFromScenes(day.composition.scenes),
                            'text/plain;charset=utf-8'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm hover:border-[#C6BEB0] cursor-pointer"
                      >
                        <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>.SRT</span>
                      </button>

                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedDayId(isOpen ? null : day.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm hover:bg-[#FAF8F4] cursor-pointer"
                      >
                        <span>{isOpen ? 'Kapat' : 'Sahneler & Metin'}</span>
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onLoadCompositionInStudio(
                            day.composition,
                            `${day.dayLabel}: ${day.composition.title}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] cursor-pointer"
                      >
                        <span>Stüdyoya Yükle</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="pt-3 border-t border-[#ECE7DC] space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                        {day.composition.scenes.map((s) => (
                          <div
                            key={s.id}
                            className="p-2.5 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm space-y-1"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] text-[#78716C] tabular-figures">
                              <span>0{s.order} · {s.role}</span>
                              <span>{s.durationSec}s</span>
                            </div>
                            <div className="text-xs font-semibold text-[#1C1917]">
                              {s.headline}
                            </div>
                            <p className="text-[11px] text-[#57534E] leading-relaxed">
                              {s.voiceover}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                        {(
                          [
                            ['Instagram', day.captions.instagram],
                            ['TikTok', day.captions.tiktok],
                            ['YouTube Shorts', day.captions.youtube],
                            ['X / Twitter', day.captions.x],
                            ['LinkedIn', day.captions.linkedin],
                          ] as const
                        ).map(([platformLabel, text]) => {
                          const key = `${day.id}-${platformLabel}`;
                          return (
                            <div
                              key={platformLabel}
                              className="p-3 bg-[#FFFFFF] border border-[#ECE7DC] rounded-sm space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[10px] font-semibold text-[#1E3A8A]">
                                  {platformLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(key, text)}
                                  aria-label={`${platformLabel} metnini kopyala`}
                                  className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                                >
                                  {copiedKey === key ? (
                                    <Check className="w-3 h-3 text-[#0F5132]" aria-hidden="true" />
                                  ) : (
                                    <Copy className="w-3 h-3" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                              <p className="text-[11px] text-[#44403C] leading-relaxed">
                                {text}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
