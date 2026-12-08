import type { PulseDepth } from '../data/reportData';
import { computeOperationalEstimate, type RecommendationTarget } from './reportLogic';

export type ScenarioChannel =
  | 'Instagram Reels'
  | 'TikTok'
  | 'YouTube Shorts'
  | 'YouTube Uzun Form';

export interface CustomScenarioInput {
  scenarioName: string;
  scenarioBrief: string;
  monthlyVideos: number;
  monthlyBudgetUsd: number;
  weeklyHoursAvailable: number;
  channels: ScenarioChannel[];
  hasTechnicalSetup: boolean;
  hasClaudeMax: boolean;
  pulseDepth: PulseDepth;
  automationPriority: number; // 1..5
  diagnosticDepthPriority: number; // 1..5
  creativeControlPriority: number; // 1..5
}

export interface BriefSignal {
  label: string;
  favors: 'getripping' | 'pulseboost';
  weight: number;
}

export interface SimulationDimension {
  id: string;
  label: string;
  getripping: number;
  pulseboost: number;
  edge: 'getripping' | 'pulseboost' | 'tie';
  note: string;
}

export interface PlatformProjection {
  monthlyCostLabel: string;
  monthlyCostMidUsd: number;
  quarterlyCostUsd: number;
  monthlyHours: number;
  quarterlyHours: number;
  budgetFit: 'ok' | 'stretch' | 'over';
  hoursFit: 'ok' | 'tight';
  extraMetricLabel: string;
}

export interface ScenarioSimulationResult {
  winner: RecommendationTarget;
  title: string;
  confidenceLabel: 'Yüksek Güven' | 'Belirgin Üstünlük' | 'Yakın / Hibrit Denge';
  getrippingScore: number;
  pulseboostScore: number;
  getrippingFitPct: number;
  pulseboostFitPct: number;
  summary: string;
  detectedSignals: BriefSignal[];
  dimensions: SimulationDimension[];
  projections: {
    getripping: PlatformProjection;
    pulseboost: PlatformProjection;
  };
  actionSteps: string[];
  watchOut: string;
}

export interface SavedScenarioSnapshot {
  id: string;
  savedAt: string;
  input: CustomScenarioInput;
  result: ScenarioSimulationResult;
}

export interface ScenarioValidationResult {
  valid: boolean;
  error?: string;
}

export const SCENARIO_PRESETS: Array<{
  id: string;
  label: string;
  tagline: string;
  input: CustomScenarioInput;
}> = [
  {
    id: 'saas-growth',
    label: 'SaaS Büyüme Otomasyonu',
    tagline: 'Günde 1 Reels, düşük kurgu vakti, teknik kurucu',
    input: {
      scenarioName: 'SaaS Ürün Büyümesi — Günlük Reels',
      scenarioBrief:
        'SaaS ürünümüz için her gün Instagram Reels ve Trial Reels yayınlamak istiyoruz. Kurguya ayıracak vaktimiz çok az; Claude Code ve terminal akışına hakimiz, otomatik kanca ve karusel üretimi kritik.',
      monthlyVideos: 30,
      monthlyBudgetUsd: 220,
      weeklyHoursAvailable: 5,
      channels: ['Instagram Reels'],
      hasTechnicalSetup: true,
      hasClaudeMax: true,
      pulseDepth: 'standard',
      automationPriority: 5,
      diagnosticDepthPriority: 3,
      creativeControlPriority: 2,
    },
  },
  {
    id: 'multi-creator',
    label: 'Çoklu Platform Üretici',
    tagline: 'YouTube + TikTok + Reels, kodsuz kurgu ve tutma odaklı',
    input: {
      scenarioName: 'Çoklu Kanal Eğitim & İnceleme Stüdyosu',
      scenarioBrief:
        'YouTube uzun form, YouTube Shorts ve TikTok için kamera önü içerik çekiyorum. Kodsuz arayüzle yayınlamadan önce saniye bazlı retention düşüşlerini görüp kurgumu düzeltmek istiyorum.',
      monthlyVideos: 12,
      monthlyBudgetUsd: 60,
      weeklyHoursAvailable: 14,
      channels: ['YouTube Uzun Form', 'YouTube Shorts', 'TikTok', 'Instagram Reels'],
      hasTechnicalSetup: false,
      hasClaudeMax: false,
      pulseDepth: 'high',
      automationPriority: 2,
      diagnosticDepthPriority: 5,
      creativeControlPriority: 5,
    },
  },
  {
    id: 'hybrid-agency',
    label: 'Hibrit Büyüme Stüdyosu',
    tagline: 'Hem hacimli Reels hem amiral gemisi YouTube kampanyaları',
    input: {
      scenarioName: 'Hibrit Marka & Performans Ekibi',
      scenarioBrief:
        'Bir yandan Instagram Reels üzerinde haftalık yüksek hacimli otomasyon yürütüyor, diğer yandan aylık lansman ve YouTube videolarımızı yayın öncesi detaylı retention testinden geçiriyoruz.',
      monthlyVideos: 24,
      monthlyBudgetUsd: 260,
      weeklyHoursAvailable: 12,
      channels: ['Instagram Reels', 'TikTok', 'YouTube Shorts'],
      hasTechnicalSetup: true,
      hasClaudeMax: false,
      pulseDepth: 'high',
      automationPriority: 4,
      diagnosticDepthPriority: 4,
      creativeControlPriority: 3,
    },
  },
];

const BRIEF_SIGNAL_RULES: Array<{
  keywords: string[];
  label: string;
  favors: 'getripping' | 'pulseboost';
  weight: number;
}> = [
  {
    keywords: ['trial reels', 'trial', 'karusel', 'carousel'],
    label: 'Trial Reels / Karusel döngüsü vurgusu',
    favors: 'getripping',
    weight: 8,
  },
  {
    keywords: ['otomatik', 'otomasyon', 'otonom', 'günlük', 'hacim', 'seri üretim'],
    label: 'Yüksek hacimli otonom üretim ihtiyacı',
    favors: 'getripping',
    weight: 7,
  },
  {
    keywords: ['claude', 'terminal', 'remotion', 'cli', 'kod', 'saas', 'yazılım'],
    label: 'Geliştirici / SaaS odaklı iş akışı',
    favors: 'getripping',
    weight: 6,
  },
  {
    keywords: ['youtube', 'uzun video', 'uzun form', 'tiktok', 'shorts'],
    label: 'YouTube / TikTok çoklu platform gereksinimi',
    favors: 'pulseboost',
    weight: 8,
  },
  {
    keywords: ['retention', 'tutma', 'düşüş', 'teşhis', 'analiz', 'yayın öncesi', 'senaryo reviz'],
    label: 'Yayın öncesi izleyici tutma teşhisi',
    favors: 'pulseboost',
    weight: 7,
  },
  {
    keywords: ['kodsuz', 'kamera önü', 'vlog', 'kurgu', 'editoryal', 'kişisel marka'],
    label: 'Kodsuz ve yaratıcı kurgu kontrolü',
    favors: 'pulseboost',
    weight: 6,
  },
];

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function extractBriefSignals(brief: string): BriefSignal[] {
  const normalized = brief.trim().toLocaleLowerCase('tr-TR');
  if (!normalized) {
    return [];
  }

  const found: BriefSignal[] = [];
  for (const rule of BRIEF_SIGNAL_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      found.push({
        label: rule.label,
        favors: rule.favors,
        weight: rule.weight,
      });
    }
  }
  return found;
}

export function validateScenarioInput(
  input: CustomScenarioInput
): ScenarioValidationResult {
  if (!input.scenarioName.trim()) {
    return {
      valid: false,
      error: 'Senaryoyu kaydetmek için kısa bir senaryo adı girin.',
    };
  }
  if (!input.channels || input.channels.length === 0) {
    return {
      valid: false,
      error: 'En az bir hedef yayın kanalı seçilmelidir.',
    };
  }
  return { valid: true };
}

export function simulateCustomScenario(
  input: CustomScenarioInput
): ScenarioSimulationResult {
  const safeVideos = Math.max(1, Math.min(120, Math.round(input.monthlyVideos || 1)));
  const safeBudget = Math.max(0, Math.min(2000, Math.round(input.monthlyBudgetUsd || 0)));
  const safeWeeklyHours = Math.max(1, Math.min(60, Number(input.weeklyHoursAvailable || 1)));
  const monthlyAvailableHours = Number((safeWeeklyHours * 4.3).toFixed(1));
  const channels = input.channels.length > 0 ? input.channels : (['Instagram Reels'] as ScenarioChannel[]);

  const estimate = computeOperationalEstimate({
    monthlyVideos: safeVideos,
    hasClaudeMax: input.hasClaudeMax,
    pulseDepth: input.pulseDepth,
  });

  const briefSignals = extractBriefSignals(input.scenarioBrief);
  const briefRippingBonus = briefSignals
    .filter((s) => s.favors === 'getripping')
    .reduce((acc, s) => acc + s.weight, 0);
  const briefPulseBonus = briefSignals
    .filter((s) => s.favors === 'pulseboost')
    .reduce((acc, s) => acc + s.weight, 0);

  // Dimension 1: Automation & Volume
  const volumeFactor = Math.min(1, safeVideos / 30);
  const autoRipping = clampScore(
    35 + input.automationPriority * 10 + volumeFactor * 18 + Math.min(10, briefRippingBonus * 0.5)
  );
  const autoPulse = clampScore(
    80 - input.automationPriority * 8 - volumeFactor * 16 + input.creativeControlPriority * 4
  );

  // Dimension 2: Channel & Format Coverage
  const hasInstagram = channels.includes('Instagram Reels');
  const hasNonInstagram = channels.some((c) => c !== 'Instagram Reels');
  const hasLongForm = channels.includes('YouTube Uzun Form');
  const channelRipping = clampScore(
    (hasInstagram ? 86 : 24) - (hasNonInstagram ? 26 : 0) - (hasLongForm ? 22 : 0)
  );
  const channelPulse = clampScore(
    74 + (hasNonInstagram ? 16 : 0) + (hasLongForm ? 10 : 0)
  );

  // Dimension 3: Budget Efficiency
  const pulseMidUsd = Math.round(
    (estimate.pulseboostEstimatedUsdMin + estimate.pulseboostEstimatedUsdMax) / 2
  );
  const rippingBudgetRatio = safeBudget / Math.max(1, estimate.getrippingTotalUsd);
  const pulseBudgetRatio = safeBudget / Math.max(1, pulseMidUsd);
  const budgetRipping = clampScore(
    rippingBudgetRatio >= 1.15
      ? 86
      : rippingBudgetRatio >= 0.9
      ? 68
      : rippingBudgetRatio >= 0.6
      ? 42
      : 20
  );
  const budgetPulse = clampScore(
    pulseBudgetRatio >= 1.3
      ? 92
      : pulseBudgetRatio >= 1
      ? 80
      : pulseBudgetRatio >= 0.7
      ? 56
      : 32
  );

  // Dimension 4: Time & Capacity Efficiency
  const rippingTimeOk = estimate.getrippingManualHours <= monthlyAvailableHours;
  const pulseTimeOk = estimate.pulseboostManualHours <= monthlyAvailableHours;
  const timeRipping = clampScore(
    rippingTimeOk
      ? 92 - Math.min(20, (estimate.getrippingManualHours / monthlyAvailableHours) * 18)
      : Math.max(28, 70 - (estimate.getrippingManualHours - monthlyAvailableHours) * 1.4)
  );
  const timePulse = clampScore(
    pulseTimeOk
      ? 84 - Math.min(24, (estimate.pulseboostManualHours / monthlyAvailableHours) * 22)
      : Math.max(18, 56 - (estimate.pulseboostManualHours - monthlyAvailableHours) * 1.2)
  );

  // Dimension 5: Technical Onboarding Fit
  const techRipping = clampScore(
    input.hasTechnicalSetup ? (input.hasClaudeMax ? 94 : 80) : 26
  );
  const techPulse = clampScore(input.hasTechnicalSetup ? 84 : 96);

  // Dimension 6: Diagnostic Depth & Creative Control
  const craftRipping = clampScore(
    44 + input.diagnosticDepthPriority * 5 - input.creativeControlPriority * 4 + 14
  );
  const craftPulse = clampScore(
    42 +
      input.diagnosticDepthPriority * 7 +
      input.creativeControlPriority * 5 +
      Math.min(10, briefPulseBonus * 0.4)
  );

  const makeEdge = (g: number, p: number): 'getripping' | 'pulseboost' | 'tie' => {
    if (Math.abs(g - p) <= 5) return 'tie';
    return g > p ? 'getripping' : 'pulseboost';
  };

  const dimensions: SimulationDimension[] = [
    {
      id: 'automation',
      label: 'Üretim Otomasyonu & Hacim',
      getripping: autoRipping,
      pulseboost: autoPulse,
      edge: makeEdge(autoRipping, autoPulse),
      note:
        autoRipping > autoPulse
          ? `Aylık ${safeVideos} video hedefinde otonom üretim hattı belirgin hız kazandırır.`
          : 'Düşük hacim ve yüksek yaratıcı kontrol, manuel kurgu destekli teşhisi öne çıkarır.',
    },
    {
      id: 'channels',
      label: 'Kanal & Format Kapsamı',
      getripping: channelRipping,
      pulseboost: channelPulse,
      edge: makeEdge(channelRipping, channelPulse),
      note: hasNonInstagram
        ? `${channels.length} farklı kanal (${channels.join(', ')}) çoklu platform kural motoru gerektirir.`
        : 'Tek odak Instagram Reels olduğunda Trial Reels ve karusel akışı doğrudan eşleşir.',
    },
    {
      id: 'budget',
      label: 'Bütçe Verimliliği',
      getripping: budgetRipping,
      pulseboost: budgetPulse,
      edge: makeEdge(budgetRipping, budgetPulse),
      note: `Aylık $${safeBudget} bütçeye karşı Getripping ~$${estimate.getrippingTotalUsd}, PulseBoost ~$${estimate.pulseboostEstimatedUsdMin}–$${estimate.pulseboostEstimatedUsdMax} bandındadır.`,
    },
    {
      id: 'time',
      label: 'Zaman Kapasitesi Uyumu',
      getripping: timeRipping,
      pulseboost: timePulse,
      edge: makeEdge(timeRipping, timePulse),
      note: `Aylık ~${monthlyAvailableHours} saat kapasiteye karşı Getripping ~${estimate.getrippingManualHours}s, PulseBoost ~${estimate.pulseboostManualHours}s iş yükü doğurur.`,
    },
    {
      id: 'tech',
      label: 'Teknik Kurulum Uyumu',
      getripping: techRipping,
      pulseboost: techPulse,
      edge: makeEdge(techRipping, techPulse),
      note: input.hasTechnicalSetup
        ? 'Terminal / Claude Code yetkinliği Getripping kurulum engelini ortadan kaldırır.'
        : 'Kodsuz kullanım tercihi, tarayıcıdan anında çalışan PulseBoost’u öne çıkarır.',
    },
    {
      id: 'craft',
      label: 'Teşhis Derinliği & Kurgu Kontrolü',
      getripping: craftRipping,
      pulseboost: craftPulse,
      edge: makeEdge(craftRipping, craftPulse),
      note:
        craftPulse > craftRipping
          ? 'Saniye bazlı izleyici tutma teşhisi ve editoryal kontrol önceliği yüksek.'
          : 'Virality Brain ön kontrolü, hızlı üretim hattı için yeterli kalite eşiği sunar.',
    },
  ];

  // Weighted composite scores (0..100)
  const rawRipping =
    autoRipping * 0.24 +
    channelRipping * 0.2 +
    budgetRipping * 0.14 +
    timeRipping * 0.16 +
    techRipping * 0.16 +
    craftRipping * 0.1 +
    Math.min(8, briefRippingBonus * 0.35);

  const rawPulse =
    autoPulse * 0.14 +
    channelPulse * 0.22 +
    budgetPulse * 0.16 +
    timePulse * 0.12 +
    techPulse * 0.14 +
    craftPulse * 0.22 +
    Math.min(8, briefPulseBonus * 0.35);

  const getrippingScore = clampScore(rawRipping);
  const pulseboostScore = clampScore(rawPulse);

  const scoreSum = Math.max(1, getrippingScore + pulseboostScore);
  const getrippingFitPct = Math.round((getrippingScore / scoreSum) * 100);
  const pulseboostFitPct = 100 - getrippingFitPct;
  const delta = Math.abs(getrippingFitPct - pulseboostFitPct);

  const bothStrongPriorities =
    input.automationPriority >= 4 &&
    input.diagnosticDepthPriority >= 4 &&
    input.hasTechnicalSetup &&
    hasInstagram &&
    hasNonInstagram;

  let winner: RecommendationTarget;
  if (delta <= 8 || (bothStrongPriorities && delta <= 14)) {
    winner = 'hybrid';
  } else if (getrippingFitPct > pulseboostFitPct) {
    winner = 'getripping';
  } else {
    winner = 'pulseboost';
  }

  const confidenceLabel: ScenarioSimulationResult['confidenceLabel'] =
    winner === 'hybrid'
      ? 'Yakın / Hibrit Denge'
      : delta >= 20
      ? 'Yüksek Güven'
      : 'Belirgin Üstünlük';

  const rippingBudgetFit: PlatformProjection['budgetFit'] =
    safeBudget >= estimate.getrippingTotalUsd
      ? 'ok'
      : safeBudget >= estimate.getrippingTotalUsd * 0.8
      ? 'stretch'
      : 'over';

  const pulseBudgetFit: PlatformProjection['budgetFit'] =
    safeBudget >= estimate.pulseboostEstimatedUsdMax
      ? 'ok'
      : safeBudget >= estimate.pulseboostEstimatedUsdMin
      ? 'stretch'
      : 'over';

  const projections = {
    getripping: {
      monthlyCostLabel: `$${estimate.getrippingTotalUsd}/ay`,
      monthlyCostMidUsd: estimate.getrippingTotalUsd,
      quarterlyCostUsd: estimate.getrippingTotalUsd * 3,
      monthlyHours: estimate.getrippingManualHours,
      quarterlyHours: Number((estimate.getrippingManualHours * 3).toFixed(1)),
      budgetFit: rippingBudgetFit,
      hoursFit: rippingTimeOk ? ('ok' as const) : ('tight' as const),
      extraMetricLabel: input.hasClaudeMax
        ? 'Claude Max mevcut ($0 ek token)'
        : 'Claude Max ek maliyeti dahil (+$100/ay)',
    },
    pulseboost: {
      monthlyCostLabel: `$${estimate.pulseboostEstimatedUsdMin}–$${estimate.pulseboostEstimatedUsdMax}/ay`,
      monthlyCostMidUsd: pulseMidUsd,
      quarterlyCostUsd: pulseMidUsd * 3,
      monthlyHours: estimate.pulseboostManualHours,
      quarterlyHours: Number((estimate.pulseboostManualHours * 3).toFixed(1)),
      budgetFit: pulseBudgetFit,
      hoursFit: pulseTimeOk ? ('ok' as const) : ('tight' as const),
      extraMetricLabel: `Tahmini ~${estimate.pulseboostEstimatedCredits} kredi/ay (${input.pulseDepth})`,
    },
  };

  let title = '';
  let summary = '';
  let actionSteps: string[] = [];
  let watchOut = '';

  const scenarioTag = input.scenarioName.trim() || 'Girilen Senaryo';

  if (winner === 'hybrid') {
    title = 'Hibrit Öneri: Getripping + PulseBoost AI Birlikte';
    summary = `"${scenarioTag}" senaryosunda iki araç birbirine çok yakın skor üretti (Getripping ${getrippingScore}/100 · PulseBoost ${pulseboostScore}/100). Günlük Instagram Reels hacmini Getripping ile otonomlaştırıp, kritik YouTube/TikTok veya lansman videolarını PulseBoost teşhisinden geçirmek en dengeli getiriyi verir.`;
    actionSteps = [
      `Instagram Reels için aylık ${Math.max(4, Math.round(safeVideos * 0.6))} kısa videoyu Getripping + Trial Reels kuyruğuna aktarın.`,
      `Öncelikli ${Math.max(2, Math.round(safeVideos * 0.4))} videoyu yayınlamadan önce PulseBoost (${input.pulseDepth}) ile saniye bazlı düşüş testinden geçirin.`,
      'İki platformda kazanan açılış kancalarını ortak bir kanca kütüphanesinde toplayarak bir sonraki aya besleyin.',
    ];
    watchOut =
      safeBudget < estimate.getrippingTotalUsd + estimate.pulseboostEstimatedUsdMin
        ? `Aylık $${safeBudget} bütçeniz iki aracın birleşik maliyetinin ($${estimate.getrippingTotalUsd + estimate.pulseboostEstimatedUsdMin}+) altında kalıyor; ilk 30 günde önce ana darboğazınızı çözen tek araçla başlayın.`
        : 'İki aracı aynı anda çalıştırırken PulseBoost kredilerinin devretmediğini unutmayın; yalnızca kritik videolarda yüksek derinlik seçin.';
  } else if (winner === 'getripping') {
    title = 'En Uygun Platform: Getripping (Otonom Reels Hattı)';
    summary = `"${scenarioTag}" senaryosunda aylık ${safeVideos} video hacmi ve haftalık ${safeWeeklyHours} saatlik zaman sınırınız, Getripping’in otonom üretim + Virality Brain + Trial Reels mimarisini belirgin biçimde öne çıkarıyor (${getrippingScore}/100).`;
    actionSteps = [
      'Rakip kanca madenciliğiyle nişinizdeki en yüksek tutmalı 10 açılış kalıbını çıkarıp şablonlayın.',
      `Haftalık ${Math.max(2, Math.round(safeVideos / 4))} dikey 9:16 videoyu programatik render + Virality Brain ön kontrolüyle üretin.`,
      'Videoları doğrudan ana akış yerine Trial Reels kuyruğundan geçirip yalnızca kazananları öne çıkarın.',
    ];
    watchOut = !input.hasTechnicalSetup
      ? 'Teknik kurulum seçeneğini işaretlemediniz: Getripping yerel Claude Code ve terminal akışı gerektirdiği için kurulum aşamasında geliştirici desteği gerekebilir.'
      : rippingBudgetFit === 'over'
      ? `Aylık $${safeBudget} bütçeniz Getripping toplam maliyetinin ($${estimate.getrippingTotalUsd}/ay) altında; mevcut Claude Max planınız yoksa bütçeyi revize etmeniz gerekir.`
      : 'Otomasyon hızı arttıkça yapay tonlu ("AI-tell") senaryo riski büyür; Virality Brain yamalarını yayın öncesi mutlaka uygulayın.';
  } else {
    title = 'En Uygun Platform: PulseBoost AI (Yayın Öncesi Teşhis)';
    summary = `"${scenarioTag}" senaryosunda seçili kanallar (${channels.join(', ')}), kodsuz çalışma rahatlığı ve yayın öncesi tutma teşhisi önceliği PulseBoost AI’ı en verimli seçenek haline getiriyor (${pulseboostScore}/100).`;
    actionSteps = [
      `Aylık ${safeVideos} videoluk planınız için ~${estimate.pulseboostEstimatedCredits} kredilik (${input.pulseDepth}) katmanı seçip ilk taslağı yükleyin.`,
      'Saniye bazlı izleyici düşüş eğrisindeki ilk 3 saniye ve orta bölüm kopmalarını kurgu yazılımınızda temizleyin.',
      'Rapor bulgularını tek tıkla Content Studio’ya aktararak bir sonraki çekim için revize kanca ve senaryo çıkarın.',
    ];
    watchOut = !pulseTimeOk
      ? `Haftalık ${safeWeeklyHours} saatlik kapasiteniz, ${safeVideos} videonun manuel çekim/kurgu yükü (~${estimate.pulseboostManualHours} saat/ay) için dar kalıyor; video sayısını azaltın veya kurgu desteği planlayın.`
      : 'PulseBoost aylık kredileri sonraki aya devretmez; rutin videolarda Standard, amiral gemisi yayınlarda High/Legendary derinlik kullanarak kredi israfını önleyin.';
  }

  return {
    winner,
    title,
    confidenceLabel,
    getrippingScore,
    pulseboostScore,
    getrippingFitPct,
    pulseboostFitPct,
    summary,
    detectedSignals: briefSignals,
    dimensions,
    projections,
    actionSteps,
    watchOut,
  };
}
