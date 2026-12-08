import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Command,
  Compass,
  Download,
  Menu,
  Upload,
  Workflow,
  X,
} from 'lucide-react';
import { ArchitectureExplorer } from './components/ArchitectureExplorer';
import { ComparisonMatrix } from './components/ComparisonMatrix';
import { CostAndTradeoffs } from './components/CostAndTradeoffs';
import { DecisionEngine } from './components/DecisionEngine';
import { HeroSection } from './components/HeroSection';
import {
  CommandPalette,
  type ExecutableCommandAction,
} from './components/studio/CommandPalette';
import { EasyModeStudio } from './components/studio/EasyModeStudio';
import { GetrippingWorkspace } from './components/studio/GetrippingWorkspace';
import {
  GrowthCommandCenter,
  type CommandTab,
} from './components/studio/GrowthCommandCenter';
import { PulseBoostWorkspace } from './components/studio/PulseBoostWorkspace';
import { COMPARISON_ROWS, PLATFORMS } from './data/reportData';
import {
  DEFAULT_TRACKED_CREATORS,
  INITIAL_MINED_HOOKS,
  INITIAL_REEL_COMPOSITION,
  INITIAL_TRIAL_REELS,
} from './data/studioSeeds';
import type {
  AutopilotRunResult,
  AutoRebuildMetadata,
  BrandDnaProfile,
  ContentSprintPlan,
  MinedHookPattern,
  PulseAnalysisReport,
  ReelComposition,
  TrackedCreator,
  TrialReelExperiment,
  WorkspaceBackupPayload,
  WorkspaceMode,
} from './types/studio';
import { computeChannelCalibration } from './utils/audioTools';
import { DEFAULT_BRAND_PROFILES } from './utils/efficiencyEngine';
import { validateWorkspaceBackup } from './utils/growthOsLogic';
import { generateMarkdownReport } from './utils/reportLogic';
import { computeQuestProgress } from './utils/studioLogic';

const STORAGE_KEYS = {
  uiMode: 'studio_ui_mode_v1',
  credits: 'studio_pulse_credits_v1',
  questXp: 'studio_pulse_xp_v1',
  reports: 'studio_pulse_reports_v1',
  creators: 'studio_ripping_creators_v1',
  hooks: 'studio_ripping_hooks_v1',
  composition: 'studio_ripping_comp_v1',
  trialReels: 'studio_ripping_trials_v1',
  brandProfiles: 'studio_brand_dna_profiles_v1',
  activeBrandId: 'studio_brand_dna_active_v1',
  sprintPlan: 'studio_sprint_plan_v1',
  autopilotRuns: 'studio_autopilot_runs_v1',
  cacheHits: 'studio_cache_hits_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [uiMode, setUiMode] = useState<'easy' | 'expert'>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.uiMode, 'easy');
    return saved === 'expert' ? 'expert' : 'easy';
  });
  const [mode, setMode] = useState<WorkspaceMode>('command');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [requestedCommandTab, setRequestedCommandTab] = useState<{
    tab: CommandTab;
    nonce: number;
  } | null>(null);
  const [exportConfirmed, setExportConfirmed] = useState<boolean>(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  // Cross-workspace bridge state
  const [incomingHookSignal, setIncomingHookSignal] = useState<{
    hook: string;
    productHint?: string;
    audienceHint?: string;
    nonce: number;
  } | null>(null);
  const [autoRebuildMeta, setAutoRebuildMeta] =
    useState<AutoRebuildMetadata | null>(null);
  const [rebuildingToGetripping, setRebuildingToGetripping] =
    useState<boolean>(false);

  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Persistent Brand DNA, Autopilot & 7-Day Sprint Factory state
  const [brandProfiles, setBrandProfiles] = useState<BrandDnaProfile[]>(() => {
    const stored = readStorage<BrandDnaProfile[]>(
      STORAGE_KEYS.brandProfiles,
      DEFAULT_BRAND_PROFILES
    );
    return Array.isArray(stored) && stored.length > 0
      ? stored
      : DEFAULT_BRAND_PROFILES;
  });
  const [activeBrandId, setActiveBrandId] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.activeBrandId, DEFAULT_BRAND_PROFILES[0].id)
  );
  const [sprintPlan, setSprintPlan] = useState<ContentSprintPlan | null>(() =>
    readStorage<ContentSprintPlan | null>(STORAGE_KEYS.sprintPlan, null)
  );
  const [autopilotRuns, setAutopilotRuns] = useState<AutopilotRunResult[]>(() =>
    readStorage<AutopilotRunResult[]>(STORAGE_KEYS.autopilotRuns, [])
  );
  const [cacheHitsCount, setCacheHitsCount] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.cacheHits, 0)
  );

  // Persistent PulseBoost state
  const [credits, setCredits] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.credits, 25)
  );
  const [questXp, setQuestXp] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.questXp, 110)
  );
  const [reports, setReports] = useState<PulseAnalysisReport[]>(() =>
    readStorage<PulseAnalysisReport[]>(STORAGE_KEYS.reports, [])
  );

  // Persistent Getripping state
  const [creators, setCreators] = useState<TrackedCreator[]>(() =>
    readStorage<TrackedCreator[]>(STORAGE_KEYS.creators, DEFAULT_TRACKED_CREATORS)
  );
  const [minedHooks, setMinedHooks] = useState<MinedHookPattern[]>(() =>
    readStorage<MinedHookPattern[]>(STORAGE_KEYS.hooks, INITIAL_MINED_HOOKS)
  );
  const [composition, setComposition] = useState<ReelComposition>(() =>
    readStorage<ReelComposition>(STORAGE_KEYS.composition, INITIAL_REEL_COMPOSITION)
  );
  const [trialReels, setTrialReels] = useState<TrialReelExperiment[]>(() =>
    readStorage<TrialReelExperiment[]>(STORAGE_KEYS.trialReels, INITIAL_TRIAL_REELS)
  );

  const activeBrand = useMemo(
    () =>
      brandProfiles.find((b) => b.id === activeBrandId) ??
      brandProfiles[0] ??
      DEFAULT_BRAND_PROFILES[0],
    [brandProfiles, activeBrandId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const channelCalibration = useMemo(
    () => computeChannelCalibration(reports),
    [reports]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.uiMode, JSON.stringify(uiMode));
      window.localStorage.setItem(STORAGE_KEYS.credits, JSON.stringify(credits));
      window.localStorage.setItem(STORAGE_KEYS.questXp, JSON.stringify(questXp));
      window.localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
      window.localStorage.setItem(STORAGE_KEYS.creators, JSON.stringify(creators));
      window.localStorage.setItem(STORAGE_KEYS.hooks, JSON.stringify(minedHooks));
      window.localStorage.setItem(
        STORAGE_KEYS.composition,
        JSON.stringify(composition)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.trialReels,
        JSON.stringify(trialReels)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.brandProfiles,
        JSON.stringify(brandProfiles)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.activeBrandId,
        JSON.stringify(activeBrandId)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.sprintPlan,
        JSON.stringify(sprintPlan)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.autopilotRuns,
        JSON.stringify(autopilotRuns.slice(0, 5))
      );
      window.localStorage.setItem(
        STORAGE_KEYS.cacheHits,
        JSON.stringify(cacheHitsCount)
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [
    uiMode,
    credits,
    questXp,
    reports,
    creators,
    minedHooks,
    composition,
    trialReels,
    brandProfiles,
    activeBrandId,
    sprintPlan,
    autopilotRuns,
    cacheHitsCount,
  ]);

  const handleExportMarkdown = () => {
    const markdown = generateMarkdownReport(PLATFORMS, COMPARISON_ROWS);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'getripping-vs-pulseboost-ai-raporu.md';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setExportConfirmed(true);
    window.setTimeout(() => setExportConfirmed(false), 2500);
  };

  const handleExportWorkspaceBackup = () => {
    const payload: WorkspaceBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      credits,
      questXp,
      reports,
      creators,
      minedHooks,
      composition,
      trialReels,
      brandProfiles,
      activeBrandId,
      sprintPlan,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pulse-ripping-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupNotice('Çalışma alanı yedeği (.json) indirildi.');
    window.setTimeout(() => setBackupNotice(null), 3000);
  };

  const handleImportWorkspaceBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setBackupNotice('Yedek dosyası 8 MB sınırını aşıyor.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateWorkspaceBackup(parsed);
      if (!validated.ok) {
        setBackupNotice(validated.error);
        return;
      }
      setCredits(validated.data.credits);
      setQuestXp(validated.data.questXp);
      setReports(validated.data.reports);
      setCreators(validated.data.creators);
      setMinedHooks(validated.data.minedHooks);
      setComposition(validated.data.composition);
      setTrialReels(validated.data.trialReels);
      if (
        Array.isArray(validated.data.brandProfiles) &&
        validated.data.brandProfiles.length > 0
      ) {
        setBrandProfiles(validated.data.brandProfiles);
        if (validated.data.activeBrandId) {
          setActiveBrandId(validated.data.activeBrandId);
        }
      }
      if (validated.data.sprintPlan !== undefined) {
        setSprintPlan(validated.data.sprintPlan);
      }
      setBackupNotice('Yedek başarıyla geri yüklendi.');
      window.setTimeout(() => setBackupNotice(null), 3500);
    } catch {
      setBackupNotice('Geçerli bir JSON yedek dosyası seçilmedi.');
    }
  };

  const handleUpdateBrandProfile = (updated: BrandDnaProfile) => {
    setBrandProfiles((prev) =>
      prev.map((b) => (b.id === updated.id ? updated : b))
    );
  };

  const handleCreateBrandProfile = () => {
    const id = `brand-${Date.now()}`;
    const created: BrandDnaProfile = {
      ...activeBrand,
      id,
      name: `Yeni Marka Profili ${brandProfiles.length + 1}`,
      productName: 'Yeni Ürün',
    };
    setBrandProfiles((prev) => [...prev, created]);
    setActiveBrandId(id);
  };

  const handleLoadCompositionInStudio = (
    nextComp: ReelComposition,
    noticeTitle?: string
  ) => {
    setComposition(nextComp);
    if (noticeTitle) {
      setAutoRebuildMeta({
        sourceReportId: nextComp.id,
        sourceTitle: noticeTitle,
        previousScore: 100,
        fixedDropOffCount: 0,
        repairHighlights: [
          'Videon 9:16 oynatıcıya aktarıldı.',
          'Buradan tek tuşla Türkçe seslendirme ekleyebilir, önizleyebilir veya videoyu indirebilirsin.',
        ],
      });
    }
    setUiMode('expert');
    setMode('getripping');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendHookToGetripping = (params: {
    hook: string;
    productHint?: string;
    audienceHint?: string;
  }) => {
    setIncomingHookSignal({
      ...params,
      nonce: Date.now(),
    });
    setMode('getripping');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAutoRebuildFromPulse = async (report: PulseAnalysisReport) => {
    setRebuildingToGetripping(true);
    try {
      const res = await fetch('/api/studio/auto-rebuild', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report,
          themeStyle: composition.themeStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Otonom yeniden inşa başarısız oldu.');
      }

      const rebuiltComp = data.composition as ReelComposition;
      const highlights = Array.isArray(data.repairHighlights)
        ? (data.repairHighlights as string[])
        : [];

      setComposition(rebuiltComp);
      setAutoRebuildMeta({
        sourceReportId: report.id,
        sourceTitle: report.title,
        previousScore: report.overallScore,
        fixedDropOffCount: report.dropOffIssues.length,
        repairHighlights: highlights,
      });
      setUiMode('expert');
      setMode('getripping');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setRebuildingToGetripping(false);
    }
  };

  const quest = computeQuestProgress(questXp);

  const commandPaletteActions: ExecutableCommandAction[] = useMemo(() => {
    const openCommandTab = (tab: CommandTab) => {
      setMode('command');
      setRequestedCommandTab({ tab, nonce: Date.now() });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return [
      {
        id: 'cmd-autopilot',
        label: 'Tek Tıkla Tam Otopilot’u Aç',
        category: 'Otomasyon',
        description: 'A/B kanca + 5 sahnelik video + Virality yaması + 5 platform paketi',
        keywords: 'autopilot otopilot sse paralel video',
        shortcut: '1',
        run: () => openCommandTab('autopilot'),
      },
      {
        id: 'cmd-factory',
        label: '7 Günlük İçerik Fabrikası’nı Aç',
        category: 'Otomasyon',
        description: 'Tek seferde 7 video, 35 platform metni ve toplu CSV yayın takvimi',
        keywords: 'fabrika sprint 7 gunluk csv toplu haftalik',
        shortcut: '2',
        run: () => openCommandTab('factory'),
      },
      {
        id: 'cmd-radar',
        label: 'Canlı Web Trend Radarı’nı Aç',
        category: 'Otomasyon',
        description: 'Nişinizde anlık yükselen video açılarını tarayın',
        keywords: 'trend radar google arama',
        run: () => openCommandTab('radar'),
      },
      {
        id: 'cmd-arena',
        label: 'A/B Kanca Arenası’nı Aç',
        category: 'Otomasyon',
        description: '3 rakip kancayı saniye bazlı tutma eğrisinde çarpıştırın',
        keywords: 'ab arena kanca tutma',
        run: () => openCommandTab('arena'),
      },
      {
        id: 'cmd-pulseboost',
        label: 'PulseBoost Lab’e Geç',
        category: 'Modül',
        description: 'Yayın öncesi çok modlu video & ses teşhisi',
        keywords: 'pulseboost analiz teshis',
        run: () => setMode('pulseboost'),
      },
      {
        id: 'cmd-getripping',
        label: 'Getripping 9:16 Stüdyo’ya Geç',
        category: 'Modül',
        description: 'Programatik 9:16 canvas render, paralel TTS ve SRT dışa aktarım',
        keywords: 'getripping studio video tts srt',
        run: () => setMode('getripping'),
      },
      ...brandProfiles.map((profile) => ({
        id: `cmd-brand-${profile.id}`,
        label: `Marka DNA: ${profile.name}`,
        category: 'Marka DNA' as const,
        description: `${profile.productName} · ${profile.primaryPlatform}`,
        keywords: `marka dna profil ${profile.name} ${profile.productName} ${profile.niche}`,
        run: () => {
          setActiveBrandId(profile.id);
          setMode('command');
        },
      })),
      {
        id: 'cmd-backup',
        label: 'Tüm Çalışma Alanını Yedekle (.json)',
        category: 'Dışa Aktar',
        description: 'Marka DNA, 7 günlük fabrika, raporlar ve sahneleri indir',
        keywords: 'yedekle backup export json',
        run: handleExportWorkspaceBackup,
      },
    ];
  }, [brandProfiles, credits, questXp, reports, creators, minedHooks, composition, trialReels, activeBrandId, sprintPlan]);

  const navItems: {
    id: WorkspaceMode;
    label: string;
    subtitle: string;
    icon: typeof Activity;
    accent: string;
  }[] = [
    {
      id: 'command',
      label: 'Komuta Merkezi',
      subtitle: 'Otopilot · 7 Günlük Fabrika · DNA',
      icon: Compass,
      accent: '#1C1917',
    },
    {
      id: 'pulseboost',
      label: 'PulseBoost Lab',
      subtitle: 'Yayın Öncesi Teşhis & Studio',
      icon: Activity,
      accent: '#0F5132',
    },
    {
      id: 'getripping',
      label: 'Getripping Engine',
      subtitle: 'Otonom Reels, TTS & 5 Platform',
      icon: Workflow,
      accent: '#1E3A8A',
    },
    {
      id: 'report',
      label: 'Karşılaştırma Raporu',
      subtitle: 'Mimari & Maliyet Analizi',
      icon: BookOpen,
      accent: '#57534E',
    },
  ];

  const activeBreadcrumb =
    mode === 'command'
      ? 'Çalışma Alanı / Büyüme Komuta Merkezi'
      : mode === 'pulseboost'
      ? 'Çalışma Alanı / PulseBoost Lab'
      : mode === 'getripping'
      ? 'Çalışma Alanı / Getripping Engine'
      : 'Araştırma / Karşılaştırma Raporu';

  if (uiMode === 'easy') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#1C1917]">
        <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5DFD3] px-4 sm:px-8 flex items-center justify-between gap-6">
          <span className="font-editorial text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            Pulse & Ripping
          </span>

          <div className="hidden md:flex items-center gap-2 text-xs text-[#78716C] whitespace-nowrap">
            <span>1. Seç</span>
            <span aria-hidden="true">·</span>
            <span>2. Fikrini Yaz</span>
            <span aria-hidden="true">·</span>
            <span>3. Videon Hazır</span>
          </div>

          <button
            type="button"
            data-testid="toggle-expert-mode-btn"
            onClick={() => setUiMode('expert')}
            className="px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#EFECE4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Uzman Modu
          </button>
        </header>

        <main className="flex-1">
          <EasyModeStudio
            activeBrand={activeBrand}
            channelCalibration={channelCalibration}
            latestAutopilot={autopilotRuns[0] ?? null}
            sprintPlan={sprintPlan}
            latestReport={reports[0] ?? null}
            rebuildingToGetripping={rebuildingToGetripping}
            onAutopilotCompleted={(run) => {
              setAutopilotRuns((prev) => [run, ...prev].slice(0, 5));
              setComposition(run.composition);
            }}
            onSprintPlanChange={setSprintPlan}
            onReportCreated={(rep) => setReports((prev) => [rep, ...prev])}
            onAutoRebuildFromPulse={handleAutoRebuildFromPulse}
            onOpenInVideoStudio={handleLoadCompositionInStudio}
            onCacheHitRecorded={() => setCacheHitsCount((n) => n + 1)}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#1C1917]">
      {/* Desktop Left Workspace Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-[#E5DFD3] bg-[#FFFFFF] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center border-b border-[#E5DFD3]">
          <span className="font-editorial text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap">
            Pulse & Ripping
          </span>
        </div>

        <nav
          aria-label="Ana uygulama modülleri"
          className="flex-1 p-3 space-y-1.5 overflow-y-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setMode(item.id)}
                className={`w-full text-left px-3.5 py-3 rounded-sm border transition-colors cursor-pointer flex items-start gap-3 ${
                  active
                    ? 'bg-[#F7F5F0] border-[#D6CEBE] text-[#1C1917]'
                    : 'bg-transparent border-transparent text-[#57534E] hover:bg-[#FAF8F4] hover:text-[#1C1917]'
                }`}
              >
                <Icon
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{ color: active ? item.accent : '#78716C' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-[#78716C] mt-0.5 truncate">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5DFD3] space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-[#57534E]">
            <span>PulseBoost Kredi</span>
            <span className="font-mono font-semibold text-[#1C1917] tabular-figures">
              {credits} / 25
            </span>
          </div>
          <div className="flex items-center justify-between text-[#57534E]">
            <span>Quest Seviyesi</span>
            <span className="font-mono font-semibold text-[#0F5132] tabular-figures">
              {quest.tier} · {quest.xp} XP
            </span>
          </div>
          <div className="flex items-center justify-between text-[#57534E]">
            <span>Trial Reels Deney</span>
            <span className="font-mono font-semibold text-[#1E3A8A] tabular-figures">
              {trialReels.length} aktif
            </span>
          </div>

          <div className="pt-2.5 border-t border-[#ECE7DC] grid grid-cols-2 gap-1.5">
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportWorkspaceBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportWorkspaceBackup}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#44403C] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              <span>Yedekle</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#44403C] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
            >
              <Upload className="w-3 h-3" aria-hidden="true" />
              <span>İçe Aktar</span>
            </button>
          </div>
          {backupNotice && (
            <p className="text-[11px] text-[#0F5132] leading-snug">{backupNotice}</p>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobil navigasyon menüsü"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-[#1C1917]/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#FFFFFF] h-full border-r border-[#E5DFD3] flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#E5DFD3]">
              <span className="font-editorial text-lg font-semibold text-[#1C1917]">
                Pulse & Ripping
              </span>
              <button
                type="button"
                aria-label="Menüyü kapat"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-3 space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMode(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-sm border flex items-start gap-3 cursor-pointer ${
                      active
                        ? 'bg-[#F7F5F0] border-[#D6CEBE] text-[#1C1917]'
                        : 'border-transparent text-[#57534E]'
                    }`}
                  >
                    <Icon
                      className="w-4 h-4 mt-0.5 shrink-0"
                      style={{ color: active ? item.accent : '#78716C' }}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-sm font-semibold">{item.label}</div>
                      <div className="text-xs text-[#78716C]">{item.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-[#F7F5F0]/95 backdrop-blur-sm border-b border-[#E5DFD3] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Menüyü aç"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#1C1917] cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-xs sm:text-sm font-medium text-[#57534E] truncate">
              {activeBreadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              data-testid="toggle-easy-mode-btn"
              onClick={() => {
                setUiMode('easy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-2 text-xs font-semibold text-[#0F5132] bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm hover:bg-[#DFEFE5] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kolay Mod
            </button>

            <button
              type="button"
              data-testid="open-command-palette-btn"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#57534E] bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm hover:text-[#1C1917] hover:bg-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Command className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Hızlı Komut</span>
              <span className="font-mono text-[10px] text-[#78716C]">⌘K</span>
            </button>

            {mode === 'report' ? (
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F9F7F2] bg-[#1C1917] rounded-sm hover:bg-[#292524] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {exportConfirmed ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>İndirildi</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Raporu İndir (.md)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setMode(
                    mode === 'command'
                      ? 'pulseboost'
                      : mode === 'pulseboost'
                      ? 'getripping'
                      : 'command'
                  )
                }
                className="px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm hover:bg-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {mode === 'command'
                  ? 'PulseBoost Lab’e Geç'
                  : mode === 'pulseboost'
                  ? 'Getripping Engine’e Geç'
                  : 'Komuta Merkezine Dön'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1">
          {mode === 'command' && (
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
              <GrowthCommandCenter
                reports={reports}
                trialReels={trialReels}
                minedHooks={minedHooks}
                brandProfiles={brandProfiles}
                activeBrand={activeBrand}
                onSelectBrand={setActiveBrandId}
                onUpdateBrand={handleUpdateBrandProfile}
                onCreateBrand={handleCreateBrandProfile}
                autopilotRuns={autopilotRuns}
                sprintPlan={sprintPlan}
                cacheHitsCount={cacheHitsCount}
                onAutopilotCompleted={(run) => {
                  setAutopilotRuns((prev) => [run, ...prev].slice(0, 5));
                  setComposition(run.composition);
                }}
                onSprintPlanChange={setSprintPlan}
                onLoadCompositionInStudio={handleLoadCompositionInStudio}
                onCacheHitRecorded={() => setCacheHitsCount((n) => n + 1)}
                requestedTab={requestedCommandTab}
                onSendHookToGetripping={handleSendHookToGetripping}
                onNavigateWorkspace={(target) => {
                  setMode(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}

          {mode === 'pulseboost' && (
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
              <PulseBoostWorkspace
                credits={credits}
                questXp={questXp}
                reports={reports}
                onCreditsChange={setCredits}
                onAddQuestXp={(delta) => setQuestXp((prev) => prev + delta)}
                onReportCreated={(rep) => setReports((prev) => [rep, ...prev])}
                onLogReportOutcome={(reportId, outcome) =>
                  setReports((prev) =>
                    prev.map((r) =>
                      r.id === reportId ? { ...r, actualOutcome: outcome } : r
                    )
                  )
                }
                onAutoRebuildInGetripping={handleAutoRebuildFromPulse}
                rebuildingToGetripping={rebuildingToGetripping}
              />
            </div>
          )}

          {mode === 'getripping' && (
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
              <GetrippingWorkspace
                creators={creators}
                minedHooks={minedHooks}
                composition={composition}
                trialReels={trialReels}
                onCreatorsChange={setCreators}
                onMinedHooksChange={setMinedHooks}
                onCompositionChange={setComposition}
                onTrialReelsChange={setTrialReels}
                incomingHookSignal={incomingHookSignal}
                autoRebuildMeta={autoRebuildMeta}
                onDismissRebuildMeta={() => setAutoRebuildMeta(null)}
              />
            </div>
          )}

          {mode === 'report' && (
            <div className="bg-[#F9F7F2]">
              <HeroSection />
              <ArchitectureExplorer />
              <ComparisonMatrix />
              <CostAndTradeoffs />
              <DecisionEngine
                onOpenWorkspace={(target) => {
                  setMode(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </main>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={commandPaletteActions}
      />
    </div>
  );
}

