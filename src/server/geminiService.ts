import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AbArenaResult,
  AutopilotRunResult,
  AutopilotStageEvent,
  BrandDnaProfile,
  ChannelCalibrationSummary,
  ContentSprintPlan,
  ContentStudioOutput,
  ContentStudioRequest,
  GroundedWebSource,
  MinedHookPattern,
  OmniChannelPack,
  PulseAnalysisReport,
  PulseAnalyzeRequest,
  ReelComposition,
  RepurposePack,
  SceneTtsAudio,
  SprintDayItem,
  TrackedCreator,
  TrendRadarResult,
  TtsVoiceName,
  ViralityBrainAudit,
} from '../types/studio';
import {
  extractYoutubeVideoId,
  formatSecondsClock,
  parseWavDurationSec,
  parseYoutubeCaptionXml,
} from '../utils/audioTools';
import { generateSrtFromScenes, sanitizeExternalCitationUrl } from '../utils/growthOsLogic';
import {
  applyViralityPatchesToComposition,
  getDepthCreditCost,
  validateExternalVideoUrl,
} from '../utils/studioLogic';
import { mapWithConcurrency } from './efficiencyCache';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Sunucuda GEMINI_API_KEY tanımlı değil. Lütfen AI Studio Settings > Secrets panelinden API anahtarınızı kontrol edin.'
    );
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Sunucuda GEMINI_API_KEY tanımlı değil. Lütfen AI Studio Settings > Secrets panelinden API anahtarınızı kontrol edin.'
    );
  }
  if (!cachedTtsAi) {
    // speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('"code":403')) {
    return 'Gemini API anahtarı geçersiz veya yetkisiz. Lütfen Settings > Secrets panelindeki anahtarınızı kontrol edin.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('"code":429')) {
    return 'Gemini API kota sınırına ulaşıldı. Bir süre sonra tekrar deneyin veya Settings > Secrets panelinden faturalandırmalı bir anahtar seçin.';
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('"code":503') || raw.includes('high demand')) {
    return 'Gemini servisi şu an geçici yoğunluk yaşıyor (503). Lütfen birkaç saniye sonra tekrar deneyin.';
  }
  return raw || 'Yapay zekâ isteği işlenirken beklenmeyen bir hata oluştu.';
}

function isTransientOverloadError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  return (
    raw.includes('UNAVAILABLE') ||
    raw.includes('"code":503') ||
    raw.includes('503') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('ECONNRESET') ||
    raw.includes('ETIMEDOUT')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
  }
) {
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_MODEL, delayMs: 0 },
    { model: PRIMARY_MODEL, delayMs: 1200 },
    { model: FALLBACK_MODEL, delayMs: 600 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const config =
        attempt.model === FALLBACK_MODEL && params.config?.thinkingConfig
          ? {
              ...params.config,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            }
          : params.config;

      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientOverloadError(err)) {
        throw new Error(formatGeminiError(err));
      }
    }
  }

  throw new Error(formatGeminiError(lastError));
}

async function fetchPublicOembedMetadata(
  normalizedUrl: string,
  provider: 'youtube' | 'tiktok' | 'instagram'
): Promise<{ title?: string; author?: string }> {
  try {
    let endpoint = '';
    if (provider === 'youtube') {
      endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        normalizedUrl
      )}&format=json`;
    } else if (provider === 'tiktok') {
      endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(
        normalizedUrl
      )}`;
    } else {
      return {};
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {};
    }
    const json = (await res.json()) as { title?: string; author_name?: string };
    return {
      title: typeof json.title === 'string' ? json.title : undefined,
      author: typeof json.author_name === 'string' ? json.author_name : undefined,
    };
  } catch {
    return {};
  }
}

async function fetchYoutubePublicCaptions(
  normalizedUrl: string
): Promise<{ transcriptText: string; cueCount: number }> {
  const videoId = extractYoutubeVideoId(normalizedUrl);
  if (!videoId) {
    return { transcriptText: '', cueCount: 0 };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      signal: controller.signal,
      headers: {
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
        'User-Agent':
          'Mozilla/5.0 (compatible; PulseRippingBot/1.0)',
      },
    });
    clearTimeout(timer);

    if (!watchRes.ok) {
      return { transcriptText: '', cueCount: 0 };
    }

    const html = (await watchRes.text()).slice(0, 1_500_000);
    const tracksMatch = html.match(/"captionTracks"\s*:\s*(\[[\s\S]*?\])/);
    if (!tracksMatch) {
      return { transcriptText: '', cueCount: 0 };
    }

    const tracks = JSON.parse(tracksMatch[1]) as Array<{
      baseUrl?: string;
      languageCode?: string;
    }>;
    if (!Array.isArray(tracks) || tracks.length === 0) {
      return { transcriptText: '', cueCount: 0 };
    }

    const preferred =
      tracks.find((t) => t.languageCode?.startsWith('tr')) ??
      tracks.find((t) => t.languageCode?.startsWith('en')) ??
      tracks[0];
    if (!preferred?.baseUrl) {
      return { transcriptText: '', cueCount: 0 };
    }

    // Strict SSRF allowlist check on extracted caption URL
    const captionUrl = new URL(preferred.baseUrl);
    const capHost = captionUrl.hostname.toLowerCase();
    if (
      captionUrl.protocol !== 'https:' ||
      (capHost !== 'www.youtube.com' && capHost !== 'youtube.com')
    ) {
      return { transcriptText: '', cueCount: 0 };
    }

    const capController = new AbortController();
    const capTimer = setTimeout(() => capController.abort(), 4500);
    const capRes = await fetch(captionUrl.toString(), {
      signal: capController.signal,
      headers: { Accept: 'application/xml,text/xml' },
    });
    clearTimeout(capTimer);

    if (!capRes.ok) {
      return { transcriptText: '', cueCount: 0 };
    }

    const xml = (await capRes.text()).slice(0, 400_000);
    const cues = parseYoutubeCaptionXml(xml, 50);
    if (cues.length === 0) {
      return { transcriptText: '', cueCount: 0 };
    }

    const formatted = cues
      .map((c) => `[${formatSecondsClock(c.startSec)}] ${c.text}`)
      .join('\n')
      .slice(0, 3500);
    return { transcriptText: formatted, cueCount: cues.length };
  } catch {
    return { transcriptText: '', cueCount: 0 };
  }
}

async function transcribeUploadedAudio(
  ai: GoogleGenAI,
  audioBase64: string,
  audioMimeType: 'audio/wav' | 'audio/mp3' | 'audio/webm'
): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: TRANSCRIBE_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: audioMimeType,
              data: audioBase64,
            },
          },
          {
            text: 'Bu ses kaydını konuşulduğu dilde kelimesi kelimesine dökümle. Belirgin uzun sessizlik veya duraksama varsa [duraksama] şeklinde belirt.',
          },
        ],
      },
    });
    return (response.text ?? '').trim().slice(0, 3500);
  } catch {
    return '';
  }
}

export async function runPulseAnalyze(
  payload: PulseAnalyzeRequest
): Promise<PulseAnalysisReport> {
  const ai = getClient();

  let resolvedTitle = payload.title.trim() || 'Adsız Video Taslağı';
  let externalContext = '';
  let fetchedYoutubeTranscript = '';
  let youtubeCaptionCount = 0;

  if (payload.mode === 'url') {
    const check = validateExternalVideoUrl(payload.url ?? '');
    if (!check.valid || !check.normalizedUrl || !check.provider) {
      throw new Error(check.error ?? 'Geçersiz video bağlantısı.');
    }
    const [meta, ytCaptions] = await Promise.all([
      fetchPublicOembedMetadata(check.normalizedUrl, check.provider),
      check.provider === 'youtube'
        ? fetchYoutubePublicCaptions(check.normalizedUrl)
        : Promise.resolve({ transcriptText: '', cueCount: 0 }),
    ]);

    if (meta.title) {
      resolvedTitle = meta.title;
    }
    if (ytCaptions.transcriptText) {
      fetchedYoutubeTranscript = ytCaptions.transcriptText;
      youtubeCaptionCount = ytCaptions.cueCount;
    }

    externalContext = `Dış Bağlantı: ${check.normalizedUrl} (Sağlayıcı: ${check.provider}${
      meta.author ? `, Üretici: ${meta.author}` : ''
    }${meta.title ? `, Başlık: ${meta.title}` : ''}${
      youtubeCaptionCount > 0
        ? `, Çekilen Gerçek Altyazı Satırı: ${youtubeCaptionCount}`
        : ''
    })`;
  }

  const hasAudioAttachment =
    typeof payload.audioBase64 === 'string' && payload.audioBase64.length > 200;
  const audioMimeType: 'audio/wav' | 'audio/mp3' | 'audio/webm' =
    payload.audioMimeType === 'audio/mp3' || payload.audioMimeType === 'audio/webm'
      ? payload.audioMimeType
      : 'audio/wav';

  let asrTranscript = '';
  if (hasAudioAttachment && payload.audioBase64) {
    asrTranscript = await transcribeUploadedAudio(
      ai,
      payload.audioBase64,
      audioMimeType
    );
  }

  const thinkingLevel =
    payload.depth === 'legendary' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;

  const depthRules: Record<PulseAnalyzeRequest['depth'], string> = {
    standard:
      'Standard seviye: Hızlı ön kontrol yap; ilk 3 saniye kancası, temel netlik ve bariz ölü saniyelere odaklan.',
    high: 'High Standard seviye: Büyüme odaklı kanal standartlarıyla desen kırıcıları (pattern interrupt), anlatı temposu, görsel-ses uyumunu ve CTA yerleşimini detaylı incele.',
    legendary:
      'Legendary (1M+ izlenme hedefi) seviye: Acımasız, saniye altı kanca sürtünmesi, viral paylaşım/kaydetme psikolojisi, kare kontrastı ve döngüsel kapanış (loop) açısından en yüksek standartta cerrahi teşhis yap.',
  };

  const safeFrames = (payload.frames ?? []).slice(0, 10);
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (hasAudioAttachment && payload.audioBase64) {
    parts.push({
      inlineData: {
        mimeType: audioMimeType,
        data: payload.audioBase64,
      },
    });
    parts.push({
      text: '[Videodan çıkarılmış gerçek ses kanalı — konuşma hızını, tonlamayı, enerji düşüşlerini ve ölü sessizlikleri doğrudan bu sesten analiz et]',
    });
  }

  for (const frame of safeFrames) {
    if (frame.data && frame.mimeType === 'image/jpeg') {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: frame.data,
        },
      });
      parts.push({
        text: `[Video Karesi · ${frame.second}. saniye]`,
      });
    }
  }

  const duration = Math.max(5, Math.min(3600, Math.round(payload.durationSec || 45)));
  const calibrationContext =
    payload.channelCalibration && payload.channelCalibration.loggedCount > 0
      ? `- KANAL KALİBRASYON GEÇMİŞİ (${payload.channelCalibration.loggedCount} yayınlanmış video): Gerçek ort. izlenme ${payload.channelCalibration.avgActualViews}, gerçek 3 sn tutma %${payload.channelCalibration.avgActualHold3sPct}, gerçek tamamlanma %${payload.channelCalibration.avgActualCompletionPct}, önceki ortalama tahmin skoru ${payload.channelCalibration.avgPredictedScore}/100. Skorları ve önerileri bu kanalın gerçek performans eşiğine göre kalibre et.`
      : '';

  const promptText = `
Sen PulseBoost AI (pulseboost.ai) mimarisiyle çalışan uzman bir yayın öncesi video teşhis, ses ritmi ve izleyici tutma (retention) analistisin.
Tüm yanıtları doğal, profesyonel ve somut TÜRKÇE ile yaz.

ANALİZ PARAMETRELERİ:
- Video Başlığı: ${resolvedTitle}
- Hedef Platform: ${payload.platform} (Bu platformun güncel algoritma ve izleyici ritmi kurallarını uygula)
- İçerik Kategorisi: ${payload.category} (Bu türün izleyici beklentisine göre değerlendir)
- Analiz Derinliği: ${depthRules[payload.depth]}
- Video Süresi: ${duration} saniye
- Kaynak Modu: ${payload.mode}
${externalContext ? `- ${externalContext}` : ''}
${calibrationContext}
${asrTranscript ? `- GERÇEK SES DÖKÜMÜ (Gemini 3.5 Transcribe):\n${asrTranscript}` : ''}
${fetchedYoutubeTranscript ? `- GERÇEK YOUTUBE ALTYAZI DÖKÜMÜ:\n${fetchedYoutubeTranscript}` : ''}
${payload.notes ? `- İçerik Üreticisi Notu / Konuşma Taslağı: ${payload.notes}` : ''}
${
  safeFrames.length > 0
    ? `- Yukarıda videodan çıkarılmış ${safeFrames.length} gerçek zaman damgalı kare eklendi; görsel çerçeveleme, metin okunurluğu, ışık, hareket ve sahne geçişlerini doğrudan bu karelerden analiz et.`
    : '- Görsel kare yerine ses/altyazı/bağlantı bağlamı sağlandı; platform kurallarına ve gerçek konuşma içeriğine göre yayın öncesi teşhis üret.'
}

ÇIKTI GEREKSİNİMLERİ:
1. overallScore, hookScore, pacingScore, clarityScore, ctaScore (0-100 arası gerçekçi puanlar).
2. retentionCurve: 0. saniyeden başlayıp ${duration}. saniyeye kadar 6-8 noktalı azalan/gerçekçi tutma eğrisi (0. saniyede 100%).
3. dropOffIssues: İzleyicinin sıkılıp videodan çıkma riski taşıyan 3-5 somut zaman damgalı düşüş noktası ve uygulanabilir kurgu düzeltmesi.
4. transcript: Videonun 5-7 bölümlük zaman kodlu konuşma/akış dökümü (gerçek ses dökümü veya YouTube altyazısı varsa doğrudan onu temel al!) ve kritik an notları.
5. whatWorks: Videoda güçlü çalışan 3 somut unsur.
6. nextVideoAngle: Bu analizden doğan bir sonraki yüksek potansiyelli video açısı.
7. audioSummary: Konuşma temposu, vurgu, ses netliği ve ilk 3 saniye sözel kancası hakkında 2 cümlelik somut ses değerlendirmesi.
8. estimatedWpm: Tahmini konuşma hızı (dakikadaki kelime sayısı, örn. 135).
9. silenceOrPacingRisks: Ses temposu, gereksiz duraksama veya sözel dolgu kelimelerine dair 2-3 somut risk maddesi.
`;

  parts.push({ text: promptText });

  const response = await generateWithResilience(ai, {
    contents: { parts },
    config: {
      thinkingConfig: { thinkingLevel },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.INTEGER },
          hookScore: { type: Type.INTEGER },
          pacingScore: { type: Type.INTEGER },
          clarityScore: { type: Type.INTEGER },
          ctaScore: { type: Type.INTEGER },
          executiveVerdict: { type: Type.STRING },
          whatWorks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          retentionCurve: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                second: { type: Type.INTEGER },
                retentionPct: { type: Type.INTEGER },
                eventLabel: { type: Type.STRING },
                severity: {
                  type: Type.STRING,
                  description: 'One of: good, watch, dropoff',
                },
              },
              required: ['second', 'retentionPct', 'eventLabel', 'severity'],
            },
          },
          dropOffIssues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.STRING },
                second: { type: Type.INTEGER },
                issueTitle: { type: Type.STRING },
                whyViewersLeave: { type: Type.STRING },
                concreteFix: { type: Type.STRING },
              },
              required: [
                'timestamp',
                'second',
                'issueTitle',
                'whyViewersLeave',
                'concreteFix',
              ],
            },
          },
          transcript: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.STRING },
                second: { type: Type.INTEGER },
                text: { type: Type.STRING },
                note: { type: Type.STRING },
              },
              required: ['timestamp', 'second', 'text'],
            },
          },
          nextVideoAngle: { type: Type.STRING },
          audioSummary: { type: Type.STRING },
          estimatedWpm: { type: Type.INTEGER },
          silenceOrPacingRisks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'overallScore',
          'hookScore',
          'pacingScore',
          'clarityScore',
          'ctaScore',
          'executiveVerdict',
          'whatWorks',
          'retentionCurve',
          'dropOffIssues',
          'transcript',
          'nextVideoAngle',
          'audioSummary',
          'estimatedWpm',
          'silenceOrPacingRisks',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Yapay zekâ modelinden geçerli analiz yanıtı alınamadı.');
  }

  const parsed = JSON.parse(rawText) as Omit<
    PulseAnalysisReport,
    | 'id'
    | 'createdAt'
    | 'title'
    | 'platform'
    | 'category'
    | 'depth'
    | 'durationSec'
    | 'creditsSpent'
    | 'sourceMode'
    | 'sourceUrl'
    | 'audioDiagnostics'
  > & {
    audioSummary: string;
    estimatedWpm: number;
    silenceOrPacingRisks: string[];
  };

  const { audioSummary, estimatedWpm, silenceOrPacingRisks, ...coreReport } = parsed;

  const transcriptSource: 'audio-asr' | 'youtube-captions' | 'notes-inferred' =
    asrTranscript
      ? 'audio-asr'
      : fetchedYoutubeTranscript
      ? 'youtube-captions'
      : 'notes-inferred';

  return {
    id: `pulse-${Date.now()}`,
    createdAt: new Date().toISOString(),
    title: resolvedTitle,
    platform: payload.platform,
    category: payload.category,
    depth: payload.depth,
    durationSec: duration,
    creditsSpent: getDepthCreditCost(payload.depth, duration),
    sourceMode: payload.mode,
    sourceUrl: payload.url,
    ...coreReport,
    audioDiagnostics: {
      hasRealAudio: hasAudioAttachment,
      hasRealTranscript: Boolean(asrTranscript || fetchedYoutubeTranscript),
      transcriptSource,
      estimatedWpm: Math.max(60, Math.min(260, Math.round(estimatedWpm || 135))),
      audioSummary,
      silenceOrPacingRisks: Array.isArray(silenceOrPacingRisks)
        ? silenceOrPacingRisks.slice(0, 4)
        : [],
      rawTranscriptSnippet: (asrTranscript || fetchedYoutubeTranscript || '').slice(0, 800) || undefined,
    },
  };
}

export async function runPulseContentStudio(
  payload: ContentStudioRequest
): Promise<ContentStudioOutput> {
  const ai = getClient();

  const prompt = `
Sen PulseBoost Content Studio içindeki yapay zekâ senaryo ve kurgu stratejistisin.
Aşağıdaki yayın öncesi video teşhis bulgularını ve üreticinin ek yönergelerini kullanarak videonun düşüş noktalarını tamamen onaran, yüksek izleyici tutmalı revize bir senaryo paketi üret. Tüm metinler doğal ve akıcı TÜRKÇE olsun.

KAYNAK VİDEO: ${payload.sourceReportTitle}
PLATFORM: ${payload.platform} | KATEGORİ: ${payload.category}
TEŞHİS ÖZETİ: ${payload.diagnosticSummary}
TESPİT EDİLEN DÜŞÜŞLER:
${payload.dropOffNotes.map((n, i) => `${i + 1}. ${n}`).join('\n')}

ÜRETİCİ YÖNERGELERİ: ${payload.creatorInstructions || 'İlk 3 saniyeyi keskinleştir, gereksiz tekrarları at ve net bir CTA ekle.'}
EK DOKÜMAN / REFERANS NOTLARI: ${payload.referenceNotes || 'Belirtilmedi.'}
`;

  const response = await generateWithResilience(ai, {
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          revisedTitle: { type: Type.STRING },
          alternativeHooks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                angle: { type: Type.STRING },
                hookLine: { type: Type.STRING },
                visualCue: { type: Type.STRING },
              },
              required: ['angle', 'hookLine', 'visualCue'],
            },
          },
          revisedScript: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timeRange: { type: Type.STRING },
                section: { type: Type.STRING },
                spokenLine: { type: Type.STRING },
                editorDirection: { type: Type.STRING },
              },
              required: ['timeRange', 'section', 'spokenLine', 'editorDirection'],
            },
          },
          editorCutChecklist: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          followUpIdeas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                premise: { type: Type.STRING },
              },
              required: ['title', 'premise'],
            },
          },
        },
        required: [
          'revisedTitle',
          'alternativeHooks',
          'revisedScript',
          'editorCutChecklist',
          'followUpIdeas',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Content Studio revizyon çıktısı oluşturulamadı.');
  }
  return JSON.parse(rawText) as ContentStudioOutput;
}

export async function runRippingResearch(params: {
  niche: string;
  productBrief: string;
  creators: TrackedCreator[];
}): Promise<MinedHookPattern[]> {
  const ai = getClient();

  const prompt = `
Sen Getripping (getripping.com) içindeki "Creator Tracking & Hook Mining" ajanısın.
Aşağıdaki niş, ürün özeti ve takip edilen rakip üretici hesaplarına göre Instagram Reels ve Trial Reels üzerinde yüksek 3 saniye tutma ve kaydetme getirecek 4 adet psikoloji tabanlı kazanan kanca şablonu çıkar. Tüm çıktılar güçlü, akıcı TÜRKÇE olsun.

NİŞ: ${params.niche}
ÜRÜN / MARKA ÖZETİ: ${params.productBrief}
TAKİP EDİLEN ÜRETİCİLER:
${params.creators
  .map((c) => `- ${c.handle} (${c.niche}, ort. ${c.avgViews}, format: ${c.topFormat})`)
  .join('\n')}
`;

  const response = await generateWithResilience(ai, {
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            hookTemplate: { type: Type.STRING },
            psychologicalTrigger: { type: Type.STRING },
            sourceHandle: { type: Type.STRING },
            estimatedHoldRate: { type: Type.STRING },
            whyItWorks: { type: Type.STRING },
          },
          required: [
            'id',
            'hookTemplate',
            'psychologicalTrigger',
            'sourceHandle',
            'estimatedHoldRate',
            'whyItWorks',
          ],
        },
      },
    },
  });

  const rawText = (response.text ?? '[]').trim();
  return JSON.parse(rawText) as MinedHookPattern[];
}

export async function runRippingScriptCompose(params: {
  productName: string;
  targetAudience: string;
  brandTone: string;
  selectedHook: string;
  themeStyle: ReelComposition['themeStyle'];
}): Promise<ReelComposition> {
  const ai = getClient();

  const prompt = `
Sen Getripping otonom video üretim hattının Senaryo + Programatik Render (Remotion-tarzı) kompozisyon ajanısın.
Verilen kanca ve ürün bağlamını kullanarak tam 5 sahneli (toplam 22-30 saniye), yüksek ritimli, hareketli tipografi ve seslendirme hazır bir dikey 9:16 Instagram Reels kompozisyonu oluştur.
Her sahnenin headline'ı kısa ve vurucu (en fazla 7 kelime), caption'ı kısa destekleyici alt metin, voiceover'ı ise doğal konuşulan akıcı TÜRKÇE cümle olsun.

ÜRÜN: ${params.productName}
HEDEF KİTLE: ${params.targetAudience}
MARKA TONU: ${params.brandTone}
SEÇİLEN KANCA: ${params.selectedHook}
`;

  const response = await generateWithResilience(ai, {
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                order: { type: Type.INTEGER },
                durationSec: { type: Type.INTEGER },
                role: {
                  type: Type.STRING,
                  description: 'One of: hook, problem, proof, payoff, cta',
                },
                headline: { type: Type.STRING },
                caption: { type: Type.STRING },
                voiceover: { type: Type.STRING },
                visualDirection: { type: Type.STRING },
                accentColor: { type: Type.STRING },
              },
              required: [
                'order',
                'durationSec',
                'role',
                'headline',
                'caption',
                'voiceover',
                'visualDirection',
                'accentColor',
              ],
            },
          },
        },
        required: ['title', 'scenes'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  const parsed = JSON.parse(rawText) as {
    title: string;
    scenes: Array<Omit<ReelComposition['scenes'][number], 'id'>>;
  };

  return {
    id: `reel-${Date.now()}`,
    createdAt: new Date().toISOString(),
    productName: params.productName,
    targetAudience: params.targetAudience,
    brandTone: params.brandTone,
    title: parsed.title,
    hookUsed: params.selectedHook,
    themeStyle: params.themeStyle,
    scenes: parsed.scenes.map((scene, idx) => ({
      ...scene,
      id: `scene-${idx + 1}`,
      order: idx + 1,
      durationSec: Math.max(2, Math.min(10, scene.durationSec || 4)),
    })),
  };
}

export async function runRippingViralityBrain(params: {
  composition: ReelComposition;
  previewFrameBase64?: string;
}): Promise<ViralityBrainAudit> {
  const ai = getClient();

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.previewFrameBase64) {
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: params.previewFrameBase64,
      },
    });
    parts.push({
      text: '[Render edilen dikey 9:16 Reels açılış karesi]',
    });
  }

  parts.push({
    text: `
Sen Getripping içindeki "Virality Brain" yayın öncesi kalite kontrol motorusun.
Aşağıdaki programatik 9:16 Instagram Reels kompozisyonunu değerlendir:
- 0-100 arası viralite skoru (viralityScore), kanca gücü (hookStrength), insani doğallık (humanAuthenticity) ve tekrar izlenebilirlik (loopability) puanlarını hesapla.
- Yapay zekâ kokan kalıpları ("AI tell") yakala.
- En zayıf 2-3 sahne için doğrudan tek tıkla uygulanabilecek düzeltme yamaları (patches: suggestedHeadline, suggestedVoiceover, suggestedDurationSec) üret.
- Tüm metinler net, doğal TÜRKÇE olsun.

KOMPOZİSYON:
Başlık: ${params.composition.title}
Ürün: ${params.composition.productName} | Hedef Kitle: ${params.composition.targetAudience}
SAHNELER:
${params.composition.scenes
  .map(
    (s) =>
      `Sahne ${s.order} (${s.durationSec}s, ${s.role}): Başlık="${s.headline}" | Alt Metin="${s.caption}" | Ses="${s.voiceover}"`
  )
  .join('\n')}
`,
  });

  const response = await generateWithResilience(ai, {
    contents: { parts },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          viralityScore: { type: Type.INTEGER },
          hookStrength: { type: Type.INTEGER },
          humanAuthenticity: { type: Type.INTEGER },
          loopability: { type: Type.INTEGER },
          verdict: { type: Type.STRING },
          retentionCurve: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                second: { type: Type.INTEGER },
                retentionPct: { type: Type.INTEGER },
              },
              required: ['second', 'retentionPct'],
            },
          },
          patches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneOrder: { type: Type.INTEGER },
                timestamp: { type: Type.STRING },
                issue: { type: Type.STRING },
                aiTellDetected: { type: Type.BOOLEAN },
                suggestedHeadline: { type: Type.STRING },
                suggestedVoiceover: { type: Type.STRING },
                suggestedDurationSec: { type: Type.INTEGER },
              },
              required: [
                'sceneOrder',
                'timestamp',
                'issue',
                'aiTellDetected',
                'suggestedHeadline',
                'suggestedVoiceover',
                'suggestedDurationSec',
              ],
            },
          },
        },
        required: [
          'viralityScore',
          'hookStrength',
          'humanAuthenticity',
          'loopability',
          'verdict',
          'retentionCurve',
          'patches',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  return JSON.parse(rawText) as ViralityBrainAudit;
}

export async function runRippingRepurpose(
  composition: ReelComposition
): Promise<RepurposePack> {
  const ai = getClient();

  const prompt = `
Sen Getripping Geri Dönüşüm (Repurposing) ajanısın.
Aşağıdaki kazanan Instagram Reels videosunu:
1. 5 slaytlık yüksek kaydetme odaklı bir Instagram Karusel destesine (slides),
2. Trial Reels üzerinde A/B test edilecek 3 yeni açılış kancası varyasyonuna (abHookVariants) dönüştür.
Tüm içerikler TÜRKÇE olsun.

VİDEO BAŞLIĞI: ${composition.title}
ÜRÜN: ${composition.productName}
SAHNE ÖZETİ:
${composition.scenes.map((s) => `${s.order}. ${s.headline} — ${s.voiceover}`).join('\n')}
`;

  const response = await generateWithResilience(ai, {
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          carouselTitle: { type: Type.STRING },
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                slideNumber: { type: Type.INTEGER },
                heading: { type: Type.STRING },
                body: { type: Type.STRING },
                visualNote: { type: Type.STRING },
              },
              required: ['slideNumber', 'heading', 'body', 'visualNote'],
            },
          },
          abHookVariants: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                hookLine: { type: Type.STRING },
                targetSegment: { type: Type.STRING },
              },
              required: ['label', 'hookLine', 'targetSegment'],
            },
          },
        },
        required: ['carouselTitle', 'slides', 'abHookVariants'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  return JSON.parse(rawText) as RepurposePack;
}

export async function runRippingSceneTts(params: {
  scenes: Array<{ id: string; order: number; voiceover: string }>;
  voiceName: TtsVoiceName;
  deliveryStyle: string;
}): Promise<SceneTtsAudio[]> {
  const ttsAi = getTtsClient();
  const safeStyle =
    params.deliveryStyle.trim().slice(0, 140) ||
    'Energetic, crisp short-form video creator speaking natural Turkish';

  const validScenes = params.scenes
    .slice(0, 8)
    .map((scene) => ({
      ...scene,
      spoken: scene.voiceover.trim().slice(0, 500),
    }))
    .filter((scene) => Boolean(scene.spoken));

  return mapWithConcurrency(validScenes, 3, async (scene) => {
    let base64Audio: string | undefined;
    let lastErr: unknown;

    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await sleep(900);
      }
      try {
        const response = await ttsAi.models.generateContent({
          model: TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: scene.spoken,
                  speechMetadata: {
                    style: safeStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: params.voiceName },
              },
            },
          },
        });

        base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) break;
      } catch (err) {
        lastErr = err;
        if (!isTransientOverloadError(err)) {
          throw new Error(formatGeminiError(err));
        }
      }
    }

    if (!base64Audio) {
      throw new Error(
        lastErr
          ? formatGeminiError(lastErr)
          : `Sahne ${scene.order} için seslendirme üretilemedi.`
      );
    }

    const wavBytes = new Uint8Array(Buffer.from(base64Audio, 'base64'));
    const exactSec = parseWavDurationSec(wavBytes);
    return {
      sceneId: scene.id,
      sceneOrder: scene.order,
      audioBase64: base64Audio,
      durationSec: exactSec > 0.3 ? exactSec : 3.5,
      voiceName: params.voiceName,
    };
  });
}

/* ---------------- 100x Unified Growth OS Engines ---------------- */

export async function runLiveTrendRadar(params: {
  niche: string;
  platform: string;
  productBrief: string;
}): Promise<TrendRadarResult> {
  const ai = getClient();

  // Step 1: Real Google Search grounded web intelligence (PRIMARY -> FALLBACK -> pure Gemini synthesis on search tool 429)
  let groundedBrief = '';
  const sources: GroundedWebSource[] = [];
  let searchGrounded = false;

  const searchPrompt = `Aşağıdaki niş ve platform için bugün internette ve sosyal medyada öne çıkan en güncel kısa video trendlerini, viral içerik formatlarını, yüksek tutma oranlı açılış kancalarını ve tartışılan konuları araştır. Türkçe özetle.

Niş: ${params.niche}
Hedef Platform: ${params.platform}
Ürün / Kanal Odağı: ${params.productBrief || 'Belirtilmedi'}`;

  for (const searchModel of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const searchRes = await ai.models.generateContent({
        model: searchModel,
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          ...(searchModel === PRIMARY_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      groundedBrief = (searchRes.text ?? '').trim().slice(0, 6000);
      const chunks =
        searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seen = new Set<string>();
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (typeof uri === 'string') {
          const cleanUrl = sanitizeExternalCitationUrl(uri);
          if (cleanUrl && !seen.has(cleanUrl)) {
            seen.add(cleanUrl);
            sources.push({
              uri: cleanUrl,
              title:
                typeof title === 'string' && title.trim()
                  ? title.trim().slice(0, 120)
                  : cleanUrl.replace(/^https?:\/\//, '').slice(0, 60),
            });
          }
        }
        if (sources.length >= 6) break;
      }
      searchGrounded = true;
      break;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      const isQuotaOrTransient =
        isTransientOverloadError(err) ||
        raw.includes('RESOURCE_EXHAUSTED') ||
        raw.includes('"code":429') ||
        raw.includes('429');
      if (!isQuotaOrTransient) {
        throw new Error(formatGeminiError(err));
      }
    }
  }

  if (!searchGrounded) {
    groundedBrief = `Canlı Google Arama aracı mevcut API anahtarında geçici kota sınırında; ${params.niche} (${params.platform}) için doğrudan Gemini 4 büyüme istihbaratı ile güncel yüksek tutma formatları sentezleniyor.`;
  }

  // Step 2: Structure grounded web intelligence into actionable hook angles
  const structuredRes = await generateWithResilience(ai, {
    contents: `Aşağıdaki CANLI WEB ARAMA bulgularını kullanarak "${params.niche}" nişi ve "${params.platform}" platformu için 5 adet somut, bugün çekilmeye hazır yüksek tutma oranlı video açısı ve kanca şablonu çıkar.

Ürün / Kanal Özeti: ${params.productBrief || 'Genel içerik üreticisi'}

CANLI WEB ARAŞTIRMA BULGULARI:
${groundedBrief}

Kurallar:
- Tamamen Türkçe yaz.
- Her kanca ilk 2 saniyede izleyiciyi durduracak kadar keskin ve spesifik olsun (klişe "Herkese merhaba" yasak).
- urgency değeri yalnızca "erken-fırsat", "yükselen" veya "zirve" olsun.`,
    config: {
      systemInstruction:
        'Sen canlı web trendlerini yüksek dönüşümlü kısa video stratejilerine dönüştüren kıdemli büyüme istihbaratı direktörüsün.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          angles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                hookTemplate: { type: Type.STRING },
                platformFit: { type: Type.STRING },
                urgency: { type: Type.STRING },
                trigger: { type: Type.STRING },
                executionTip: { type: Type.STRING },
              },
              required: [
                'id',
                'title',
                'hookTemplate',
                'platformFit',
                'urgency',
                'trigger',
                'executionTip',
              ],
            },
          },
        },
        required: ['summary', 'angles'],
      },
    },
  });

  const parsed = JSON.parse((structuredRes.text ?? '{}').trim()) as {
    summary: string;
    angles: TrendRadarResult['angles'];
  };

  return {
    niche: params.niche,
    platform: params.platform,
    searchedAt: new Date().toISOString(),
    summary: parsed.summary || 'Canlı web trend özeti hazırlandı.',
    angles: (parsed.angles ?? []).slice(0, 5).map((a, idx) => ({
      ...a,
      id: a.id || `tr-${idx + 1}`,
      urgency:
        a.urgency === 'erken-fırsat' || a.urgency === 'zirve'
          ? a.urgency
          : 'yükselen',
    })),
    sources,
  };
}

export async function runAbHookArena(params: {
  topic: string;
  targetAudience: string;
  platform: string;
  customHooks?: string[];
  channelCalibration?: ChannelCalibrationSummary;
  fastMode?: boolean;
}): Promise<AbArenaResult> {
  const ai = getClient();

  const customLines = (params.customHooks ?? [])
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 3);

  const calibrationBlock =
    params.channelCalibration && params.channelCalibration.loggedCount > 0
      ? `\nKANAL KALİBRASYON VERİSİ (${params.channelCalibration.loggedCount} gerçek video): Ort. izlenme ${params.channelCalibration.avgActualViews}, 3 sn tutma %${params.channelCalibration.avgActualHold3sPct}, tamamlanma %${params.channelCalibration.avgActualCompletionPct}. Tahminleri bu kanal tabanına göre kalibre et.`
      : '';

  const hookInstruction =
    customLines.length >= 2
      ? `Kullanıcının verdiği şu kancaları birebir yarıştır (eksikse 3. bir rakip varyantı sen ekle):\n${customLines
          .map((h, i) => `- Varyant ${['A', 'B', 'C'][i]}: ${h}`)
          .join('\n')}`
      : `Konu için psikolojik olarak birbirinden tamamen farklı 3 rakip açılış varyantı tasarla:
- Varyant A: Veri / Kanıt Şoku açılışı
- Varyant B: Karşıt Fikir / Ezber Bozucu açılış
- Varyant C: Hızlı Dönüşüm / Hikâye Merakı açılışı`;

  const response = await generateWithResilience(ai, {
    contents: `A/B Kanca ve Tutma Arenası simülasyonu çalıştır.

Konu / Ürün: ${params.topic}
Hedef Kitle: ${params.targetAudience}
Platform: ${params.platform}
${calibrationBlock}

${hookInstruction}

Her varyant (A, B, C) için:
- Saniye bazlı tutma eğrisi (tam olarak 6 nokta: 0, 3, 8, 15, 25, 35. saniyeler; 0. sn = 100%, gerçekçi düşüşlü).
- predictedScore (0-100), hold3sPct (0-100), completionPct (0-100), shareMultiplier (örn. "2.6x").
- En yüksek puanlı varyantı winnerId ("A" | "B" | "C") olarak ilan et ve neden kazandığını verdict alanında 2 net Türkçe cümleyle açıkla.`,
    config: {
      systemInstruction:
        'Sen milyonlarca kısa video A/B testi yürütmüş veri odaklı tutma (retention) mühendisisin. Kancalar arasında net, gerekçeli farklar üret; hepsine aynı puanı verme. Yanıt tamamen Türkçe olsun.',
      thinkingConfig: {
        thinkingLevel: params.fastMode ? ThinkingLevel.LOW : ThinkingLevel.HIGH,
      },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          winnerId: { type: Type.STRING },
          verdict: { type: Type.STRING },
          variants: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                angleType: { type: Type.STRING },
                hookLine: { type: Type.STRING },
                openingVisual: { type: Type.STRING },
                predictedScore: { type: Type.INTEGER },
                hold3sPct: { type: Type.INTEGER },
                completionPct: { type: Type.INTEGER },
                shareMultiplier: { type: Type.STRING },
                psychologicalEdge: { type: Type.STRING },
                weakness: { type: Type.STRING },
                retentionCurve: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      second: { type: Type.INTEGER },
                      retentionPct: { type: Type.INTEGER },
                    },
                    required: ['second', 'retentionPct'],
                  },
                },
              },
              required: [
                'id',
                'label',
                'angleType',
                'hookLine',
                'openingVisual',
                'predictedScore',
                'hold3sPct',
                'completionPct',
                'shareMultiplier',
                'psychologicalEdge',
                'weakness',
                'retentionCurve',
              ],
            },
          },
        },
        required: ['winnerId', 'verdict', 'variants'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    AbArenaResult,
    'id' | 'topic' | 'platform'
  >;

  const normalizedVariants = (parsed.variants ?? []).slice(0, 3).map((v, idx) => ({
    ...v,
    id: (['A', 'B', 'C'][idx] ?? 'A') as 'A' | 'B' | 'C',
    predictedScore: Math.max(20, Math.min(99, Math.round(v.predictedScore || 75))),
    hold3sPct: Math.max(25, Math.min(96, Math.round(v.hold3sPct || 65))),
    completionPct: Math.max(10, Math.min(90, Math.round(v.completionPct || 38))),
  }));

  const winnerId: 'A' | 'B' | 'C' =
    parsed.winnerId === 'A' || parsed.winnerId === 'B' || parsed.winnerId === 'C'
      ? parsed.winnerId
      : normalizedVariants.sort((a, b) => b.predictedScore - a.predictedScore)[0]?.id ?? 'A';

  return {
    id: `ab-${Date.now()}`,
    topic: params.topic,
    platform: params.platform,
    winnerId,
    verdict: parsed.verdict || 'En yüksek 3 saniye tutma ve tamamlanma dengesini sunan varyant seçildi.',
    variants: normalizedVariants,
  };
}

export async function runPulseToRippingAutoRebuild(params: {
  report: PulseAnalysisReport;
  themeStyle?: ReelComposition['themeStyle'];
}): Promise<{ composition: ReelComposition; repairHighlights: string[] }> {
  const ai = getClient();
  const { report } = params;

  const dropOffSummary = report.dropOffIssues
    .map(
      (d) =>
        `- [${d.timestamp}] ${d.issueTitle}: Neden=${d.whyViewersLeave} | Önerilen Düzeltme=${d.concreteFix}`
    )
    .join('\n');

  const audioNote = report.audioDiagnostics
    ? `Ses Teşhisi: ${report.audioDiagnostics.audioSummary} (Riskler: ${(report.audioDiagnostics.silenceOrPacingRisks ?? []).join('; ')})`
    : '';

  const response = await generateWithResilience(ai, {
    contents: `Aşağıdaki PulseBoost video teşhis raporundaki TÜM düşüş noktalarını ve tempo risklerini cerrahi olarak onaran, Getripping 9:16 stüdyosunda anında seslendirilip render edilebilecek YENİ 5 sahnelik bir Reels kompozisyonu inşa et.

ORİJİNAL VİDEO: ${report.title}
Platform: ${report.platform} | Kategori: ${report.category} | Eski Skor: ${report.overallScore}/100
Özet Teşhis: ${report.executiveVerdict}
${audioNote}

ONARILACAK DÜŞÜŞ NOKTALARI:
${dropOffSummary || 'Genel tempo ve ilk 3 saniye kancasını güçlendir.'}

SONRAKİ VİDEO AÇISI ÖNERİSİ: ${report.nextVideoAngle}

Kurallar:
- Tam 5 sahne üret (role sırası: hook, problem, proof, payoff, cta).
- İlk sahne (hook) 3-4 saniye olsun ve eski videodaki tüm selamlaşma/dolgu ifadelerini tamamen kesip direkt merak veya kanıtla başlasın.
- Her sahnenin headline (kısa vurucu ekran başlığı), caption (alt metin), voiceover (doğal Türkçe konuşma metni), visualDirection ve durationSec (3-8 sn) alanı eksiksiz olsun.
- repairHighlights dizisinde eski rapordaki hangi 3-4 somut hatanın nasıl giderildiğini kısa Türkçe maddelerle özetle.`,
    config: {
      systemInstruction:
        'Sen PulseBoost teşhis verilerini doğrudan yüksek viraliteli 5 sahnelik Getripping video kompozisyonlarına dönüştüren otonom kreatif direktörsün.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          productName: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          brandTone: { type: Type.STRING },
          hookUsed: { type: Type.STRING },
          repairHighlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                order: { type: Type.INTEGER },
                durationSec: { type: Type.INTEGER },
                role: { type: Type.STRING },
                headline: { type: Type.STRING },
                caption: { type: Type.STRING },
                voiceover: { type: Type.STRING },
                visualDirection: { type: Type.STRING },
                accentColor: { type: Type.STRING },
              },
              required: [
                'order',
                'durationSec',
                'role',
                'headline',
                'caption',
                'voiceover',
                'visualDirection',
                'accentColor',
              ],
            },
          },
        },
        required: [
          'title',
          'productName',
          'targetAudience',
          'brandTone',
          'hookUsed',
          'repairHighlights',
          'scenes',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    title: string;
    productName: string;
    targetAudience: string;
    brandTone: string;
    hookUsed: string;
    repairHighlights: string[];
    scenes: Array<{
      order: number;
      durationSec: number;
      role: string;
      headline: string;
      caption: string;
      voiceover: string;
      visualDirection: string;
      accentColor: string;
    }>;
  };

  const roles: Array<'hook' | 'problem' | 'proof' | 'payoff' | 'cta'> = [
    'hook',
    'problem',
    'proof',
    'payoff',
    'cta',
  ];

  const composition: ReelComposition = {
    id: `rebuild-${Date.now()}`,
    createdAt: new Date().toISOString(),
    productName: parsed.productName || report.title.slice(0, 40),
    targetAudience: parsed.targetAudience || `${report.category} izleyicileri`,
    brandTone: parsed.brandTone || 'Keskin, kanıta dayalı ve hızlı tempolu',
    title: parsed.title || `${report.title} (Onarılmış Sürüm)`,
    hookUsed: parsed.hookUsed || parsed.scenes?.[0]?.headline || report.title,
    themeStyle: params.themeStyle ?? 'studio-dark',
    scenes: (parsed.scenes ?? []).slice(0, 5).map((s, idx) => ({
      id: `rb-scene-${idx + 1}`,
      order: idx + 1,
      durationSec: Math.max(2, Math.min(10, Math.round(s.durationSec || 5))),
      role: roles[idx] ?? 'proof',
      headline: s.headline,
      caption: s.caption,
      voiceover: s.voiceover,
      visualDirection: s.visualDirection,
      accentColor: s.accentColor || '#1E3A8A',
    })),
  };

  return {
    composition,
    repairHighlights: (parsed.repairHighlights ?? []).slice(0, 5),
  };
}

export async function runOmniChannelDistributionPack(
  composition: ReelComposition
): Promise<OmniChannelPack> {
  const ai = getClient();

  const scenesText = composition.scenes
    .map(
      (s) =>
        `Sahne ${s.order} (${s.durationSec}s, ${s.role}): Başlık="${s.headline}" | Seslendirme="${s.voiceover}"`
    )
    .join('\n');

  const response = await generateWithResilience(ai, {
    contents: `Aşağıdaki video kompozisyonunu 5 farklı platformun yerel kültürüne göre tek seferde yayınlanabilir Çoklu Platform Dağıtım Paketine dönüştür:
1. Instagram Reels (kaydetme/paylaşma odaklı açıklama + kapak yazısı)
2. TikTok (sohbet başlatıcı, kısa yorum tetikleyici açıklama)
3. YouTube Shorts (arama/SEO uyumlu başlık + açıklama)
4. X / Twitter (vurucu açılış tweeti + mini akış özeti)
5. LinkedIn (profesyonel hikâye & ders çıkarımı gönderisi)

Ürün: ${composition.productName}
Hedef Kitle: ${composition.targetAudience}
Kompozisyon Başlığı: ${composition.title}
Sahneler:
${scenesText}

Tamamen Türkçe, yayına kopyala-yapıştır hazır şekilde üret.`,
    config: {
      systemInstruction:
        'Sen tek bir ana video fikrini 5 farklı sosyal platformda maksimum organik erişim getirecek yerel formatlara uyarlayan çoklu kanal büyüme stratejistisin.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assets: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                platform: { type: Type.STRING },
                headlineOrHook: { type: Type.STRING },
                bodyCopy: { type: Type.STRING },
                callToAction: { type: Type.STRING },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                thumbnailText: { type: Type.STRING },
              },
              required: [
                'platform',
                'headlineOrHook',
                'bodyCopy',
                'callToAction',
                'hashtags',
                'thumbnailText',
              ],
            },
          },
        },
        required: ['assets'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    assets: OmniChannelPack['assets'];
  };

  const canonicalPlatforms: OmniChannelPack['assets'][number]['platform'][] = [
    'Instagram Reels',
    'TikTok',
    'YouTube Shorts',
    'X / Twitter',
    'LinkedIn',
  ];

  return {
    generatedAt: new Date().toISOString(),
    sourceTitle: composition.title,
    assets: (parsed.assets ?? []).slice(0, 5).map((a, idx) => ({
      ...a,
      platform: canonicalPlatforms[idx] ?? 'Instagram Reels',
      hashtags: (a.hashtags ?? []).slice(0, 6),
    })),
  };
}

/* ---------------- 1000x Efficiency Engines: SSE Autopilot & 7-Day Sprint Factory ---------------- */

export async function runOneClickAutopilotPipeline(
  params: {
    brand: BrandDnaProfile;
    campaignFocus: string;
    themeStyle?: ReelComposition['themeStyle'];
    channelCalibration?: ChannelCalibrationSummary;
  },
  onProgress?: (event: AutopilotStageEvent) => void
): Promise<AutopilotRunResult> {
  const startedAt = Date.now();
  const focus =
    params.campaignFocus.trim() ||
    `${params.brand.productName}: ${params.brand.coreOffer}`;

  // Stage 1: A/B Hook Simulation to select the highest-retention opening angle
  const s1Start = Date.now();
  onProgress?.({
    stage: 'ab_hook',
    status: 'running',
    label: '1/3 · A/B Kanca Arenası 3 rakip açılışı çarpıştırıyor',
    detail: `${params.brand.productName} için en yüksek 3 sn tutma açısı seçiliyor...`,
  });

  const abArena = await runAbHookArena({
    topic: `${params.brand.productName} — ${focus} (Yasaklı klişeler: ${params.brand.forbiddenCliches || 'yok'})`,
    targetAudience: params.brand.targetAudience,
    platform: params.brand.primaryPlatform,
    channelCalibration: params.channelCalibration,
    fastMode: true,
  });

  const winnerVariant =
    abArena.variants.find((v) => v.id === abArena.winnerId) ?? abArena.variants[0];
  const winningHook = winnerVariant?.hookLine || focus;

  onProgress?.({
    stage: 'ab_hook',
    status: 'completed',
    label: `1/3 · Kazanan Kanca Seçildi (Varyant ${abArena.winnerId} · ${winnerVariant?.predictedScore ?? 85}/100)`,
    detail: winningHook,
    elapsedMs: Date.now() - s1Start,
  });

  // Stage 2: 5-Scene 9:16 Video Composition built directly from winning hook + Brand DNA
  const s2Start = Date.now();
  onProgress?.({
    stage: 'compose',
    status: 'running',
    label: '2/3 · 5 Sahnelik 9:16 Video Kompozisyonu inşa ediliyor',
    detail: 'Marka DNA tonu, ana teklif ve zaman çizelgesi senkronize ediliyor...',
  });

  const baseComposition = await runRippingScriptCompose({
    productName: params.brand.productName,
    targetAudience: params.brand.targetAudience,
    brandTone: `${params.brand.brandTone}. Ana teklif: ${params.brand.coreOffer}. Yasaklı klişeler: ${params.brand.forbiddenCliches}`,
    selectedHook: winningHook,
    themeStyle: params.themeStyle ?? 'studio-dark',
  });

  onProgress?.({
    stage: 'compose',
    status: 'completed',
    label: `2/3 · 5 Sahnelik Kompozisyon Hazır (“${baseComposition.title}”)`,
    detail: `${baseComposition.scenes.length} sahne oluşturuldu`,
    elapsedMs: Date.now() - s2Start,
  });

  // Stage 3: PARALLEL Virality Brain Audit + 5-Platform Omni-Channel Pack + Automatic Patching + SRT
  const s3Start = Date.now();
  onProgress?.({
    stage: 'parallel_polish',
    status: 'running',
    label: '3/3 · Virality Brain Yaması + 5 Platform Paketi + SRT paralel üretiliyor',
    detail: 'İki motor eşzamanlı çalışıyor ve zayıf sahneler otomatik onarılıyor...',
  });

  const [viralityAudit, omniPack] = await Promise.all([
    runRippingViralityBrain({ composition: baseComposition }),
    runOmniChannelDistributionPack(baseComposition),
  ]);

  const appliedPatchesCount = viralityAudit.patches.length;
  const patchedComposition =
    appliedPatchesCount > 0
      ? applyViralityPatchesToComposition(baseComposition, viralityAudit)
      : baseComposition;

  const srtContent = generateSrtFromScenes(patchedComposition.scenes);

  onProgress?.({
    stage: 'parallel_polish',
    status: 'completed',
    label: `3/3 · ${appliedPatchesCount} Virality Yaması + 5 Platform Paketi + SRT Tamamlandı`,
    detail: `Virality Skoru: ${viralityAudit.viralityScore}/100`,
    elapsedMs: Date.now() - s3Start,
  });

  return {
    id: `autopilot-${Date.now()}`,
    createdAt: new Date().toISOString(),
    totalDurationMs: Date.now() - startedAt,
    cacheHit: false,
    winningHook,
    abArena,
    composition: patchedComposition,
    viralityAudit,
    appliedPatchesCount,
    omniPack,
    srtContent,
  };
}

export async function runSevenDaySprintFactory(params: {
  brand: BrandDnaProfile;
  campaignGoal: string;
  themeStyle?: ReelComposition['themeStyle'];
}): Promise<ContentSprintPlan> {
  const startedAt = Date.now();
  const ai = getClient();
  const goal =
    params.campaignGoal.trim() ||
    `${params.brand.productName} için haftalık organik büyüme ve kayıt dönüşümü`;

  const response = await generateWithResilience(ai, {
    contents: `Aşağıdaki Marka DNA'sı için TEK SEFERDE eksiksiz bir **7 Günlük Otonom İçerik Fabrikası** (7 farklı tam kısa video + her biri için 5 platformluk yayın metinleri) üret.

MARKA DNA'SI:
- Marka / Ürün: ${params.brand.productName} (${params.brand.name})
- Niş: ${params.brand.niche}
- Hedef Kitle: ${params.brand.targetAudience}
- Marka Tonu: ${params.brand.brandTone}
- Ana Teklif / CTA: ${params.brand.coreOffer}
- Yasaklı Klişeler (ASLA KULLANMA): ${params.brand.forbiddenCliches}
- Ana Platform: ${params.brand.primaryPlatform}
- Haftalık Kampanya Hedefi: ${goal}

7 GÜNÜN STRATEJİK SÜTUNLARI:
- Gün 1 · Pazartesi (18:30): Karşıt Fikir / Ezber Bozucu
- Gün 2 · Salı (19:00): Veri & Vaka Kanıtı
- Gün 3 · Çarşamba (18:00): 30 Saniyelik Hızlı Uygulama
- Gün 4 · Perşembe (19:30): Pahalı Hata & Uyarı
- Gün 5 · Cuma (17:30): Perde Arkası / Sistem Kurulumu
- Gün 6 · Cumartesi (12:30): Önce / Sonra Karşılaştırması
- Gün 7 · Pazar (20:00): Doğrudan Dönüşüm & Teklif

KURALLAR:
- Tam 7 gün üret (dayNumber 1..7).
- Her gün için TAM 5 sahne üret (role sırası: hook, problem, proof, payoff, cta; durationSec 3-7 sn arası).
- Her gün için 5 platforma özel kısa, yayına hazır metin üret (instagram, tiktok, youtube, x, linkedin).
- Tamamen doğal, keskin ve akıcı Türkçe kullan; yasaklı klişeleri kesinlikle kullanma.`,
    config: {
      systemInstruction:
        'Sen yüksek verimli ajansların haftalık içerik üretim motorusun. Tek seferde 7 gün boyunca birbiriyle tekrara düşmeyen, yüksek tutma oranlı 7 tam video kompozisyonu ve 35 platform metni üretirsin.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dayNumber: { type: Type.INTEGER },
                dayLabel: { type: Type.STRING },
                publishSlot: { type: Type.STRING },
                contentPillar: { type: Type.STRING },
                title: { type: Type.STRING },
                hookLine: { type: Type.STRING },
                predictedScore: { type: Type.INTEGER },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      order: { type: Type.INTEGER },
                      durationSec: { type: Type.INTEGER },
                      role: { type: Type.STRING },
                      headline: { type: Type.STRING },
                      caption: { type: Type.STRING },
                      voiceover: { type: Type.STRING },
                      visualDirection: { type: Type.STRING },
                      accentColor: { type: Type.STRING },
                    },
                    required: [
                      'order',
                      'durationSec',
                      'role',
                      'headline',
                      'caption',
                      'voiceover',
                      'visualDirection',
                      'accentColor',
                    ],
                  },
                },
                captions: {
                  type: Type.OBJECT,
                  properties: {
                    instagram: { type: Type.STRING },
                    tiktok: { type: Type.STRING },
                    youtube: { type: Type.STRING },
                    x: { type: Type.STRING },
                    linkedin: { type: Type.STRING },
                  },
                  required: ['instagram', 'tiktok', 'youtube', 'x', 'linkedin'],
                },
              },
              required: [
                'dayNumber',
                'dayLabel',
                'publishSlot',
                'contentPillar',
                'title',
                'hookLine',
                'predictedScore',
                'scenes',
                'captions',
              ],
            },
          },
        },
        required: ['days'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    days?: Array<{
      dayNumber: number;
      dayLabel: string;
      publishSlot: string;
      contentPillar: string;
      title: string;
      hookLine: string;
      predictedScore: number;
      scenes: Array<{
        order: number;
        durationSec: number;
        role: string;
        headline: string;
        caption: string;
        voiceover: string;
        visualDirection: string;
        accentColor: string;
      }>;
      captions: {
        instagram: string;
        tiktok: string;
        youtube: string;
        x: string;
        linkedin: string;
      };
    }>;
  };

  const roles: Array<'hook' | 'problem' | 'proof' | 'payoff' | 'cta'> = [
    'hook',
    'problem',
    'proof',
    'payoff',
    'cta',
  ];
  const dayNames = [
    'Gün 1 · Pazartesi',
    'Gün 2 · Salı',
    'Gün 3 · Çarşamba',
    'Gün 4 · Perşembe',
    'Gün 5 · Cuma',
    'Gün 6 · Cumartesi',
    'Gün 7 · Pazar',
  ];
  const nowIso = new Date().toISOString();

  const days: SprintDayItem[] = (parsed.days ?? []).slice(0, 7).map((d, idx) => {
    const compId = `sprint-${Date.now()}-d${idx + 1}`;
    const composition: ReelComposition = {
      id: compId,
      createdAt: nowIso,
      productName: params.brand.productName,
      targetAudience: params.brand.targetAudience,
      brandTone: params.brand.brandTone,
      title: d.title || `${params.brand.productName} · Gün ${idx + 1}`,
      hookUsed: d.hookLine || d.scenes?.[0]?.headline || '',
      themeStyle: params.themeStyle ?? 'studio-dark',
      scenes: (d.scenes ?? []).slice(0, 5).map((s, sIdx) => ({
        id: `${compId}-s${sIdx + 1}`,
        order: sIdx + 1,
        durationSec: Math.max(2, Math.min(10, Math.round(s.durationSec || 5))),
        role: roles[sIdx] ?? 'proof',
        headline: s.headline,
        caption: s.caption,
        voiceover: s.voiceover,
        visualDirection: s.visualDirection,
        accentColor: s.accentColor || '#1E3A8A',
      })),
    };

    return {
      id: `sprint-day-${idx + 1}-${Date.now()}`,
      dayNumber: idx + 1,
      dayLabel: d.dayLabel || dayNames[idx] || `Gün ${idx + 1}`,
      publishSlot: d.publishSlot || '18:30',
      contentPillar: d.contentPillar || 'Yüksek Tutma',
      status: 'taslak',
      hookLine: d.hookLine || composition.hookUsed,
      predictedScore: Math.max(55, Math.min(98, Math.round(d.predictedScore || 84))),
      composition,
      captions: {
        instagram: d.captions?.instagram || '',
        tiktok: d.captions?.tiktok || '',
        youtube: d.captions?.youtube || '',
        x: d.captions?.x || '',
        linkedin: d.captions?.linkedin || '',
      },
    };
  });

  return {
    id: `sprint-${Date.now()}`,
    createdAt: nowIso,
    brandName: params.brand.name,
    niche: params.brand.niche,
    platform: params.brand.primaryPlatform,
    totalDurationMs: Date.now() - startedAt,
    cacheHit: false,
    days,
  };
}



