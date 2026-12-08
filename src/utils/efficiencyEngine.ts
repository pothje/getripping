import type {
  AutopilotRunResult,
  BrandDnaProfile,
  ContentSprintPlan,
  PulseAnalysisReport,
  SprintDayStatus,
} from '../types/studio';
import { generateSrtFromScenes } from './growthOsLogic';

export const DEFAULT_BRAND_PROFILES: BrandDnaProfile[] = [
  {
    id: 'brand-saas',
    name: 'MetricFlow SaaS',
    productName: 'MetricFlow',
    niche: 'SaaS, Yapay Zekâ Araçları ve Dijital Ürün Büyümesi',
    targetAudience: 'SaaS kurucuları, büyüme ekipleri ve bağımsız yazılım geliştiricileri',
    brandTone: 'Keskin, kanıta dayalı, dolgusuz ve yüksek tempolu',
    coreOffer: 'Ücretsiz 7 günlük deneme ve 10 dakikalık büyüme teşhis oturumu',
    forbiddenCliches: 'Merhaba arkadaşlar, bugün sizlere, videomu beğenmeyi unutmayın',
    primaryPlatform: 'Instagram Reels',
  },
  {
    id: 'brand-dtc',
    name: 'Nora Botanik (E-Ticaret)',
    productName: 'Nora Botanik Cilt Bakım Serisi',
    niche: 'Temiz İçerikli Kozmetik ve DTC E-Ticaret',
    targetAudience: '24-40 yaş arası içerik bilinci yüksek online alışveriş kullanıcıları',
    brandTone: 'Samimi, bilimsel kanıtlı, sade ve güven verici',
    coreOffer: 'İlk siparişte %15 indirim ve 30 gün koşulsuz iade garantisi',
    forbiddenCliches: 'Mucize ürün, herkese merhaba, link biyografide',
    primaryPlatform: 'TikTok',
  },
  {
    id: 'brand-agency',
    name: 'Kinetik Büyüme Ajansı',
    productName: 'Kinetik Kısa Video Sistemi',
    niche: 'B2B Performans Pazarlama ve İçerik Ajansı',
    targetAudience: 'E-ticaret markaları, B2B yöneticileri ve kurucu ortaklar',
    brandTone: 'Otoriter, şeffaf rakamlı, doğrudan sonuca odaklı',
    coreOffer: 'Markanıza özel ücretsiz 3 videoluk kanca ve tutma denetimi',
    forbiddenCliches: 'Sırrını açıklıyorum, inanılmaz sonuçlar, mutlaka izleyin',
    primaryPlatform: 'YouTube Shorts',
  },
];

export function escapeCsvCell(value: string): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (str.includes(',') || str.includes('"') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSprintCsv(plan: ContentSprintPlan): string {
  const headers = [
    'Gun',
    'Yayin_Saati',
    'Icerik_Sutunu',
    'Durum',
    'Tahmini_Skor',
    'Acilis_Kancasi',
    'Video_Basligi',
    'Instagram_Aciklama',
    'TikTok_Aciklama',
    'YouTube_Shorts',
    'X_Gonderisi',
    'LinkedIn_Gonderisi',
  ];

  const rows = plan.days.map((day) =>
    [
      day.dayLabel,
      day.publishSlot,
      day.contentPillar,
      day.status,
      String(day.predictedScore),
      day.hookLine,
      day.composition.title,
      day.captions.instagram,
      day.captions.tiktok,
      day.captions.youtube,
      day.captions.x,
      day.captions.linkedin,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // Prefix UTF-8 BOM so Excel opens Turkish characters cleanly
  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
}

export function buildSprintMasterSrt(plan: ContentSprintPlan): string {
  return plan.days
    .map((day) => {
      const srt = generateSrtFromScenes(day.composition.scenes);
      return `=== ${day.dayLabel.toUpperCase()} | ${day.publishSlot} | ${day.composition.title} ===\n\n${srt}`;
    })
    .join('\n\n\n');
}

export function buildSprintPlaybookMarkdown(plan: ContentSprintPlan): string {
  const lines: string[] = [
    `# 7 Günlük Otonom İçerik Fabrikası — ${plan.brandName}`,
    '',
    `- **Niş:** ${plan.niche}`,
    `- **Ana Platform:** ${plan.platform}`,
    `- **Oluşturulma:** ${plan.createdAt.slice(0, 10)}`,
    `- **Toplam Video:** ${plan.days.length} tam 5 sahnelik senaryo + ${plan.days.length * 5} platform metni`,
    '',
    '---',
    '',
  ];

  for (const day of plan.days) {
    lines.push(
      `## ${day.dayLabel} (${day.publishSlot}) — ${day.contentPillar} · Skor: ${day.predictedScore}/100`
    );
    lines.push('');
    lines.push(`**Başlık:** ${day.composition.title}`);
    lines.push(`**Açılış Kancası:** “${day.hookLine}”`);
    lines.push('');
    lines.push('### Sahneler');
    for (const s of day.composition.scenes) {
      lines.push(
        `- **Sahne ${s.order} (${s.durationSec}s · ${s.role}):** ${s.headline} — *Seslendirme:* ${s.voiceover}`
      );
    }
    lines.push('');
    lines.push('### 5 Platform Yayın Metinleri');
    lines.push(`- **Instagram Reels:** ${day.captions.instagram}`);
    lines.push(`- **TikTok:** ${day.captions.tiktok}`);
    lines.push(`- **YouTube Shorts:** ${day.captions.youtube}`);
    lines.push(`- **X / Twitter:** ${day.captions.x}`);
    lines.push(`- **LinkedIn:** ${day.captions.linkedin}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function cycleSprintDayStatus(current: SprintDayStatus): SprintDayStatus {
  if (current === 'taslak') return 'onaylandi';
  if (current === 'onaylandi') return 'hazir';
  return 'taslak';
}

export interface EfficiencyMetricsSummary {
  totalAssetsProduced: number;
  estimatedHoursSaved: number;
  readySprintDays: number;
  totalSprintDays: number;
  cacheHitsCount: number;
}

export function computeEfficiencyMetrics(params: {
  reports: PulseAnalysisReport[];
  sprintPlan: ContentSprintPlan | null;
  autopilotRuns: AutopilotRunResult[];
  cacheHitsCount: number;
}): EfficiencyMetricsSummary {
  const sprintDays = params.sprintPlan?.days ?? [];
  const sprintAssets = sprintDays.length * 6; // 1 video + 5 platform assets per day
  const autopilotAssets = params.autopilotRuns.length * 6;
  const totalAssetsProduced = params.reports.length + sprintAssets + autopilotAssets;

  // Conservative estimate: 1.5h saved per full sprint day, 1.2h per autopilot run, 0.4h per diagnosis
  const rawHours =
    sprintDays.length * 1.5 +
    params.autopilotRuns.length * 1.2 +
    params.reports.length * 0.4 +
    params.cacheHitsCount * 0.1;

  const readySprintDays = sprintDays.filter((d) => d.status === 'hazir').length;

  return {
    totalAssetsProduced,
    estimatedHoursSaved: Math.round(rawHours * 10) / 10,
    readySprintDays,
    totalSprintDays: sprintDays.length,
    cacheHitsCount: params.cacheHitsCount,
  };
}

export interface CommandPaletteAction {
  id: string;
  label: string;
  category: 'Modül' | 'Otomasyon' | 'Marka DNA' | 'Dışa Aktar';
  description: string;
  keywords: string;
  shortcut?: string;
}

export function filterCommandPaletteActions<T extends CommandPaletteAction>(
  actions: T[],
  query: string
): T[] {
  const q = query.trim().toLocaleLowerCase('tr-TR');
  if (!q) return actions;
  return actions.filter((item) => {
    const haystack = `${item.label} ${item.category} ${item.description} ${item.keywords}`.toLocaleLowerCase(
      'tr-TR'
    );
    return haystack.includes(q);
  });
}
