import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Globe,
  Loader2,
  Scale,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type {
  AbArenaResult,
  AutopilotRunResult,
  BrandDnaProfile,
  ContentSprintPlan,
  MinedHookPattern,
  PulseAnalysisReport,
  ReelComposition,
  TrialReelExperiment,
  TrendRadarResult,
} from '../../types/studio';
import { computeChannelCalibration } from '../../utils/audioTools';
import { computeEfficiencyMetrics } from '../../utils/efficiencyEngine';
import {
  buildAbComparisonSummary,
  computeGrowthOsOverview,
} from '../../utils/growthOsLogic';
import { AutopilotFactoryView } from './AutopilotFactoryView';
import { BrandDnaBar } from './BrandDnaBar';

export type CommandTab = 'autopilot' | 'factory' | 'radar' | 'arena';

interface GrowthCommandCenterProps {
  reports: PulseAnalysisReport[];
  trialReels: TrialReelExperiment[];
  minedHooks: MinedHookPattern[];
  brandProfiles: BrandDnaProfile[];
  activeBrand: BrandDnaProfile;
  onSelectBrand: (brandId: string) => void;
  onUpdateBrand: (updated: BrandDnaProfile) => void;
  onCreateBrand: () => void;
  autopilotRuns: AutopilotRunResult[];
  sprintPlan: ContentSprintPlan | null;
  cacheHitsCount: number;
  onAutopilotCompleted: (result: AutopilotRunResult) => void;
  onSprintPlanChange: (plan: ContentSprintPlan) => void;
  onLoadCompositionInStudio: (composition: ReelComposition, noticeTitle?: string) => void;
  onCacheHitRecorded: () => void;
  requestedTab?: { tab: CommandTab; nonce: number } | null;
  onSendHookToGetripping: (params: {
    hook: string;
    productHint?: string;
    audienceHint?: string;
  }) => void;
  onNavigateWorkspace: (target: 'pulseboost' | 'getripping') => void;
}

const VARIANT_COLORS: Record<'A' | 'B' | 'C', string> = {
  A: '#1E3A8A',
  B: '#0F5132',
  C: '#9A3412',
};

const URGENCY_LABELS: Record<
  'erken-fırsat' | 'yükselen' | 'zirve',
  { text: string; color: string }
> = {
  'erken-fırsat': { text: 'Erken Fırsat', color: '#0F5132' },
  yükselen: { text: 'Yükselen Trend', color: '#1E3A8A' },
  zirve: { text: 'Zirve Rekabet', color: '#9A3412' },
};

export function GrowthCommandCenter({
  reports,
  trialReels,
  minedHooks,
  brandProfiles,
  activeBrand,
  onSelectBrand,
  onUpdateBrand,
  onCreateBrand,
  autopilotRuns,
  sprintPlan,
  cacheHitsCount,
  onAutopilotCompleted,
  onSprintPlanChange,
  onLoadCompositionInStudio,
  onCacheHitRecorded,
  requestedTab,
  onSendHookToGetripping,
  onNavigateWorkspace,
}: GrowthCommandCenterProps) {
  const [activeTab, setActiveTab] = useState<CommandTab>('autopilot');

  // Live Trend Radar state (synced from active Brand DNA)
  const [radarNiche, setRadarNiche] = useState<string>(activeBrand.niche);
  const [radarPlatform, setRadarPlatform] = useState<string>(
    activeBrand.primaryPlatform
  );
  const [radarBrief, setRadarBrief] = useState<string>(
    `${activeBrand.productName} — ${activeBrand.coreOffer}`
  );
  const [radarLoading, setRadarLoading] = useState<boolean>(false);
  const [radarError, setRadarError] = useState<string | null>(null);
  const [radarResult, setRadarResult] = useState<TrendRadarResult | null>(null);

  // A/B Hook Arena state (synced from active Brand DNA)
  const [arenaTopic, setArenaTopic] = useState<string>(
    `${activeBrand.productName}: ${activeBrand.coreOffer}`
  );
  const [arenaAudience, setArenaAudience] = useState<string>(
    activeBrand.targetAudience
  );
  const [arenaPlatform, setArenaPlatform] = useState<string>(
    activeBrand.primaryPlatform
  );
  const [hookA, setHookA] = useState<string>('');
  const [hookB, setHookB] = useState<string>('');
  const [hookC, setHookC] = useState<string>('');
  const [arenaLoading, setArenaLoading] = useState<boolean>(false);
  const [arenaError, setArenaError] = useState<string | null>(null);
  const [arenaResult, setArenaResult] = useState<AbArenaResult | null>(null);

  useEffect(() => {
    setRadarNiche(activeBrand.niche);
    setRadarPlatform(activeBrand.primaryPlatform);
    setRadarBrief(`${activeBrand.productName} — ${activeBrand.coreOffer}`);
    setArenaTopic(`${activeBrand.productName}: ${activeBrand.coreOffer}`);
    setArenaAudience(activeBrand.targetAudience);
    setArenaPlatform(activeBrand.primaryPlatform);
  }, [
    activeBrand.id,
    activeBrand.niche,
    activeBrand.primaryPlatform,
    activeBrand.productName,
    activeBrand.coreOffer,
    activeBrand.targetAudience,
  ]);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab]);

  const overview = useMemo(
    () => computeGrowthOsOverview({ reports, trialReels, minedHooks }),
    [reports, trialReels, minedHooks]
  );

  const efficiency = useMemo(
    () =>
      computeEfficiencyMetrics({
        reports,
        sprintPlan,
        autopilotRuns,
        cacheHitsCount,
      }),
    [reports, sprintPlan, autopilotRuns, cacheHitsCount]
  );

  const channelCalibration = useMemo(
    () => computeChannelCalibration(reports),
    [reports]
  );

  const abSummary = useMemo(
    () => (arenaResult ? buildAbComparisonSummary(arenaResult.variants) : null),
    [arenaResult]
  );

  const handleRunTrendRadar = async () => {
    if (!radarNiche.trim()) {
      setRadarError('Lütfen canlı web taraması için bir niş veya konu girin.');
      return;
    }

    setRadarError(null);
    setRadarLoading(true);

    try {
      const res = await fetch('/api/studio/trend-radar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          niche: radarNiche.trim(),
          platform: radarPlatform,
          productBrief: radarBrief.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Canlı web trend taraması başarısız oldu.');
      }
      if (data.cacheHit) onCacheHitRecorded();
      setRadarResult(data.result as TrendRadarResult);
    } catch (err) {
      setRadarError(
        err instanceof Error ? err.message : 'Trend taraması sırasında hata oluştu.'
      );
    } finally {
      setRadarLoading(false);
    }
  };

  const handleRunAbArena = async () => {
    if (!arenaTopic.trim()) {
      setArenaError('Lütfen çarpıştırılacak video konusunu yazın.');
      return;
    }

    setArenaError(null);
    setArenaLoading(true);

    try {
      const customHooks = [hookA, hookB, hookC].map((h) => h.trim()).filter(Boolean);
      const res = await fetch('/api/studio/ab-arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: arenaTopic.trim(),
          targetAudience: arenaAudience.trim(),
          platform: arenaPlatform,
          customHooks,
          channelCalibration:
            channelCalibration.loggedCount > 0 ? channelCalibration : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'A/B Kanca Arenası çalıştırılamadı.');
      }
      if (data.cacheHit) onCacheHitRecorded();
      setArenaResult(data.arena as AbArenaResult);
    } catch (err) {
      setArenaError(
        err instanceof Error ? err.message : 'A/B simülasyonu sırasında hata oluştu.'
      );
    } finally {
      setArenaLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Closed-Loop Architecture Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E5DFD3]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1">
            <span className="font-semibold text-[#1C1917]">
              Büyüme Komuta Merkezi
            </span>
            <span aria-hidden="true">·</span>
            <span>Canlı Web İstihbaratı, A/B Tutma Arenası ve Kapalı Döngü Akışı</span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-[#1C1917] text-balance">
            Araştır, Çarpıştır, Teşhis Et ve Tek Döngüde Yayınla
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Komuta merkezi araçları"
          className="flex flex-wrap items-center p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-sm shrink-0 self-start lg:self-auto gap-0.5"
        >
          {(
            [
              { id: 'autopilot', label: 'Tek Tıkla Otopilot' },
              { id: 'factory', label: '7 Günlük Fabrika' },
              { id: 'radar', label: 'Trend Radarı' },
              { id: 'arena', label: 'A/B Arena' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#FFFFFF] text-[#1C1917] border border-[#D6CEBE]'
                  : 'text-[#57534E] hover:text-[#1C1917] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Full-Width Cross-Workspace Efficiency & ROI KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5DFD3] bg-[#FFFFFF] rounded-sm divide-y lg:divide-y-0 divide-x divide-[#ECE7DC]">
        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#78716C] mb-1">Kazanılan Üretim Süresi</div>
          <div className="font-mono text-2xl font-semibold text-[#0F5132] tabular-figures">
            {efficiency.estimatedHoursSaved} saat
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {efficiency.totalAssetsProduced} üretilen varlık · {efficiency.cacheHitsCount} anlık önbellek
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#78716C] mb-1">Kapalı Döngü Hazırlığı</div>
          <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures">
            %{overview.closedLoopReadinessPct}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            Marka DNA · Teşhis · Paralel Üretim
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#78716C] mb-1">Ort. Teşhis Skoru</div>
          <div className="font-mono text-2xl font-semibold text-[#1E3A8A] tabular-figures">
            {overview.totalReports > 0 ? `${overview.avgPulseScore}/100` : '—'}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {channelCalibration.loggedCount > 0
              ? `${channelCalibration.loggedCount} kalibrasyon · ${overview.totalReports} analiz`
              : `${overview.totalReports} kayıtlı PulseBoost analizi`}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#78716C] mb-1">
            {efficiency.totalSprintDays > 0
              ? '7 Günlük Fabrika Durumu'
              : 'Trial Reels Kazananları'}
          </div>
          <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures">
            {efficiency.totalSprintDays > 0
              ? `${efficiency.readySprintDays} / ${efficiency.totalSprintDays}`
              : `${overview.promotedTrialsCount} / ${overview.activeTrialsCount}`}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {efficiency.totalSprintDays > 0
              ? 'Yayına hazır haftalık video sayısı'
              : 'Ana akışa terfi eden deney sayısı'}
          </div>
        </div>
      </div>

      {/* Persistent Brand DNA Switcher & Inline Editor */}
      <BrandDnaBar
        profiles={brandProfiles}
        activeBrand={activeBrand}
        onSelectBrand={onSelectBrand}
        onUpdateBrand={onUpdateBrand}
        onCreateBrand={onCreateBrand}
      />

      {/* TAB 1 & 2: ONE-CLICK SSE AUTOPILOT & 7-DAY SPRINT FACTORY */}
      {(activeTab === 'autopilot' || activeTab === 'factory') && (
        <AutopilotFactoryView
          mode={activeTab}
          activeBrand={activeBrand}
          channelCalibration={channelCalibration}
          latestAutopilot={autopilotRuns[0] ?? null}
          sprintPlan={sprintPlan}
          onAutopilotCompleted={onAutopilotCompleted}
          onSprintPlanChange={onSprintPlanChange}
          onLoadCompositionInStudio={onLoadCompositionInStudio}
          onCacheHitRecorded={onCacheHitRecorded}
        />
      )}

      {/* TAB 1: LIVE GOOGLE SEARCH TREND RADAR */}
      {activeTab === 'radar' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <div className="xl:col-span-4 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#1E3A8A] mb-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CANLI GOOGLE ARAMA İSTİHBARATI</span>
              </div>
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                Canlı Web Trend Radarı
              </h2>
              <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                Eski şablonlar yerine interneti anlık tarar, bugün yükselen video formatlarını gerçek kaynak bağlantılarıyla çıkarır.
              </p>
            </div>

            <div>
              <label
                htmlFor="radar-niche"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Hedef Niş / Sektör
              </label>
              <input
                id="radar-niche"
                type="text"
                value={radarNiche}
                onChange={(e) => setRadarNiche(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
              />
            </div>

            <div>
              <label
                htmlFor="radar-platform"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Hedef Platform
              </label>
              <select
                id="radar-platform"
                value={radarPlatform}
                onChange={(e) => setRadarPlatform(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
              >
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="TikTok">TikTok</option>
                <option value="YouTube Shorts">YouTube Shorts</option>
                <option value="LinkedIn Video">LinkedIn Video</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="radar-brief"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Ürün veya Kanal Odağı
              </label>
              <textarea
                id="radar-brief"
                rows={3}
                value={radarBrief}
                onChange={(e) => setRadarBrief(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
              />
            </div>

            {radarError && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-sm text-xs text-[#991B1B] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{radarError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={radarLoading}
              data-testid="run-trend-radar-btn"
              onClick={handleRunTrendRadar}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 cursor-pointer"
            >
              {radarLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Canlı Web Taranıyor…</span>
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  <span>Canlı Web Trendlerini Tara</span>
                </>
              )}
            </button>

            <div className="pt-4 border-t border-[#ECE7DC] flex items-center justify-between text-xs text-[#57534E]">
              <span>Hazır videonuz mu var?</span>
              <button
                type="button"
                onClick={() => onNavigateWorkspace('pulseboost')}
                className="font-medium text-[#0F5132] hover:underline cursor-pointer"
              >
                PulseBoost’ta Teşhis Et →
              </button>
            </div>
          </div>

          {/* Right Radar Results */}
          <div className="xl:col-span-8 space-y-5">
            {!radarResult ? (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-8 text-center space-y-3">
                <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Gerçek Zamanlı Web Trendleri Burada Listelenir
                </h3>
                <p className="text-sm text-[#57534E] max-w-lg mx-auto leading-relaxed">
                  Sol panelden nişinizi girip <strong>Canlı Web Trendlerini Tara</strong> düğmesine bastığınızda sistem interneti anlık tarar, 5 yüksek tutma oranlı açılış kancası üretir ve doğrulanan web kaynaklarını gösterir.
                </p>
              </div>
            ) : (
              <>
                <div
                  data-testid="trend-radar-results"
                  className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECE7DC]">
                    <div>
                      <div className="text-xs font-mono text-[#1E3A8A]">
                        CANLI ARAMA ÖZETİ · {radarResult.platform.toUpperCase()}
                      </div>
                      <h3 className="font-editorial text-xl font-medium text-[#1C1917] mt-0.5">
                        {radarResult.niche}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-[#78716C] tabular-figures">
                      {radarResult.angles.length} açı ·{' '}
                      {radarResult.sources.length > 0
                        ? `${radarResult.sources.length} canlı kaynak`
                        : 'Strateji Sentezi'}
                    </span>
                  </div>

                  <p className="text-sm text-[#44403C] leading-relaxed">
                    {radarResult.summary}
                  </p>

                  {radarResult.sources.length > 0 && (
                    <div className="pt-3 border-t border-[#ECE7DC]">
                      <div className="text-xs font-medium text-[#78716C] mb-2">
                        Doğrulanan Web Kaynakları
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {radarResult.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline"
                          >
                            <span className="truncate max-w-[220px]">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-[#ECE7DC] bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm">
                  {radarResult.angles.map((angle, idx) => {
                    const urgency = URGENCY_LABELS[angle.urgency];
                    return (
                      <div
                        key={angle.id}
                        className="p-5 sm:p-6 flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-xs text-[#78716C] tabular-figures">
                              0{idx + 1}.
                            </span>
                            <h4 className="font-editorial text-lg font-medium text-[#1C1917]">
                              {angle.title}
                            </h4>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className="font-semibold"
                              style={{ color: urgency.color }}
                            >
                              {urgency.text}
                            </span>
                            <span aria-hidden="true" className="text-[#A8A29E]">
                              ·
                            </span>
                            <span className="text-[#57534E]">{angle.trigger}</span>
                          </div>
                        </div>

                        <div className="p-3.5 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm text-sm text-[#1C1917] font-medium">
                          “{angle.hookTemplate}”
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            <strong className="text-[#1C1917]">Uygulama Notu: </strong>
                            {angle.executionTip}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              onSendHookToGetripping({
                                hook: angle.hookTemplate,
                                productHint: radarBrief.slice(0, 48),
                                audienceHint: radarNiche,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>Bu Kancayla Video İnşa Et</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HEAD-TO-HEAD A/B HOOK & RETENTION ARENA */}
      {activeTab === 'arena' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Arena Controls */}
          <div className="xl:col-span-4 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#0F5132] mb-1">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>YAYIN ÖNCESİ 3’LÜ TUTMA SİMÜLATÖRÜ</span>
              </div>
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                A/B Kanca Arenası
              </h2>
              <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                Çekime veya Trial Reels dağıtımına geçmeden 3 rakip açılışı saniye bazlı tutma eğrisinde karşılaştırın.
              </p>
            </div>

            <div>
              <label
                htmlFor="arena-topic"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Video Konusu / Ürün Vaadi
              </label>
              <textarea
                id="arena-topic"
                rows={2}
                value={arenaTopic}
                onChange={(e) => setArenaTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
              <div>
                <label
                  htmlFor="arena-audience"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Hedef Kitle
                </label>
                <input
                  id="arena-audience"
                  type="text"
                  value={arenaAudience}
                  onChange={(e) => setArenaAudience(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
                />
              </div>

              <div>
                <label
                  htmlFor="arena-platform"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Platform
                </label>
                <select
                  id="arena-platform"
                  value={arenaPlatform}
                  onChange={(e) => setArenaPlatform(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
                >
                  <option value="Instagram Reels">Instagram Reels</option>
                  <option value="TikTok">TikTok</option>
                  <option value="YouTube Shorts">YouTube Shorts</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECE7DC] space-y-2.5">
              <div className="text-xs font-medium text-[#1C1917]">
                Kendi Kancalarınızı Yarıştırın (Opsiyonel)
              </div>
              <p className="text-[11px] text-[#78716C]">
                Boş bırakırsanız sistem Veri Şoku, Karşıt Fikir ve Hızlı Dönüşüm açılarını otomatik oluşturur.
              </p>
              <input
                type="text"
                aria-label="Varyant A kancası"
                placeholder="Varyant A açılış cümlesi..."
                value={hookA}
                onChange={(e) => setHookA(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-sm bg-[#FFFFFF]"
              />
              <input
                type="text"
                aria-label="Varyant B kancası"
                placeholder="Varyant B açılış cümlesi..."
                value={hookB}
                onChange={(e) => setHookB(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-sm bg-[#FFFFFF]"
              />
              <input
                type="text"
                aria-label="Varyant C kancası"
                placeholder="Varyant C açılış cümlesi..."
                value={hookC}
                onChange={(e) => setHookC(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-sm bg-[#FFFFFF]"
              />
            </div>

            {channelCalibration.loggedCount > 0 && (
              <div className="text-[11px] text-[#0F5132] bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm px-3 py-2">
                Kanal Kalibrasyonu Aktif: {channelCalibration.loggedCount} gerçek videonun verisi simülasyona dahil ediliyor.
              </div>
            )}

            {arenaError && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-sm text-xs text-[#991B1B] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{arenaError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={arenaLoading}
              data-testid="run-ab-arena-btn"
              onClick={handleRunAbArena}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 cursor-pointer"
            >
              {arenaLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>3 Varyant Simüle Ediliyor…</span>
                </>
              ) : (
                <>
                  <Scale className="w-4 h-4" aria-hidden="true" />
                  <span>3 Varyantı Çarpıştır</span>
                </>
              )}
            </button>
          </div>

          {/* Right Arena Showdown Output */}
          <div className="xl:col-span-8 space-y-5">
            {!arenaResult ? (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-8 text-center space-y-3">
                <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Kanca Çarpıştırma Sonuçları Burada Görünür
                </h3>
                <p className="text-sm text-[#57534E] max-w-lg mx-auto leading-relaxed">
                  <strong>3 Varyantı Çarpıştır</strong> düğmesine bastığınızda A, B ve C açılışlarının 0–35. saniye tutma eğrileri aynı grafikte karşılaştırılır ve kazanan tek tıkla Getripping stüdyosuna aktarılır.
                </p>
              </div>
            ) : (
              <>
                {/* Winner Banner */}
                {abSummary && (
                  <div
                    data-testid="ab-arena-results"
                    className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#ECE7DC]">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono text-[#0F5132] mb-1">
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            KAZANAN: VARYANT {abSummary.winner.id} ·{' '}
                            {abSummary.winner.angleType.toUpperCase()}
                          </span>
                        </div>
                        <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                          “{abSummary.winner.hookLine}”
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onSendHookToGetripping({
                            hook: abSummary.winner.hookLine,
                            productHint: arenaTopic.slice(0, 48),
                            audienceHint: arenaAudience,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Kazananı Sahneye Aktar</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-sm text-[#44403C] leading-relaxed">
                      {arenaResult.verdict}
                    </p>

                    <div className="grid grid-cols-3 gap-4 pt-2 font-mono text-xs tabular-figures">
                      <div>
                        <div className="text-[#78716C]">Skor Farkı</div>
                        <div className="text-base font-semibold text-[#1C1917]">
                          +{abSummary.scoreDelta} puan
                        </div>
                      </div>
                      <div>
                        <div className="text-[#78716C]">3 sn Tutma Avantajı</div>
                        <div className="text-base font-semibold text-[#0F5132]">
                          {abSummary.hold3sDelta >= 0 ? '+' : ''}
                          %{abSummary.hold3sDelta}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#78716C]">Tamamlanma Farkı</div>
                        <div className="text-base font-semibold text-[#1E3A8A]">
                          {abSummary.completionDelta >= 0 ? '+' : ''}
                          %{abSummary.completionDelta}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Multi-Line SVG Retention Showdown Chart */}
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-lg font-medium text-[#1C1917]">
                      Saniye Bazlı Tutma Karşılaştırması (0s → 35s)
                    </h3>
                    <div className="flex items-center gap-4 text-xs font-mono">
                      {arenaResult.variants.map((v) => (
                        <span key={v.id} className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block w-3 h-0.5"
                            style={{ backgroundColor: VARIANT_COLORS[v.id] }}
                          />
                          <span>
                            Varyant {v.id} ({v.predictedScore})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 640 220"
                      role="img"
                      aria-label="A, B ve C varyantlarının saniye bazlı tutma eğrisi karşılaştırması"
                      className="w-full min-w-[460px] h-52"
                    >
                      {[0, 25, 50, 75, 100].map((pct) => {
                        const y = 185 - (pct / 100) * 160;
                        return (
                          <g key={pct}>
                            <line
                              x1={44}
                              x2={616}
                              y1={y}
                              y2={y}
                              stroke="#ECE7DC"
                              strokeWidth={1}
                            />
                            <text
                              x={36}
                              y={y + 4}
                              textAnchor="end"
                              fill="#78716C"
                              fontSize="10"
                              fontFamily="IBM Plex Mono, monospace"
                            >
                              %{pct}
                            </text>
                          </g>
                        );
                      })}

                      {[0, 3, 8, 15, 25, 35].map((sec, idx) => {
                        const x = 52 + (idx / 5) * 556;
                        return (
                          <text
                            key={sec}
                            x={x}
                            y={208}
                            textAnchor="middle"
                            fill="#78716C"
                            fontSize="10"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {sec}sn
                          </text>
                        );
                      })}

                      {arenaResult.variants.map((variant) => {
                        const pts =
                          variant.retentionCurve.length >= 2
                            ? variant.retentionCurve
                            : [
                                { second: 0, retentionPct: 100 },
                                { second: 3, retentionPct: variant.hold3sPct },
                                { second: 35, retentionPct: variant.completionPct },
                              ];
                        const maxSec = Math.max(
                          35,
                          pts[pts.length - 1]?.second || 35
                        );
                        const coords = pts.map((p) => {
                          const x = 52 + (Math.min(maxSec, p.second) / maxSec) * 556;
                          const y =
                            185 -
                            (Math.max(0, Math.min(100, p.retentionPct)) / 100) * 160;
                          return { x, y };
                        });
                        const pathD = coords
                          .map(
                            (c, i) =>
                              `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`
                          )
                          .join(' ');
                        const isWinner = variant.id === arenaResult.winnerId;

                        return (
                          <g key={variant.id}>
                            <path
                              d={pathD}
                              fill="none"
                              stroke={VARIANT_COLORS[variant.id]}
                              strokeWidth={isWinner ? 3 : 2}
                              strokeDasharray={isWinner ? undefined : '5 4'}
                            />
                            {coords.map((c, idx) => (
                              <circle
                                key={idx}
                                cx={c.x}
                                cy={c.y}
                                r={isWinner ? 3.5 : 2.5}
                                fill={VARIANT_COLORS[variant.id]}
                              />
                            ))}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* 3-Column Variant Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {arenaResult.variants.map((variant) => {
                    const isWinner = variant.id === arenaResult.winnerId;
                    return (
                      <div
                        key={variant.id}
                        className={`bg-[#FFFFFF] border rounded-sm p-5 flex flex-col justify-between gap-4 ${
                          isWinner ? 'border-[#0F5132]' : 'border-[#E5DFD3]'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span
                              className="font-semibold"
                              style={{ color: VARIANT_COLORS[variant.id] }}
                            >
                              VARYANT {variant.id}
                              {isWinner ? ' · KAZANAN' : ''}
                            </span>
                            <span className="font-semibold text-[#1C1917] tabular-figures">
                              {variant.predictedScore}/100
                            </span>
                          </div>

                          <div className="text-xs text-[#78716C]">
                            {variant.angleType}
                          </div>

                          <p className="text-sm font-medium text-[#1C1917] leading-snug">
                            “{variant.hookLine}”
                          </p>

                          <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#ECE7DC] font-mono text-[11px] tabular-figures">
                            <div>
                              <div className="text-[#78716C]">3sn</div>
                              <div className="font-semibold text-[#1C1917]">
                                %{variant.hold3sPct}
                              </div>
                            </div>
                            <div>
                              <div className="text-[#78716C]">Bitiş</div>
                              <div className="font-semibold text-[#1C1917]">
                                %{variant.completionPct}
                              </div>
                            </div>
                            <div>
                              <div className="text-[#78716C]">Paylaşım</div>
                              <div className="font-semibold text-[#1E3A8A]">
                                {variant.shareMultiplier}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs text-[#57534E]">
                            <p>
                              <strong className="text-[#1C1917]">Görsel: </strong>
                              {variant.openingVisual}
                            </p>
                            <p>
                              <strong className="text-[#0F5132]">Üstünlük: </strong>
                              {variant.psychologicalEdge}
                            </p>
                            <p>
                              <strong className="text-[#9A3412]">Risk: </strong>
                              {variant.weakness}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onSendHookToGetripping({
                              hook: variant.hookLine,
                              productHint: arenaTopic.slice(0, 48),
                              audienceHint: arenaAudience,
                            })
                          }
                          className={`w-full px-3 py-2 text-xs font-medium rounded-sm cursor-pointer ${
                            isWinner
                              ? 'bg-[#0F5132] text-[#FFFFFF] hover:bg-[#0B3D26]'
                              : 'bg-[#F5F2EB] text-[#1C1917] border border-[#D6CEBE] hover:bg-[#ECE7DC]'
                          }`}
                        >
                          Varyant {variant.id} ile Video İnşa Et
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
