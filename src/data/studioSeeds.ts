import type {
  MinedHookPattern,
  ReelComposition,
  TrackedCreator,
  TrialReelExperiment,
} from '../types/studio';

export const DEFAULT_TRACKED_CREATORS: TrackedCreator[] = [
  {
    id: 'cr-1',
    handle: '@saasgrowthlab',
    niche: 'SaaS & Büyüme',
    avgViews: '240B',
    topFormat: 'Ekran kaydı + karşıt görüşlü 2 sn kanca',
  },
  {
    id: 'cr-2',
    handle: '@kurucunotlari',
    niche: 'Bağımsız Geliştirici',
    avgViews: '118B',
    topFormat: 'Metrik kırılımı + hızlı kesme hikâye',
  },
  {
    id: 'cr-3',
    handle: '@kurgustudyosu',
    niche: 'Video Stratejisi',
    avgViews: '390B',
    topFormat: 'Öncesi / Sonrası kurgu karşılaştırması',
  },
];

export const INITIAL_MINED_HOOKS: MinedHookPattern[] = [
  {
    id: 'hk-1',
    hookTemplate:
      'Her gün Reels paylaşıp 400 izlenmede takılmanın sebebi algoritmalar değil, ilk 1.8 saniye.',
    psychologicalTrigger: 'Hatalı İnanç Kırma (Contrarian)',
    sourceHandle: '@saasgrowthlab',
    estimatedHoldRate: '%79',
    whyItWorks:
      'İzleyicinin suçu dışarıda aramasını bozar ve hemen somut bir zaman metriği (1.8 sn) verir.',
  },
  {
    id: 'hk-2',
    hookTemplate:
      'Aylık 4.000$ ajans bütçesini iptal edip 5 aşamalı otonom video hattına geçtik — işte sonuç.',
    psychologicalTrigger: 'Somut Rakam + Merak Boşluğu',
    sourceHandle: '@kurucunotlari',
    estimatedHoldRate: '%82',
    whyItWorks:
      'Net maliyet karşılaştırması SaaS kurucularının anında durup kaydetmesini tetikler.',
  },
];

export const INITIAL_REEL_COMPOSITION: ReelComposition = {
  id: 'reel-seed-1',
  createdAt: '2026-12-05T10:00:00.000Z',
  productName: 'MetricFlow SaaS',
  targetAudience: 'SaaS kurucuları ve büyüme pazarlamacıları',
  brandTone: 'Net, veriye dayalı ve hızlı',
  title: 'Reels 3 Saniye Tutma Sistemi',
  hookUsed:
    'Her gün Reels paylaşıp 400 izlenmede takılmanın sebebi algoritmalar değil, ilk 1.8 saniye.',
  themeStyle: 'studio-dark',
  scenes: [
    {
      id: 'scene-1',
      order: 1,
      durationSec: 4,
      role: 'hook',
      headline: '400 izlenmede takılmanın tek sebebi ilk 1.8 saniye',
      caption: 'Algoritmayı suçlamadan önce açılış karesine bak.',
      voiceover:
        'Her gün Reels paylaşıp 400 izlenmede takılıyorsan sorun algoritma değil, ilk bir nokta sekiz saniye.',
      visualDirection: 'Hızlı tipografi girişi + yüksek kontrast başlık',
      accentColor: '#1E3A8A',
    },
    {
      id: 'scene-2',
      order: 2,
      durationSec: 5,
      role: 'problem',
      headline: 'İzleyici merhaba dediğin anda kaydırıyor',
      caption: 'Giriş selamları tutma eğrisini %40 aşağı çeker.',
      voiceover:
        'Videoya herkese merhaba diyerek girdiğinde izleyicinin yüzde kırkı daha konuyu duymadan ekranı kaydırıyor.',
      visualDirection: 'Düşüş çizgisi vurgusu + sert kesme',
      accentColor: '#9A3412',
    },
    {
      id: 'scene-3',
      order: 3,
      durationSec: 6,
      role: 'proof',
      headline: 'Yayın öncesi teşhis + Trial Reels testi',
      caption: 'Önce düşüş saniyesini bul, sonra takipçi dışına test et.',
      voiceover:
        'Biz her taslağı yayından önce saniye saniye taratıp ölü bölgeleri kesiyor, ardından sadece takipçi olmayanlara Trial Reels ile test ediyoruz.',
      visualDirection: 'İki aşamalı şema geçişi',
      accentColor: '#0F5132',
    },
    {
      id: 'scene-4',
      order: 4,
      durationSec: 5,
      role: 'payoff',
      headline: 'Ortalama izlenme süresi 2.4 kat arttı',
      caption: 'Aynı içerik fikri, sıfır gereksiz dolgu.',
      voiceover:
        'Aynı çekimle gereksiz beş saniyeyi çıkardığımızda ortalama izlenme süresi iki nokta dört kat yükseldi.',
      visualDirection: 'Büyük tabular metrik vurgusu',
      accentColor: '#1E3A8A',
    },
    {
      id: 'scene-5',
      order: 5,
      durationSec: 4,
      role: 'cta',
      headline: 'Bu kontrol listesini kaydet',
      caption: 'Bir sonraki çekimden önce 30 saniyede uygula.',
      voiceover:
        'Bir sonraki videonu yayınlamadan önce bu üç kuralı uygulamak için videoyu şimdi kaydet.',
      visualDirection: 'Döngüsel kapanış (loop transition)',
      accentColor: '#0F5132',
    },
  ],
};

export const INITIAL_TRIAL_REELS: TrialReelExperiment[] = [
  {
    id: 'tr-seed-1',
    compositionId: 'reel-seed-1',
    title: 'Reels 3 Saniye Tutma Sistemi (Kanca A)',
    hookUsed: '400 izlenmede takılmanın tek sebebi ilk 1.8 saniye',
    viralityScore: 84,
    publishedAt: '2026-12-04T15:20:00.000Z',
    nonFollowerViews: 5840,
    holdRate3sPct: 76,
    saves: 194,
    shares: 112,
    status: 'promoted',
    recommendationNote:
      '3 sn tutma ve kaydetme/paylaşım oranı eşiği geçti. Ana akışa terfi ve karusel geri dönüşümü için uygun.',
  },
];

export const PULSE_DEMO_PRESET = {
  title: 'SaaS Kurucuları İçin 45 Saniyede İlk 100 Kullanıcı',
  platform: 'Instagram Reels' as const,
  category: 'SaaS / Ürün Demosu' as const,
  durationSec: 45,
  notes:
    '00:00-00:05: Herkese merhaba arkadaşlar bugün yeni uygulamamızın nasıl büyüdüğünü anlatacağım. 00:05-00:18: Öncelikle ürünümüzü geçen ay yayına aldık ve birkaç farklı reklam denedik ama beklediğimiz sonuç gelmedi. 00:18-00:34: Sonra kısa Reels videolarına geçtik, ürün ekranını direkt 2. saniyede gösterdik ve 12 günde 114 organik kayıt aldık. 00:34-00:45: Siz de denemek isterseniz profilimizdeki linke bakabilirsiniz, görüşürüz.',
};
