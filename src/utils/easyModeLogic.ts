import type { AutopilotStageEvent, BrandDnaProfile } from '../types/studio';

export type EasyGoal = 'one-video' | 'week-pack' | 'check-video';
export type EasyPlatform = 'Instagram Reels' | 'TikTok' | 'YouTube Shorts';

export interface EasyStarterIdea {
  id: string;
  label: string;
  prompt: string;
}

export const EASY_STARTER_IDEAS: EasyStarterIdea[] = [
  {
    id: 'idea-product',
    label: 'Ürünümü tanıt',
    prompt: 'Ürünümün insanların işini nasıl kolaylaştırdığını 30 saniyede samimi şekilde anlatmak istiyorum.',
  },
  {
    id: 'idea-customers',
    label: 'Yeni müşteri bul',
    prompt: 'Reklam vermeden organik kısa videolarla markama yeni müşteriler kazandırmak istiyorum.',
  },
  {
    id: 'idea-tip',
    label: 'Faydalı ipucu paylaş',
    prompt: 'İzleyicilerin hemen bugün uygulayabileceği 3 pratik ipucu verip videoyu kaydetmelerini istiyorum.',
  },
  {
    id: 'idea-mistake',
    label: 'Sık yapılan hatayı göster',
    prompt: 'İnsanların bu konuda en sık yaptığı pahalı hatayı gösterip doğru yolunu kısaca anlatmak istiyorum.',
  },
];

export const EASY_PLATFORMS: Array<{
  id: EasyPlatform;
  shortLabel: string;
}> = [
  { id: 'Instagram Reels', shortLabel: 'Instagram' },
  { id: 'TikTok', shortLabel: 'TikTok' },
  { id: 'YouTube Shorts', shortLabel: 'YouTube' },
];

/**
 * Converts a single everyday Turkish sentence into a complete BrandDnaProfile
 * so beginners never need to configure 8 marketing fields manually.
 */
export function buildBrandFromSimplePrompt(
  ideaText: string,
  platform: EasyPlatform,
  baseBrand: BrandDnaProfile
): BrandDnaProfile {
  const clean = ideaText.trim();
  if (!clean) {
    return {
      ...baseBrand,
      primaryPlatform: platform,
    };
  }

  const shortTitle =
    clean.length > 42 ? `${clean.slice(0, 42).trim()}…` : clean;

  return {
    ...baseBrand,
    name: shortTitle,
    productName: baseBrand.productName || 'Markam',
    niche: clean.slice(0, 120),
    targetAudience: baseBrand.targetAudience || 'Sosyal medya kullanıcıları',
    brandTone: 'Samimi, sade, akıcı ve doğrudan konuya giren',
    coreOffer: clean.slice(0, 160),
    forbiddenCliches: 'Merhaba arkadaşlar, videomu beğenmeyi unutmayın',
    primaryPlatform: platform,
  };
}

export interface SimpleProgressStep {
  stepNumber: 1 | 2 | 3;
  title: string;
  done: boolean;
  active: boolean;
}

export function mapAutopilotStagesToSimpleSteps(
  logs: AutopilotStageEvent[],
  running: boolean
): SimpleProgressStep[] {
  const byStage = new Map(logs.map((l) => [l.stage, l]));
  const s1 = byStage.get('ab_hook');
  const s2 = byStage.get('compose');
  const s3 = byStage.get('parallel_polish');

  return [
    {
      stepNumber: 1,
      title: 'En dikkat çekici giriş cümlesi seçiliyor',
      done: s1?.status === 'completed',
      active: running && (!s1 || s1.status === 'running'),
    },
    {
      stepNumber: 2,
      title: '5 sahnelik konuşma metni yazılıyor',
      done: s2?.status === 'completed',
      active: running && s2?.status === 'running',
    },
    {
      stepNumber: 3,
      title: 'Sosyal medya yazıları ve alt yazılar hazırlanıyor',
      done: s3?.status === 'completed',
      active: running && s3?.status === 'running',
    },
  ];
}

export function getSimpleScoreVerdict(score: number): {
  headline: string;
  summary: string;
  tone: 'good' | 'ok' | 'fix';
} {
  if (score >= 80) {
    return {
      headline: 'Harika görünüyor, paylaşmaya hazır!',
      summary: 'İzleyiciler ilk saniyelerde takılıp kalacak. İstersen aşağıdaki küçük ipuçlarıyla daha da güçlendirebilirsin.',
      tone: 'good',
    };
  }
  if (score >= 60) {
    return {
      headline: 'İyi bir başlangıç, biraz hızlandırabiliriz.',
      summary: 'Videonun fikri güzel ama birkaç yerde izleyici sıkılabilir. Tek tuşla çok daha akıcı hale getirebiliriz.',
      tone: 'ok',
    };
  }
  return {
    headline: 'İlk saniyeler biraz yavaş — hemen düzeltelim.',
    summary: 'İnsanlar ilk 3 saniyede geçebilir. Aşağıdaki mavi düğmeye bas, senin için baştan çok daha güçlü yazalım.',
    tone: 'fix',
  };
}
