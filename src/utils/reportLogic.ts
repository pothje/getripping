import type {
  ComparisonCategory,
  ComparisonRow,
  PlatformProfile,
  PulseDepth,
} from '../data/reportData';

export interface EstimatorInput {
  monthlyVideos: number;
  hasClaudeMax: boolean;
  pulseDepth: PulseDepth;
}

export interface EstimatorOutput {
  getrippingSubscriptionUsd: number;
  claudeExtraUsd: number;
  getrippingTotalUsd: number;
  getrippingManualHours: number;
  pulseboostEstimatedCredits: number;
  pulseboostEstimatedUsdMin: number;
  pulseboostEstimatedUsdMax: number;
  pulseboostManualHours: number;
  costDeltaNote: string;
}

export type GoalChoice = 'automate' | 'optimize' | 'both';
export type PlatformChoice = 'instagram_only' | 'multi_platform';
export type TechChoice = 'developer' | 'no_code';
export type StyleChoice = 'saas_volume' | 'creator_craft';

export interface DecisionProfile {
  goal: GoalChoice;
  platforms: PlatformChoice;
  techComfort: TechChoice;
  contentStyle: StyleChoice;
}

export type RecommendationTarget = 'getripping' | 'pulseboost' | 'hybrid';

export interface RecommendationResult {
  target: RecommendationTarget;
  title: string;
  getrippingFitPct: number;
  pulseboostFitPct: number;
  rationale: string;
  actionSteps: string[];
  watchOut: string;
}

export function filterComparisonRows(
  rows: ComparisonRow[],
  category: ComparisonCategory,
  query: string
): ComparisonRow[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR');

  return rows.filter((row) => {
    const matchesCategory = category === 'Tümü' || row.category === category;
    if (!matchesCategory) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      row.dimension,
      row.category,
      row.getripping,
      row.pulseboost,
      row.architecturalNote,
    ]
      .join(' ')
      .toLocaleLowerCase('tr-TR');

    return haystack.includes(normalizedQuery);
  });
}

export function computeOperationalEstimate(input: EstimatorInput): EstimatorOutput {
  const videos = Math.max(1, Math.min(120, Math.round(input.monthlyVideos)));

  const getrippingSubscriptionUsd = 99;
  const claudeExtraUsd = input.hasClaudeMax ? 0 : 100;
  const getrippingTotalUsd = getrippingSubscriptionUsd + claudeExtraUsd;

  // Programmatic pipeline reduces manual editing to review/prompting (~0.35h per short video + 2h monthly setup/tuning)
  const getrippingManualHours = Number((2 + videos * 0.35).toFixed(1));

  // PulseBoost credits scale with selected depth (Standard=1, High=2, Legendary=3 credits/analysis)
  // Average video goes through ~1.3 analysis passes (initial draft + post-fix re-check)
  const depthMultiplier: Record<PulseDepth, number> = {
    standard: 1,
    high: 2,
    legendary: 3,
  };
  const pulseboostEstimatedCredits = Math.ceil(videos * 1.3 * depthMultiplier[input.pulseDepth]);

  // Illustrative monthly tier band based on credit volume (freemium / entry -> pro -> heavy creator)
  let pulseboostEstimatedUsdMin = 0;
  let pulseboostEstimatedUsdMax = 19;
  if (pulseboostEstimatedCredits > 90) {
    pulseboostEstimatedUsdMin = 49;
    pulseboostEstimatedUsdMax = 79;
  } else if (pulseboostEstimatedCredits > 30) {
    pulseboostEstimatedUsdMin = 24;
    pulseboostEstimatedUsdMax = 49;
  } else if (pulseboostEstimatedCredits > 6) {
    pulseboostEstimatedUsdMin = 12;
    pulseboostEstimatedUsdMax = 29;
  }

  // PulseBoost speeds up diagnosis & scripting, but creator still shoots/edits (~1.6h per video)
  const pulseboostManualHours = Number((videos * 1.6).toFixed(1));

  const costDeltaNote =
    getrippingTotalUsd > pulseboostEstimatedUsdMax
      ? `Getripping toplam nakit maliyeti daha yüksek (~$${getrippingTotalUsd}/ay), ancak aylık yaklaşık ${Math.max(
          0,
          Number((pulseboostManualHours - getrippingManualHours).toFixed(1))
        )} saat manuel kurgu süresi tasarrufu sağlar.`
      : `Yüksek kredi hacminde iki aracın aylık abonelik bütçesi birbirine yaklaşır; seçim tamamen "otomasyon mu, kurgu kontrolü mü?" tercihine bağlıdır.`;

  return {
    getrippingSubscriptionUsd,
    claudeExtraUsd,
    getrippingTotalUsd,
    getrippingManualHours,
    pulseboostEstimatedCredits,
    pulseboostEstimatedUsdMin,
    pulseboostEstimatedUsdMax,
    pulseboostManualHours,
    costDeltaNote,
  };
}

export function computeRecommendation(profile: DecisionProfile): RecommendationResult {
  let getrippingScore = 0;
  let pulseboostScore = 0;

  if (profile.goal === 'automate') {
    getrippingScore += 40;
  } else if (profile.goal === 'optimize') {
    pulseboostScore += 40;
  } else {
    getrippingScore += 22;
    pulseboostScore += 22;
  }

  if (profile.platforms === 'instagram_only') {
    getrippingScore += 25;
    pulseboostScore += 10;
  } else {
    pulseboostScore += 30;
    getrippingScore += 5;
  }

  if (profile.techComfort === 'developer') {
    getrippingScore += 20;
    pulseboostScore += 10;
  } else {
    pulseboostScore += 25;
  }

  if (profile.contentStyle === 'saas_volume') {
    getrippingScore += 25;
    pulseboostScore += 10;
  } else {
    pulseboostScore += 25;
    getrippingScore += 5;
  }

  const total = Math.max(1, getrippingScore + pulseboostScore);
  const getrippingFitPct = Math.round((getrippingScore / total) * 100);
  const pulseboostFitPct = 100 - getrippingFitPct;

  const isHybrid =
    profile.goal === 'both' || Math.abs(getrippingFitPct - pulseboostFitPct) <= 14;

  if (isHybrid) {
    return {
      target: 'hybrid',
      title: 'Hibrit Mimari: Getripping + PulseBoost AI Birlikte',
      getrippingFitPct,
      pulseboostFitPct,
      rationale:
        'Profiliniz hem yüksek hacimli Instagram Reels otomasyonundan hem de çoklu platformdaki amiral gemisi videoların derin teşhisinden fayda görüyor. Getripping günlük büyüme motorunu taşırken, PulseBoost AI kritik kampanya ve YouTube/TikTok videolarında ikinci bir teşhis katmanı sunar.',
      actionSteps: [
        'Haftalık düzenli SaaS/ürün Reels akışını Getripping + Trial Reels döngüsüne devredin.',
        'Yüksek bütçeli veya kamera önü ana videoları yayınlamadan önce PulseBoost High Standard / Legendary ile test edin.',
        'PulseBoost Content Studio’da doğrulanan kazanan kancaları Getripping senaryo şablonlarına aktarın.',
      ],
      watchOut:
        'İki abonelik ve Claude Code Max birleştiğinde toplam aylık bütçe yükselir; kredi israfını önlemek için PulseBoost’u yalnızca yüksek öncelikli videolarda kullanın.',
    };
  }

  if (getrippingFitPct > pulseboostFitPct) {
    return {
      target: 'getripping',
      title: 'Önerilen Platform: Getripping (getripping.com)',
      getrippingFitPct,
      pulseboostFitPct,
      rationale:
        'Instagram Reels odaklı, yüksek hacimli ve uçtan uca otomatik üretim ihtiyacınız Getripping’in ajan tabanlı Claude Code + Virality Brain + Trial Reels mimarisiyle birebir örtüşüyor.',
      actionSteps: [
        '7 günlük deneme öncesinde yerel Claude Code ortamınızı ve token bütçenizi hazırlayın.',
        'Nişinizdeki en iyi 10–15 rakip hesabı takip listesine ekleyerek kanca kalıplarını çıkarın.',
        'İlk 10 videoyu doğrudan ana akış yerine Trial Reels üzerinden test edip Virality Brain skorlarıyla kalibre edin.',
      ],
      watchOut:
        'Getripping aboneliğine ek olarak Claude Code kullanım maliyetini bütçenize mutlaka dahil edin ve yapay duran şablonları marka tonunuza göre filtreleyin.',
    };
  }

  return {
    target: 'pulseboost',
    title: 'Önerilen Platform: PulseBoost AI (pulseboost.ai)',
    getrippingFitPct,
    pulseboostFitPct,
    rationale:
      'Kodsuz, hızlı ve çoklu platform (YouTube, TikTok, Reels) destekli bir çalışma biçimi arıyorsunuz. PulseBoost AI, mevcut yaratıcı kontrolünüzü elinizden almadan saniye bazlı düşüşleri teşhis edip izleyici tutmayı artırmanız için en doğru araçtır.',
    actionSteps: [
      'Ücretsiz başlangıç analiziyle son çektiğiniz bir taslak videoyu hedef platform ve kategorisini seçerek test edin.',
      'Raporun işaretlediği ilk 3 saniye kanca ve ölü bölge kesintilerini kurgu yazılımınızda uygulayın.',
      'Bulguları tek tıkla Content Studio’ya göndererek bir sonraki videonun revize senaryosunu oluşturun.',
    ],
    watchOut:
      'Kullanılmayan aylık krediler devretmediği için video yayın sıklığınıza uygun abonelik katmanını seçin; rutin videolarda Standard, amiral gemisi yayınlarda Legendary derinliğini kullanın.',
  };
}

export function generateMarkdownReport(
  platforms: Record<'getripping' | 'pulseboost', PlatformProfile>,
  rows: ComparisonRow[]
): string {
  const lines: string[] = [
    '# Getripping ve PulseBoost AI — Teknik Mimari ve Çalışma Prensipleri Karşılaştırma Raporu',
    '',
    '> Tarih: Aralık 2026 | Konu: Otonom Video Üretim Hattı (Getripping) vs. Yayın Öncesi Teşhis Motoru (PulseBoost AI)',
    '',
    '## 1. Yönetici Özeti',
    '',
    `- **${platforms.getripping.name}** (\`${platforms.getripping.domain}\`): ${platforms.getripping.summary}`,
    `- **${platforms.pulseboost.name}** (\`${platforms.pulseboost.domain}\`): ${platforms.pulseboost.summary}`,
    '',
    '## 2. Nasıl Çalışırlar? Aşama Aşama Mimari',
    '',
    `### ${platforms.getripping.name} (${platforms.getripping.paradigm})`,
    ...platforms.getripping.stages.map(
      (s) => `${s.index}. **${s.title}** — ${s.detail} *(Motor: ${s.engine})*`
    ),
    '',
    `### ${platforms.pulseboost.name} (${platforms.pulseboost.paradigm})`,
    ...platforms.pulseboost.stages.map(
      (s) => `${s.index}. **${s.title}** — ${s.detail} *(Motor: ${s.engine})*`
    ),
    '',
    '## 3. Karşılaştırma Matrisi',
    '',
    '| Boyut | Kategori | Getripping | PulseBoost AI |',
    '| :--- | :--- | :--- | :--- |',
    ...rows.map(
      (r) =>
        `| **${r.dimension}** | ${r.category} | ${r.getripping} | ${r.pulseboost} |`
    ),
    '',
    '## 4. Güçlü Yönler ve Kısıtlar',
    '',
    '### Getripping',
    ...platforms.getripping.coreStrengths.map((item) => `- [+] ${item}`),
    ...platforms.getripping.keyLimitations.map((item) => `- [-] ${item}`),
    '',
    '### PulseBoost AI',
    ...platforms.pulseboost.coreStrengths.map((item) => `- [+] ${item}`),
    ...platforms.pulseboost.keyLimitations.map((item) => `- [-] ${item}`),
    '',
  ];

  return lines.join('\n');
}
