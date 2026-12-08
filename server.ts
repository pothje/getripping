import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  runAbHookArena,
  runLiveTrendRadar,
  runOmniChannelDistributionPack,
  runOneClickAutopilotPipeline,
  runPulseAnalyze,
  runPulseContentStudio,
  runPulseToRippingAutoRebuild,
  runRippingRepurpose,
  runRippingResearch,
  runRippingSceneTts,
  runRippingScriptCompose,
  runRippingViralityBrain,
  runSevenDaySprintFactory,
} from './src/server/geminiService.ts';
import { serverEfficiencyCache } from './src/server/efficiencyCache.ts';
import type {
  BrandDnaProfile,
  ChannelCalibrationSummary,
  ContentStudioRequest,
  PulseAnalysisReport,
  PulseAnalyzeRequest,
  ReelComposition,
  TrackedCreator,
  TtsVoiceName,
} from './src/types/studio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_PLATFORMS = new Set([
  'Instagram Reels',
  'TikTok',
  'YouTube Shorts',
  'YouTube Uzun Form',
]);
const ALLOWED_DEPTHS = new Set(['standard', 'high', 'legendary']);
const ALLOWED_AUDIO_MIMES = new Set(['audio/wav', 'audio/mp3', 'audio/webm']);
const ALLOWED_TTS_VOICES = new Set<TtsVoiceName>([
  'Kore',
  'Puck',
  'Charon',
  'Fenrir',
  'Zephyr',
]);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/pulse/analyze', async (req, res) => {
    try {
      const body = req.body as Partial<PulseAnalyzeRequest>;
      if (
        !body ||
        !body.platform ||
        !ALLOWED_PLATFORMS.has(body.platform) ||
        !body.depth ||
        !ALLOWED_DEPTHS.has(body.depth) ||
        !body.category
      ) {
        res.status(400).json({
          error: 'Geçersiz analiz parametreleri. Platform, kategori ve derinlik zorunludur.',
        });
        return;
      }

      const mode =
        body.mode === 'upload' || body.mode === 'url' ? body.mode : 'demo';

      const audioBase64 =
        typeof body.audioBase64 === 'string' &&
        body.audioBase64.length > 0 &&
        body.audioBase64.length <= 7_500_000
          ? body.audioBase64
          : undefined;

      const audioMimeType =
        body.audioMimeType && ALLOWED_AUDIO_MIMES.has(body.audioMimeType)
          ? body.audioMimeType
          : 'audio/wav';

      const rawCal = body.channelCalibration as Partial<ChannelCalibrationSummary> | undefined;
      const channelCalibration: ChannelCalibrationSummary | undefined =
        rawCal && typeof rawCal.loggedCount === 'number' && rawCal.loggedCount > 0
          ? {
              loggedCount: Math.min(500, Math.round(rawCal.loggedCount)),
              avgActualViews: Math.max(0, Math.round(Number(rawCal.avgActualViews) || 0)),
              avgActualHold3sPct: Math.max(0, Math.min(100, Math.round(Number(rawCal.avgActualHold3sPct) || 0))),
              avgActualCompletionPct: Math.max(0, Math.min(100, Math.round(Number(rawCal.avgActualCompletionPct) || 0))),
              avgPredictedScore: Math.max(0, Math.min(100, Math.round(Number(rawCal.avgPredictedScore) || 0))),
              calibrationNote: String(rawCal.calibrationNote ?? '').slice(0, 300),
            }
          : undefined;

      const report = await runPulseAnalyze({
        mode,
        title: String(body.title ?? '').slice(0, 160),
        platform: body.platform,
        category: body.category,
        depth: body.depth,
        durationSec: Number(body.durationSec ?? 45),
        url: typeof body.url === 'string' ? body.url.slice(0, 500) : undefined,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 4000) : undefined,
        frames: Array.isArray(body.frames) ? body.frames.slice(0, 10) : [],
        audioBase64,
        audioMimeType,
        channelCalibration,
      });

      res.json(report);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Video analizi sırasında hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/pulse/studio', async (req, res) => {
    try {
      const body = req.body as Partial<ContentStudioRequest>;
      if (!body || !body.sourceReportTitle || !body.platform) {
        res.status(400).json({
          error: 'Content Studio için video başlığı ve hedef platform gereklidir.',
        });
        return;
      }

      const result = await runPulseContentStudio({
        sourceReportTitle: String(body.sourceReportTitle).slice(0, 180),
        platform: body.platform,
        category: body.category ?? 'SaaS / Ürün Demosu',
        diagnosticSummary: String(body.diagnosticSummary ?? '').slice(0, 1500),
        dropOffNotes: Array.isArray(body.dropOffNotes)
          ? body.dropOffNotes.map((s) => String(s).slice(0, 400)).slice(0, 8)
          : [],
        creatorInstructions: String(body.creatorInstructions ?? '').slice(0, 1500),
        referenceNotes: String(body.referenceNotes ?? '').slice(0, 2000),
      });

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Content Studio revizyonu üretilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ripping/pipeline', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const action = body?.action;

      if (action === 'research') {
        const niche = String(body.niche ?? '').trim();
        const productBrief = String(body.productBrief ?? '').trim();
        if (!niche || !productBrief) {
          res.status(400).json({ error: 'Niş ve ürün özeti alanları boş bırakılamaz.' });
          return;
        }
        const creators = Array.isArray(body.creators)
          ? (body.creators as TrackedCreator[]).slice(0, 10)
          : [];
        const hooks = await runRippingResearch({ niche, productBrief, creators });
        res.json({ hooks });
        return;
      }

      if (action === 'script') {
        const productName = String(body.productName ?? '').trim();
        const selectedHook = String(body.selectedHook ?? '').trim();
        if (!productName || !selectedHook) {
          res.status(400).json({ error: 'Ürün adı ve seçili kanca gereklidir.' });
          return;
        }
        const composition = await runRippingScriptCompose({
          productName: productName.slice(0, 120),
          targetAudience: String(body.targetAudience ?? 'Büyüme odaklı üreticiler').slice(0, 180),
          brandTone: String(body.brandTone ?? 'Net, kanıta dayalı ve hızlı').slice(0, 120),
          selectedHook: selectedHook.slice(0, 320),
          themeStyle:
            body.themeStyle === 'editorial-light' ||
            body.themeStyle === 'lapis-contrast'
              ? body.themeStyle
              : 'studio-dark',
        });
        res.json({ composition });
        return;
      }

      if (action === 'virality-brain') {
        const composition = body.composition as ReelComposition | undefined;
        if (!composition || !Array.isArray(composition.scenes) || !composition.scenes.length) {
          res.status(400).json({ error: 'Virality Brain için geçerli bir sahne kompozisyonu gereklidir.' });
          return;
        }
        const previewFrameBase64 =
          typeof body.previewFrameBase64 === 'string' &&
          body.previewFrameBase64.length < 2_500_000
            ? body.previewFrameBase64
            : undefined;
        const audit = await runRippingViralityBrain({
          composition,
          previewFrameBase64,
        });
        res.json({ audit });
        return;
      }

      if (action === 'repurpose') {
        const composition = body.composition as ReelComposition | undefined;
        if (!composition || !Array.isArray(composition.scenes)) {
          res.status(400).json({ error: 'Geri dönüşüm için geçerli bir video kompozisyonu gereklidir.' });
          return;
        }
        const pack = await runRippingRepurpose(composition);
        res.json({ pack });
        return;
      }

      res.status(400).json({ error: 'Bilinmeyen boru hattı eylemi.' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Getripping boru hattı çalışırken hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ripping/tts', async (req, res) => {
    try {
      const body = req.body as {
        scenes?: Array<{ id?: string; order?: number; voiceover?: string }>;
        voiceName?: string;
        deliveryStyle?: string;
      };

      if (!body || !Array.isArray(body.scenes) || body.scenes.length === 0) {
        res.status(400).json({
          error: 'Seslendirme için en az bir sahne metni gereklidir.',
        });
        return;
      }

      const voiceName: TtsVoiceName =
        body.voiceName && ALLOWED_TTS_VOICES.has(body.voiceName as TtsVoiceName)
          ? (body.voiceName as TtsVoiceName)
          : 'Kore';

      const sanitizedScenes = body.scenes.slice(0, 8).map((s, idx) => ({
        id: String(s.id ?? `scene-${idx + 1}`).slice(0, 40),
        order: Number(s.order ?? idx + 1),
        voiceover: String(s.voiceover ?? '').trim().slice(0, 500),
      }));

      if (sanitizedScenes.every((s) => !s.voiceover)) {
        res.status(400).json({ error: 'Seslendirilecek sahne metni boş olamaz.' });
        return;
      }

      const tracks = await runRippingSceneTts({
        scenes: sanitizedScenes,
        voiceName,
        deliveryStyle: String(body.deliveryStyle ?? '').slice(0, 140),
      });

      res.json({ tracks });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Seslendirme üretilirken hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/studio/trend-radar', async (req, res) => {
    try {
      const body = req.body as {
        niche?: string;
        platform?: string;
        productBrief?: string;
      };
      const niche = String(body?.niche ?? '').trim();
      if (!niche) {
        res.status(400).json({ error: 'Canlı trend taraması için niş alanı gereklidir.' });
        return;
      }

      const platform = String(body?.platform ?? 'Instagram Reels').trim().slice(0, 50);
      const productBrief = String(body?.productBrief ?? '').trim().slice(0, 500);

      const payload = {
        niche: niche.slice(0, 140),
        platform,
        productBrief,
      };
      const cached = await serverEfficiencyCache.runCached(
        'trend-radar',
        payload,
        () => runLiveTrendRadar(payload),
        { bypassCache: Boolean((body as { bypassCache?: boolean })?.bypassCache) }
      );

      res.json({
        result: cached.value,
        cacheHit: cached.cacheHit,
        elapsedMs: cached.elapsedMs,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Canlı web trend taraması başarısız oldu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/studio/ab-arena', async (req, res) => {
    try {
      const body = req.body as {
        topic?: string;
        targetAudience?: string;
        platform?: string;
        customHooks?: string[];
        channelCalibration?: ChannelCalibrationSummary;
      };
      const topic = String(body?.topic ?? '').trim();
      if (!topic) {
        res.status(400).json({ error: 'A/B Kanca Arenası için video konusu gereklidir.' });
        return;
      }

      const customHooks = Array.isArray(body?.customHooks)
        ? body.customHooks
            .map((h) => String(h ?? '').trim().slice(0, 260))
            .filter(Boolean)
            .slice(0, 3)
        : [];

      const arenaPayload = {
        topic: topic.slice(0, 260),
        targetAudience: String(
          body?.targetAudience ?? 'Kısa video izleyicileri ve girişimciler'
        ).slice(0, 180),
        platform: String(body?.platform ?? 'Instagram Reels').slice(0, 50),
        customHooks,
        channelCalibration:
          body?.channelCalibration &&
          typeof body.channelCalibration.loggedCount === 'number' &&
          body.channelCalibration.loggedCount > 0
            ? body.channelCalibration
            : undefined,
      };
      const cached = await serverEfficiencyCache.runCached(
        'ab-arena',
        arenaPayload,
        () => runAbHookArena(arenaPayload),
        { bypassCache: Boolean((body as { bypassCache?: boolean })?.bypassCache) }
      );

      res.json({
        arena: cached.value,
        cacheHit: cached.cacheHit,
        elapsedMs: cached.elapsedMs,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'A/B Kanca Arenası simülasyonu başarısız oldu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/studio/auto-rebuild', async (req, res) => {
    try {
      const body = req.body as {
        report?: PulseAnalysisReport;
        themeStyle?: ReelComposition['themeStyle'];
      };
      const report = body?.report;
      if (!report || typeof report.title !== 'string' || !Array.isArray(report.dropOffIssues)) {
        res.status(400).json({
          error: 'Otomatik onarım için geçerli bir PulseBoost analiz raporu gereklidir.',
        });
        return;
      }

      const themeStyle: ReelComposition['themeStyle'] =
        body.themeStyle === 'editorial-light' || body.themeStyle === 'lapis-contrast'
          ? body.themeStyle
          : 'studio-dark';

      const rebuilt = await runPulseToRippingAutoRebuild({
        report,
        themeStyle,
      });

      res.json(rebuilt);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Teşhisten otonom video inşası sırasında hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/studio/omni-pack', async (req, res) => {
    try {
      const body = req.body as { composition?: ReelComposition };
      const composition = body?.composition;
      if (!composition || !Array.isArray(composition.scenes) || composition.scenes.length === 0) {
        res.status(400).json({
          error: 'Çoklu platform paketi için geçerli bir sahne kompozisyonu gereklidir.',
        });
        return;
      }

      const cached = await serverEfficiencyCache.runCached(
        'omni-pack',
        { title: composition.title, scenes: composition.scenes.map((s) => s.voiceover) },
        () => runOmniChannelDistributionPack(composition)
      );
      res.json({
        pack: cached.value,
        cacheHit: cached.cacheHit,
        elapsedMs: cached.elapsedMs,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Çoklu platform dağıtım paketi üretilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/studio/autopilot-stream', async (req, res) => {
    const body = req.body as {
      brand?: BrandDnaProfile;
      campaignFocus?: string;
      themeStyle?: ReelComposition['themeStyle'];
      channelCalibration?: ChannelCalibrationSummary;
    };

    const brand = body?.brand;
    if (!brand || typeof brand.productName !== 'string' || !brand.productName.trim()) {
      res.status(400).json({ error: 'Otopilot için geçerli bir Marka DNA profili gereklidir.' });
      return;
    }

    const sanitizedBrand: BrandDnaProfile = {
      id: String(brand.id ?? 'brand-custom').slice(0, 40),
      name: String(brand.name ?? brand.productName).trim().slice(0, 80),
      productName: brand.productName.trim().slice(0, 80),
      niche: String(brand.niche ?? 'Dijital Büyüme').trim().slice(0, 140),
      targetAudience: String(brand.targetAudience ?? 'Kısa video izleyicileri').trim().slice(0, 180),
      brandTone: String(brand.brandTone ?? 'Keskin ve kanıta dayalı').trim().slice(0, 140),
      coreOffer: String(brand.coreOffer ?? '').trim().slice(0, 180),
      forbiddenCliches: String(brand.forbiddenCliches ?? '').trim().slice(0, 180),
      primaryPlatform:
        brand.primaryPlatform === 'TikTok' ||
        brand.primaryPlatform === 'YouTube Shorts' ||
        brand.primaryPlatform === 'LinkedIn Video'
          ? brand.primaryPlatform
          : 'Instagram Reels',
    };

    const themeStyle: ReelComposition['themeStyle'] =
      body.themeStyle === 'editorial-light' || body.themeStyle === 'lapis-contrast'
        ? body.themeStyle
        : 'studio-dark';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await runOneClickAutopilotPipeline(
        {
          brand: sanitizedBrand,
          campaignFocus: String(body.campaignFocus ?? '').trim().slice(0, 260),
          themeStyle,
          channelCalibration:
            body.channelCalibration &&
            typeof body.channelCalibration.loggedCount === 'number' &&
            body.channelCalibration.loggedCount > 0
              ? body.channelCalibration
              : undefined,
        },
        (progress) => sendEvent('progress', progress)
      );

      sendEvent('result', { result });
      res.end();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Tek Tıkla Otopilot boru hattı başarısız oldu.';
      sendEvent('error', { error: message });
      res.end();
    }
  });

  app.post('/api/studio/sprint-factory', async (req, res) => {
    try {
      const body = req.body as {
        brand?: BrandDnaProfile;
        campaignGoal?: string;
        themeStyle?: ReelComposition['themeStyle'];
        bypassCache?: boolean;
      };
      const brand = body?.brand;
      if (!brand || typeof brand.productName !== 'string' || !brand.productName.trim()) {
        res.status(400).json({
          error: '7 Günlük İçerik Fabrikası için geçerli bir Marka DNA profili gereklidir.',
        });
        return;
      }

      const sanitizedBrand: BrandDnaProfile = {
        id: String(brand.id ?? 'brand-custom').slice(0, 40),
        name: String(brand.name ?? brand.productName).trim().slice(0, 80),
        productName: brand.productName.trim().slice(0, 80),
        niche: String(brand.niche ?? 'Dijital Büyüme').trim().slice(0, 140),
        targetAudience: String(brand.targetAudience ?? 'Kısa video izleyicileri').trim().slice(0, 180),
        brandTone: String(brand.brandTone ?? 'Keskin ve kanıta dayalı').trim().slice(0, 140),
        coreOffer: String(brand.coreOffer ?? '').trim().slice(0, 180),
        forbiddenCliches: String(brand.forbiddenCliches ?? '').trim().slice(0, 180),
        primaryPlatform:
          brand.primaryPlatform === 'TikTok' ||
          brand.primaryPlatform === 'YouTube Shorts' ||
          brand.primaryPlatform === 'LinkedIn Video'
            ? brand.primaryPlatform
            : 'Instagram Reels',
      };

      const themeStyle: ReelComposition['themeStyle'] =
        body.themeStyle === 'editorial-light' || body.themeStyle === 'lapis-contrast'
          ? body.themeStyle
          : 'studio-dark';
      const campaignGoal = String(body.campaignGoal ?? '').trim().slice(0, 260);

      const cached = await serverEfficiencyCache.runCached(
        'sprint-factory',
        { brand: sanitizedBrand, campaignGoal, themeStyle },
        () =>
          runSevenDaySprintFactory({
            brand: sanitizedBrand,
            campaignGoal,
            themeStyle,
          }),
        { bypassCache: Boolean(body.bypassCache) }
      );

      res.json({
        plan: {
          ...cached.value,
          cacheHit: cached.cacheHit,
          totalDurationMs: cached.elapsedMs,
        },
        cacheHit: cached.cacheHit,
        elapsedMs: cached.elapsedMs,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '7 Günlük İçerik Fabrikası üretilemedi.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
