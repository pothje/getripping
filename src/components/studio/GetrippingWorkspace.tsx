import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Brain,
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AutoRebuildMetadata,
  MinedHookPattern,
  OmniChannelPack,
  ReelComposition,
  RepurposePack,
  SceneTtsAudio,
  TrackedCreator,
  TrialReelExperiment,
  TtsVoiceName,
  ViralityBrainAudit,
} from '../../types/studio';
import { concatenateWavBuffers } from '../../utils/audioTools';
import { generateSrtFromScenes } from '../../utils/growthOsLogic';
import {
  recordReelCompositionToWebm,
  renderReelSceneToCanvas,
  resizeImageFileToDataUrl,
} from '../../utils/mediaTools';
import {
  applyViralityPatchesToComposition,
  evaluateTrialReelOutcome,
} from '../../utils/studioLogic';

type RippingStage = 'research' | 'compose' | 'virality' | 'trial' | 'repurpose';

const TTS_VOICE_OPTIONS: { value: TtsVoiceName; label: string }[] = [
  { value: 'Kore', label: 'Kore · Net & Dengeli' },
  { value: 'Puck', label: 'Puck · Enerjik & Hızlı' },
  { value: 'Charon', label: 'Charon · Derin & Otoriter' },
  { value: 'Fenrir', label: 'Fenrir · Dinamik & Vurgulu' },
  { value: 'Zephyr', label: 'Zephyr · Akıcı & Samimi' },
];

const STAGES: { id: RippingStage; index: string; label: string }[] = [
  { id: 'research', index: '01', label: 'Rakip & Kanca' },
  { id: 'compose', index: '02', label: 'Senaryo & Render' },
  { id: 'virality', index: '03', label: 'Virality Brain' },
  { id: 'trial', index: '04', label: 'Trial Reels' },
  { id: 'repurpose', index: '05', label: 'Karusel & Döngü' },
];

interface GetrippingWorkspaceProps {
  creators: TrackedCreator[];
  minedHooks: MinedHookPattern[];
  composition: ReelComposition;
  trialReels: TrialReelExperiment[];
  onCreatorsChange: (next: TrackedCreator[]) => void;
  onMinedHooksChange: (next: MinedHookPattern[]) => void;
  onCompositionChange: (next: ReelComposition) => void;
  onTrialReelsChange: (next: TrialReelExperiment[]) => void;
  incomingHookSignal?: {
    hook: string;
    productHint?: string;
    audienceHint?: string;
    nonce: number;
  } | null;
  autoRebuildMeta?: AutoRebuildMetadata | null;
  onDismissRebuildMeta?: () => void;
}

export function GetrippingWorkspace({
  creators,
  minedHooks,
  composition,
  trialReels,
  onCreatorsChange,
  onMinedHooksChange,
  onCompositionChange,
  onTrialReelsChange,
  incomingHookSignal,
  autoRebuildMeta,
  onDismissRebuildMeta,
}: GetrippingWorkspaceProps) {
  const [stage, setStage] = useState<RippingStage>('compose');

  // Stage 1: Research state
  const [niche, setNiche] = useState<string>('SaaS & Yapay Zekâ Büyüme Pazarlaması');
  const [productBrief, setProductBrief] = useState<string>(
    'MetricFlow: SaaS kurucuları için tek tıkla kanca testi ve dönüşüm izleme aracı'
  );
  const [newHandle, setNewHandle] = useState<string>('');
  const [newFormat, setNewFormat] = useState<string>('');
  const [researchLoading, setResearchLoading] = useState<boolean>(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  // Stage 2: Compose & Canvas Player state
  const [productName, setProductName] = useState<string>(composition.productName);
  const [targetAudience, setTargetAudience] = useState<string>(
    composition.targetAudience
  );
  const [brandTone, setBrandTone] = useState<string>(composition.brandTone);
  const [selectedHook, setSelectedHook] = useState<string>(composition.hookUsed);
  const [themeStyle, setThemeStyle] = useState<ReelComposition['themeStyle']>(
    composition.themeStyle
  );
  const [composeLoading, setComposeLoading] = useState<boolean>(false);
  const [composeError, setComposeError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playTimeSec, setPlayTimeSec] = useState<number>(0.8);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState<number>(0);
  const [exportingVideo, setExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  // Gemini TTS voiceover & per-scene B-roll state
  const [ttsVoice, setTtsVoice] = useState<TtsVoiceName>('Kore');
  const [ttsTracks, setTtsTracks] = useState<SceneTtsAudio[]>([]);
  const [ttsLoading, setTtsLoading] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [previewAudioSceneId, setPreviewAudioSceneId] = useState<string | null>(null);
  const [bgUploadError, setBgUploadError] = useState<string | null>(null);
  const [bgImageTick, setBgImageTick] = useState<number>(0);

  // Stage 3: Virality Brain state
  const [viralityLoading, setViralityLoading] = useState<boolean>(false);
  const [viralityError, setViralityError] = useState<string | null>(null);
  const [audit, setAudit] = useState<ViralityBrainAudit | null>(null);
  const [patchesApplied, setPatchesApplied] = useState<boolean>(false);

  // Stage 5: Repurpose & Omni-Channel Pack state
  const [repurposeLoading, setRepurposeLoading] = useState<boolean>(false);
  const [repurposeError, setRepurposeError] = useState<string | null>(null);
  const [repurposePack, setRepurposePack] = useState<RepurposePack | null>(null);
  const [omniLoading, setOmniLoading] = useState<boolean>(false);
  const [omniError, setOmniError] = useState<string | null>(null);
  const [omniPack, setOmniPack] = useState<OmniChannelPack | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  const lastSyncedCompIdRef = useRef<string>(composition.id);

  // Sync form controls whenever a new composition arrives externally (e.g. Auto-Rebuild from PulseBoost)
  useEffect(() => {
    if (lastSyncedCompIdRef.current !== composition.id) {
      lastSyncedCompIdRef.current = composition.id;
      setProductName(composition.productName);
      setTargetAudience(composition.targetAudience);
      setBrandTone(composition.brandTone);
      setSelectedHook(composition.hookUsed);
      setThemeStyle(composition.themeStyle);
      setTtsTracks([]);
      setTtsError(null);
      setAudit(null);
      setOmniPack(null);
      setPlayTimeSec(0.5);
      setSelectedSceneIdx(0);
      setStage('compose');
    }
  }, [composition]);

  // Accept incoming hook transferred from Command Center (Live Trend Radar or A/B Arena)
  useEffect(() => {
    if (!incomingHookSignal?.hook) return;
    setSelectedHook(incomingHookSignal.hook);
    if (incomingHookSignal.productHint) {
      setProductName(incomingHookSignal.productHint);
    }
    if (incomingHookSignal.audienceHint) {
      setTargetAudience(incomingHookSignal.audienceHint);
    }
    setStage('compose');
  }, [incomingHookSignal]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const bgImageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastPlayedSceneIdRef = useRef<string | null>(null);

  const totalDurationSec = composition.scenes.reduce(
    (sum, s) => sum + Math.max(2, s.durationSec),
    0
  );

  const stopActiveAudio = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    setPreviewAudioSceneId(null);
  };

  // Preload uploaded per-scene B-roll / product screenshots into HTMLImageElement cache
  useEffect(() => {
    let cancelled = false;
    composition.scenes.forEach((scene) => {
      const existing = bgImageCacheRef.current[scene.id];
      if (!scene.bgImageDataUrl) {
        if (existing) {
          delete bgImageCacheRef.current[scene.id];
          setBgImageTick((t) => t + 1);
        }
        return;
      }
      if (existing && existing.src === scene.bgImageDataUrl) {
        return;
      }
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          bgImageCacheRef.current[scene.id] = img;
          setBgImageTick((t) => t + 1);
        }
      };
      img.src = scene.bgImageDataUrl;
    });

    return () => {
      cancelled = true;
    };
  }, [composition.scenes]);

  // Draw current frame to 9:16 preview canvas whenever composition, playTime, theme, or B-roll changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || composition.scenes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let acc = 0;
    let activeScene = composition.scenes[0];
    let localProgress = 0.4;

    for (const s of composition.scenes) {
      const dur = Math.max(2, s.durationSec);
      if (
        playTimeSec <= acc + dur ||
        s === composition.scenes[composition.scenes.length - 1]
      ) {
        activeScene = s;
        localProgress = Math.max(0, Math.min(1, (playTimeSec - acc) / dur));
        break;
      }
      acc += dur;
    }

    renderReelSceneToCanvas(
      ctx,
      canvas.width,
      canvas.height,
      { ...composition, themeStyle },
      activeScene,
      localProgress,
      playTimeSec,
      totalDurationSec,
      bgImageCacheRef.current[activeScene.id] ?? null
    );
  }, [composition, playTimeSec, themeStyle, totalDurationSec, stage, bgImageTick]);

  // Synchronized live Gemini TTS playback when player is running
  useEffect(() => {
    if (!isPlaying || stage !== 'compose') {
      lastPlayedSceneIdRef.current = null;
      if (activeAudioRef.current && previewAudioSceneId === null) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      return;
    }

    if (ttsTracks.length === 0 || composition.scenes.length === 0) return;

    let acc = 0;
    let activeScene = composition.scenes[0];
    for (const s of composition.scenes) {
      const dur = Math.max(2, s.durationSec);
      if (
        playTimeSec <= acc + dur ||
        s === composition.scenes[composition.scenes.length - 1]
      ) {
        activeScene = s;
        break;
      }
      acc += dur;
    }

    if (lastPlayedSceneIdRef.current === activeScene.id) return;
    lastPlayedSceneIdRef.current = activeScene.id;

    const track = ttsTracks.find((t) => t.sceneId === activeScene.id);
    if (!track?.audioBase64) return;

    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
    }
    const audio = new Audio(`data:audio/wav;base64,${track.audioBase64}`);
    activeAudioRef.current = audio;
    audio.play().catch(() => {
      // Autoplay restriction handled cleanly
    });
  }, [isPlaying, playTimeSec, ttsTracks, composition.scenes, stage, previewAudioSceneId]);

  useEffect(() => {
    return () => {
      stopActiveAudio();
    };
  }, []);

  // Playback animation loop (only runs while playing)
  useEffect(() => {
    if (!isPlaying) {
      lastFrameTimeRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const deltaSec = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;

      setPlayTimeSec((prev) => {
        const next = prev + deltaSec;
        if (next >= totalDurationSec) {
          lastPlayedSceneIdRef.current = null;
          return 0;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isPlaying, totalDurationSec]);

  const handleAddCreator = () => {
    const cleanHandle = newHandle.trim();
    if (!cleanHandle) return;
    const formatted = cleanHandle.startsWith('@')
      ? cleanHandle
      : `@${cleanHandle}`;
    onCreatorsChange([
      {
        id: `cr-${Date.now()}`,
        handle: formatted,
        niche: niche || 'Genel Niş',
        avgViews: 'Yeni takip',
        topFormat: newFormat.trim() || 'Kısa form Reels formatı',
      },
      ...creators,
    ]);
    setNewHandle('');
    setNewFormat('');
  };

  const handleRunResearch = async () => {
    setResearchError(null);
    setResearchLoading(true);
    try {
      const res = await fetch('/api/ripping/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'research',
          niche,
          productBrief,
          creators,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Rakip taraması başarısız oldu.');
      }
      if (Array.isArray(data.hooks) && data.hooks.length > 0) {
        onMinedHooksChange(data.hooks);
      }
    } catch (err) {
      setResearchError(
        err instanceof Error ? err.message : 'Kanca madenciliği hatası.'
      );
    } finally {
      setResearchLoading(false);
    }
  };

  const handleComposeReel = async (overrideHook?: string) => {
    const hookToUse = (overrideHook ?? selectedHook).trim();
    if (!hookToUse) {
      setComposeError('Lütfen bir açılış kancası seçin veya yazın.');
      return;
    }

    setComposeError(null);
    setComposeLoading(true);
    setAudit(null);
    setPatchesApplied(false);

    try {
      const res = await fetch('/api/ripping/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'script',
          productName,
          targetAudience,
          brandTone,
          selectedHook: hookToUse,
          themeStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Kompozisyon üretilemedi.');
      }
      onCompositionChange(data.composition);
      setTtsTracks([]);
      setTtsError(null);
      stopActiveAudio();
      setSelectedHook(hookToUse);
      setPlayTimeSec(0.5);
      setSelectedSceneIdx(0);
      setStage('compose');
    } catch (err) {
      setComposeError(
        err instanceof Error ? err.message : 'Senaryo üretimi başarısız oldu.'
      );
    } finally {
      setComposeLoading(false);
    }
  };

  const handleUpdateSceneField = (
    sceneIdx: number,
    field: 'headline' | 'caption' | 'voiceover' | 'durationSec' | 'bgImageDataUrl',
    value: string | number | undefined
  ) => {
    const updated = composition.scenes.map((scene, idx) =>
      idx === sceneIdx ? { ...scene, [field]: value } : scene
    );
    onCompositionChange({
      ...composition,
      themeStyle,
      scenes: updated,
    });
  };

  const handleSceneBgUpload = async (
    sceneIdx: number,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBgUploadError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 720);
      handleUpdateSceneField(sceneIdx, 'bgImageDataUrl', dataUrl);
    } catch (err) {
      setBgUploadError(
        err instanceof Error ? err.message : 'Görsel yüklenemedi.'
      );
    }
  };

  const handleGenerateTts = async () => {
    setTtsError(null);
    setTtsLoading(true);
    setIsPlaying(false);
    stopActiveAudio();

    try {
      const res = await fetch('/api/ripping/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: composition.scenes.map((s) => ({
            id: s.id,
            order: s.order,
            voiceover: s.voiceover,
          })),
          voiceName: ttsVoice,
          deliveryStyle: brandTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini TTS seslendirme üretilemedi.');
      }

      const generatedTracks = (data.tracks ?? []) as SceneTtsAudio[];
      setTtsTracks(generatedTracks);

      // Sync each scene's durationSec to match its actual spoken WAV duration
      const byScene = new Map<string, SceneTtsAudio>();
      generatedTracks.forEach((t) => byScene.set(t.sceneId, t));
      const syncedScenes = composition.scenes.map((scene) => {
        const track = byScene.get(scene.id);
        if (!track || !track.durationSec) return scene;
        const nextDur = Math.max(2, Math.min(12, Math.ceil(track.durationSec + 0.35)));
        return { ...scene, durationSec: nextDur };
      });
      onCompositionChange({
        ...composition,
        themeStyle,
        scenes: syncedScenes,
      });
    } catch (err) {
      setTtsError(
        err instanceof Error ? err.message : 'Seslendirme üretimi başarısız oldu.'
      );
    } finally {
      setTtsLoading(false);
    }
  };

  const handlePreviewSceneAudio = (sceneId: string) => {
    if (previewAudioSceneId === sceneId) {
      stopActiveAudio();
      return;
    }

    const track = ttsTracks.find((t) => t.sceneId === sceneId);
    if (!track?.audioBase64) return;

    setIsPlaying(false);
    stopActiveAudio();
    const audio = new Audio(`data:audio/wav;base64,${track.audioBase64}`);
    activeAudioRef.current = audio;
    setPreviewAudioSceneId(sceneId);
    audio.onended = () => {
      setPreviewAudioSceneId(null);
      activeAudioRef.current = null;
    };
    audio.play().catch(() => {
      setPreviewAudioSceneId(null);
    });
  };

  const handleDownloadFullWav = () => {
    const orderedWavs = composition.scenes
      .map((s) => ttsTracks.find((t) => t.sceneId === s.id)?.audioBase64)
      .filter((v): v is string => Boolean(v));
    if (orderedWavs.length === 0) return;

    const blob = concatenateWavBuffers(orderedWavs);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${composition.id}-seslendirme-${ttsVoice.toLowerCase()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportVideo = async () => {
    setExportMessage(null);
    setExportingVideo(true);
    setExportProgress(0);
    setIsPlaying(false);
    stopActiveAudio();

    try {
      const blob = await recordReelCompositionToWebm(
        { ...composition, themeStyle },
        {
          onProgress: (pct) => setExportProgress(pct),
          ttsTracks,
        }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${composition.id}-720p-reels${ttsTracks.length > 0 ? '-sesli' : ''}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportMessage(
        ttsTracks.length > 0
          ? `720×1280 sesli video (.webm · ${totalDurationSec}s gerçek süre) indirildi.`
          : `720×1280 video (.webm · ${totalDurationSec}s gerçek süre) indirildi.`
      );
    } catch (err) {
      setExportMessage(
        err instanceof Error ? err.message : 'Video dışa aktarımı başarısız.'
      );
    } finally {
      setExportingVideo(false);
    }
  };

  const handleRunViralityBrain = async () => {
    setViralityError(null);
    setViralityLoading(true);
    setPatchesApplied(false);

    let previewFrameBase64: string | undefined;
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.72);
      previewFrameBase64 = dataUrl.split(',')[1];
    }

    try {
      const res = await fetch('/api/ripping/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'virality-brain',
          composition: { ...composition, themeStyle },
          previewFrameBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Virality Brain değerlendirmesi başarısız.');
      }
      setAudit(data.audit as ViralityBrainAudit);
      setStage('virality');
    } catch (err) {
      setViralityError(
        err instanceof Error ? err.message : 'Virality Brain hatası.'
      );
    } finally {
      setViralityLoading(false);
    }
  };

  const handleApplyViralityPatches = () => {
    if (!audit) return;
    const patched = applyViralityPatchesToComposition(
      { ...composition, themeStyle },
      audit
    );
    onCompositionChange(patched);
    setSelectedHook(patched.hookUsed);
    setPatchesApplied(true);
  };

  const handlePublishTrialReel = () => {
    const score = audit?.viralityScore ?? 78;
    const holdRate3sPct = Math.min(92, Math.max(52, Math.round(score * 0.88)));
    const nonFollowerViews = 1800 + score * 45;
    const saves = Math.round(nonFollowerViews * (score >= 80 ? 0.032 : 0.018));
    const shares = Math.round(nonFollowerViews * (score >= 80 ? 0.019 : 0.009));

    const outcome = evaluateTrialReelOutcome({
      viralityScore: score,
      holdRate3sPct,
      saves,
      shares,
      nonFollowerViews,
    });

    const experiment: TrialReelExperiment = {
      id: `tr-${Date.now()}`,
      compositionId: composition.id,
      title: composition.title,
      hookUsed: composition.scenes[0]?.headline ?? composition.hookUsed,
      viralityScore: score,
      publishedAt: new Date().toISOString(),
      nonFollowerViews,
      holdRate3sPct,
      saves,
      shares,
      status: outcome.status,
      recommendationNote: outcome.recommendationNote,
    };

    onTrialReelsChange([experiment, ...trialReels]);
    setStage('trial');
  };

  const handleRunRepurpose = async () => {
    setRepurposeError(null);
    setRepurposeLoading(true);
    try {
      const res = await fetch('/api/ripping/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'repurpose',
          composition: { ...composition, themeStyle },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Karusel ve kanca geri dönüşümü başarısız.');
      }
      setRepurposePack(data.pack as RepurposePack);
      setStage('repurpose');
    } catch (err) {
      setRepurposeError(
        err instanceof Error ? err.message : 'Geri dönüşüm hatası.'
      );
    } finally {
      setRepurposeLoading(false);
    }
  };

  const handleExportSrt = () => {
    const srtContent = generateSrtFromScenes(composition.scenes);
    if (!srtContent) return;
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${composition.id}-altyazi.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportMessage('Zaman kodlu altyazı dosyası (.srt) indirildi.');
  };

  const handleRunOmniPack = async () => {
    setOmniError(null);
    setOmniLoading(true);
    try {
      const res = await fetch('/api/studio/omni-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          composition: { ...composition, themeStyle },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Çoklu platform paketi üretilemedi.');
      }
      setOmniPack(data.pack as OmniChannelPack);
      setStage('repurpose');
    } catch (err) {
      setOmniError(
        err instanceof Error ? err.message : 'Çoklu platform dağıtım hatası.'
      );
    } finally {
      setOmniLoading(false);
    }
  };

  const handleCopyAssetText = async (platform: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlatform(platform);
      window.setTimeout(() => setCopiedPlatform(null), 2000);
    } catch {
      // Clipboard fallback ignored gracefully
    }
  };

  const activeSceneForEdit =
    composition.scenes[selectedSceneIdx] ?? composition.scenes[0];

  return (
    <div className="space-y-6">
      {/* Workspace Header & 5-Stage Autonomous Pipeline Rail */}
      <div className="flex flex-col gap-4 pb-5 border-b border-[#E5DFD3]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1">
              <span className="font-semibold text-[#1E3A8A]">
                Getripping Engine
              </span>
              <span aria-hidden="true">·</span>
              <span>Otonom Reels Üretimi, Virality Brain ve Trial Reels Döngüsü</span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917]">
              5 Aşamalı Otonom Video Büyüme Boru Hattı
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={viralityLoading}
              onClick={handleRunViralityBrain}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {viralityLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Virality Brain ile Puanla</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Getripping boru hattı aşamaları"
          className="grid grid-cols-2 sm:grid-cols-5 gap-2"
        >
          {STAGES.map((st) => {
            const active = stage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => setStage(st.id)}
                className={`flex items-baseline gap-2 px-3.5 py-2.5 text-left rounded-sm border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FFFFFF] border-[#1E3A8A] text-[#1C1917]'
                    : 'bg-[#F5F2EB] border-[#E5DFD3] text-[#57534E] hover:bg-[#FFFFFF]'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold tabular-figures ${
                    active ? 'text-[#1E3A8A]' : 'text-[#78716C]'
                  }`}
                >
                  {st.index}
                </span>
                <span className="text-xs font-medium truncate">{st.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* STAGE 01: Creator Tracking & Hook Mining */}
      {stage === 'research' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-5">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                Niş & Rakip Hesap Takibi
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Takip edilen kazanan Instagram hesaplarını ve ürün özetinizi girin;
                yapay zekâ psikoloji tabanlı kancaları çıkarsın.
              </p>
            </div>

            <div>
              <label
                htmlFor="ripping-niche"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Hedef Niş
              </label>
              <input
                id="ripping-niche"
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="ripping-brief"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Ürün / SaaS Özeti
              </label>
              <textarea
                id="ripping-brief"
                rows={3}
                value={productBrief}
                onChange={(e) => setProductBrief(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917]"
              />
            </div>

            <div className="pt-4 border-t border-[#ECE7DC] space-y-3">
              <div className="text-xs font-semibold text-[#1C1917]">
                Takip Edilen Rakip Üreticiler ({creators.length})
              </div>
              <div className="divide-y divide-[#ECE7DC] border-y border-[#ECE7DC]">
                {creators.map((c) => (
                  <div
                    key={c.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-[#1E3A8A]">
                        {c.handle}{' '}
                        <span className="text-[#78716C] font-normal">
                          · ort. {c.avgViews}
                        </span>
                      </div>
                      <div className="text-[#57534E] truncate">{c.topFormat}</div>
                    </div>
                    <button
                      type="button"
                      aria-label={`${c.handle} hesabını takipten çıkar`}
                      onClick={() =>
                        onCreatorsChange(creators.filter((item) => item.id !== c.id))
                      }
                      className="p-1.5 text-[#78716C] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Yeni rakip hesap kullanıcı adı"
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="@hesapadi"
                  className="px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm"
                />
                <input
                  type="text"
                  aria-label="Rakibin kazanan video formatı"
                  value={newFormat}
                  onChange={(e) => setNewFormat(e.target.value)}
                  placeholder="Kazanan format notu"
                  className="px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleAddCreator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rakip Hesap Ekle</span>
              </button>
            </div>

            {researchError && (
              <div
                role="alert"
                className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
              >
                {researchError}
              </div>
            )}

            <button
              type="button"
              disabled={researchLoading}
              onClick={handleRunResearch}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 cursor-pointer"
            >
              {researchLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Niş Kancaları Taranıyor...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Niş Kancalarını Tara (AI)</span>
                </>
              )}
            </button>
          </div>

          <div className="xl:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
            <h2 className="font-editorial text-xl font-medium text-[#1C1917] mb-4">
              Çıkarılan Psikoloji Tabanlı Kanca Havuzu ({minedHooks.length})
            </h2>
            <div className="divide-y divide-[#ECE7DC]">
              {minedHooks.map((hook) => (
                <div
                  key={hook.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#78716C] font-mono">
                      {hook.sourceHandle} · {hook.psychologicalTrigger} · 3sn Tutma:{' '}
                      <strong className="text-[#1E3A8A]">
                        {hook.estimatedHoldRate}
                      </strong>
                    </div>
                    <p className="text-sm font-semibold text-[#1C1917] leading-snug">
                      &ldquo;{hook.hookTemplate}&rdquo;
                    </p>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {hook.whyItWorks}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={composeLoading}
                    onClick={() => handleComposeReel(hook.hookTemplate)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Bu Kancayla Üret</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STAGE 02: Script Synthesis + Programmatic 9:16 Video Engine */}
      {stage === 'compose' && (
        <div className="space-y-5">
          {autoRebuildMeta && (
            <div
              data-testid="auto-rebuild-banner"
              className="bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm p-5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#0F5132]">
                    PULSEBOOST → GETRIPPING OTOMATİK ONARIM TAMAMLANDI
                  </div>
                  <p className="text-sm font-medium text-[#1C1917] mt-0.5">
                    “{autoRebuildMeta.sourceTitle}” ({autoRebuildMeta.previousScore}/100) raporundaki{' '}
                    {autoRebuildMeta.fixedDropOffCount} düşüş noktası giderilerek 5 sahnelik yeni video inşa edildi.
                  </p>
                </div>
                {onDismissRebuildMeta && (
                  <button
                    type="button"
                    aria-label="Onarım özetini kapat"
                    onClick={onDismissRebuildMeta}
                    className="p-1 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {autoRebuildMeta.repairHighlights.length > 0 && (
                <ul className="space-y-1 text-xs text-[#264734]">
                  {autoRebuildMeta.repairHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#0F5132]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Prompt & Scene Editor */}
            <div className="xl:col-span-7 space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                    Otonom Senaryo ve Sahne Üreticisi
                  </h2>
                  <span className="font-mono text-xs text-[#78716C] tabular-figures">
                    Toplam Süre: {totalDurationSec}s · {composition.scenes.length} sahne
                  </span>
                </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="comp-product"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Ürün / Marka
                  </label>
                  <input
                    id="comp-product"
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="comp-audience"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Hedef Kitle
                  </label>
                  <input
                    id="comp-audience"
                    type="text"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="comp-tone"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Marka Tonu
                  </label>
                  <input
                    id="comp-tone"
                    type="text"
                    value={brandTone}
                    onChange={(e) => setBrandTone(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="comp-hook"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Açılış Kancası (Hook)
                </label>
                <input
                  id="comp-hook"
                  type="text"
                  value={selectedHook}
                  onChange={(e) => setSelectedHook(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#78716C] mr-1">Görsel Tema:</span>
                  {(
                    [
                      { id: 'studio-dark', label: 'Studio Koyu' },
                      { id: 'editorial-light', label: 'Editoryal Açık' },
                      { id: 'lapis-contrast', label: 'Lapis Kontrast' },
                    ] as { id: ReelComposition['themeStyle']; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={themeStyle === t.id}
                      onClick={() => setThemeStyle(t.id)}
                      className={`px-2.5 py-1 text-xs rounded-sm border whitespace-nowrap cursor-pointer ${
                        themeStyle === t.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#FAF8F4] text-[#57534E] border-[#D6CEBE]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={composeLoading}
                  onClick={() => handleComposeReel()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {composeLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Kompozisyon Yazılıyor...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Otonom Kompozisyon Üret (AI)</span>
                    </>
                  )}
                </button>
              </div>

              {composeError && (
                <div
                  role="alert"
                  className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
                >
                  {composeError}
                </div>
              )}
            </div>

            {/* Interactive Timeline & Scene Code Editor */}
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Programatik Sahne Zaman Çizelgesi ({composition.title})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {composition.scenes.map((scene, idx) => (
                    <button
                      key={scene.id}
                      type="button"
                      aria-pressed={idx === selectedSceneIdx}
                      onClick={() => {
                        setSelectedSceneIdx(idx);
                        const startSec = composition.scenes
                          .slice(0, idx)
                          .reduce((acc, s) => acc + s.durationSec, 0);
                        setPlayTimeSec(startSec + 0.6);
                      }}
                      className={`px-2.5 py-1 font-mono text-xs tabular-figures rounded-sm border cursor-pointer ${
                        idx === selectedSceneIdx
                          ? 'bg-[#1E3A8A] text-[#FFFFFF] border-[#1E3A8A]'
                          : 'bg-[#F5F2EB] text-[#44403C] border-[#D6CEBE]'
                      }`}
                    >
                      0{scene.order} · {scene.durationSec}s
                    </button>
                  ))}
                </div>
              </div>

              {activeSceneForEdit && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#ECE7DC]">
                  <div>
                    <label
                      htmlFor="scene-headline"
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Ekran Başlığı (Kinetic Headline)
                    </label>
                    <input
                      id="scene-headline"
                      type="text"
                      value={activeSceneForEdit.headline}
                      onChange={(e) =>
                        handleUpdateSceneField(
                          selectedSceneIdx,
                          'headline',
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="scene-duration"
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Sahne Süresi (saniye)
                    </label>
                    <input
                      id="scene-duration"
                      type="number"
                      min={2}
                      max={12}
                      value={activeSceneForEdit.durationSec}
                      onChange={(e) =>
                        handleUpdateSceneField(
                          selectedSceneIdx,
                          'durationSec',
                          Math.max(2, Number(e.target.value) || 4)
                        )
                      }
                      className="w-full px-3 py-1.5 font-mono text-sm tabular-figures border border-[#D6CEBE] rounded-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="scene-caption"
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Destekleyici Alt Metin
                    </label>
                    <input
                      id="scene-caption"
                      type="text"
                      value={activeSceneForEdit.caption}
                      onChange={(e) =>
                        handleUpdateSceneField(
                          selectedSceneIdx,
                          'caption',
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="scene-voiceover"
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Seslendirme ve Dinamik Altyazı Metni
                    </label>
                    <textarea
                      id="scene-voiceover"
                      rows={2}
                      value={activeSceneForEdit.voiceover}
                      onChange={(e) =>
                        handleUpdateSceneField(
                          selectedSceneIdx,
                          'voiceover',
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm border border-[#D6CEBE] rounded-sm"
                    />
                  </div>

                  {/* Per-Scene B-Roll / Product Screenshot Background Upload */}
                  <div className="sm:col-span-2 pt-3 border-t border-[#ECE7DC]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#1C1917]">
                          Sahne Arka Planı / Ürün Ekran Görüntüsü (B-Roll)
                        </p>
                        <p className="text-xs text-[#78716C]">
                          Yüklenen görsel Ken Burns zoom efekti ve okunabilir koyu geçişle 9:16 sahneye gömülür.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          ref={bgFileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          data-testid="scene-broll-input"
                          onChange={(e) => handleSceneBgUpload(selectedSceneIdx, e)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => bgFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#F5F2EB] border border-[#D6CEBE] rounded-sm hover:bg-[#ECE7DC] cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {activeSceneForEdit.bgImageDataUrl
                              ? 'Görseli Değiştir'
                              : 'Görsel / Ekran Ekle'}
                          </span>
                        </button>
                        {activeSceneForEdit.bgImageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSceneField(
                                selectedSceneIdx,
                                'bgImageDataUrl',
                                undefined
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Kaldır</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {activeSceneForEdit.bgImageDataUrl && (
                      <div className="mt-2.5 flex items-center gap-3 p-2 bg-[#FAF8F4] border border-[#ECE7DC] rounded-sm">
                        <img
                          src={activeSceneForEdit.bgImageDataUrl}
                          alt={`Sahne 0${activeSceneForEdit.order} arka plan önizlemesi`}
                          className="w-10 h-16 object-cover rounded-sm border border-[#D6CEBE]"
                        />
                        <span className="text-xs text-[#44403C]">
                          Sahne 0{activeSceneForEdit.order} için özel ürün görseli aktif — canlı önizlemede ve 720×1280 render çıktısında görünür.
                        </span>
                      </div>
                    )}

                    {bgUploadError && (
                      <p className="mt-2 text-xs text-[#991B1B]">{bgUploadError}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Gemini TTS Voiceover Studio */}
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#1E3A8A] mb-0.5">
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>GEMINI TTS SESLENDİRME STÜDYOSU</span>
                  </div>
                  <p className="text-xs text-[#57534E]">
                    Tüm sahneler için gerçek Türkçe yapay zekâ seslendirmesi üretir, sahne sürelerini konuşma hızına otomatik eşitler ve 720p videoya gömer.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <label
                    htmlFor="tts-voice-select"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Seslendirmen Profili
                  </label>
                  <select
                    id="tts-voice-select"
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value as TtsVoiceName)}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-sm bg-[#FAF8F4]"
                  >
                    {TTS_VOICE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={ttsLoading}
                  data-testid="generate-tts-btn"
                  onClick={handleGenerateTts}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 cursor-pointer"
                >
                  {ttsLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Sahneler Seslendiriliyor…</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Gemini TTS Seslendirme Üret</span>
                    </>
                  )}
                </button>
              </div>

              {ttsError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-sm text-xs text-[#991B1B] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ttsError}</span>
                </div>
              )}

              {ttsTracks.length > 0 && (
                <div
                  data-testid="tts-tracks-ready"
                  className="pt-3 border-t border-[#ECE7DC] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#0F5132]">
                      {ttsTracks.length} sahne seslendirildi · Toplam konuşma:{' '}
                      <span className="font-mono tabular-figures">
                        {ttsTracks
                          .reduce((sum, t) => sum + t.durationSec, 0)
                          .toFixed(1)}
                        sn
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadFullWav}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#F5F2EB] border border-[#D6CEBE] rounded-sm hover:bg-[#ECE7DC] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tam Seslendirmeyi İndir (.wav)</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {composition.scenes.map((scene) => {
                      const track = ttsTracks.find((t) => t.sceneId === scene.id);
                      if (!track) return null;
                      const playingThis = previewAudioSceneId === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => handlePreviewSceneAudio(scene.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-xs tabular-figures rounded-sm border cursor-pointer ${
                            playingThis
                              ? 'bg-[#1C1917] text-[#FFFFFF] border-[#1C1917]'
                              : 'bg-[#FAF8F4] text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F2EB]'
                          }`}
                        >
                          {playingThis ? (
                            <VolumeX className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Play className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>
                            0{scene.order} · {track.durationSec.toFixed(1)}sn
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Real 9:16 Programmatic Canvas Video Preview & Renderer */}
          <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[#1C1917]">
                9:16 Canlı Programatik Render Önizlemesi
              </span>
              <span className="font-mono text-xs text-[#78716C] tabular-figures">
                {playTimeSec.toFixed(1)}s / {totalDurationSec}s
              </span>
            </div>

            <canvas
              ref={canvasRef}
              width={360}
              height={640}
              data-testid="reel-preview-canvas"
              className="w-full max-w-[300px] aspect-[9/16] rounded-sm border border-[#D6CEBE] bg-[#141312]"
            />

            <div className="w-full max-w-[300px] mt-4 space-y-3">
              <input
                type="range"
                aria-label="Video zaman çizelgesi"
                min={0}
                max={totalDurationSec}
                step={0.1}
                value={playTimeSec}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlayTimeSec(Number(e.target.value));
                }}
                className="w-full accent-[#1E3A8A] cursor-pointer"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Duraklat</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Oynat</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={exportingVideo}
                  onClick={handleExportVideo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#F5F2EB] border border-[#D6CEBE] rounded-sm hover:bg-[#ECE7DC] disabled:opacity-60 cursor-pointer"
                >
                  {exportingVideo ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Render %{exportProgress}</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {ttsTracks.length > 0
                          ? 'Sesli Render Et (.webm)'
                          : '720p Render Et (.webm)'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="export-srt-btn"
                  onClick={handleExportSrt}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Altyazı (.srt)</span>
                </button>
                <button
                  type="button"
                  disabled={omniLoading}
                  onClick={handleRunOmniPack}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A8A] bg-[#EFF4FF] border border-[#C7D7FE] rounded-sm hover:bg-[#E0EAFF] disabled:opacity-60 cursor-pointer"
                >
                  {omniLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>5 Platform Paketi</span>
                </button>
              </div>

              <p className="text-[11px] font-mono text-[#78716C] text-center tabular-figures">
                720×1280 · 30fps · 1:1 gerçek süre ({totalDurationSec}sn)
                {ttsTracks.length > 0 ? ' · Gemini TTS senkron' : ''}
              </p>

              {exportMessage && (
                <p className="text-xs text-[#0F5132] text-center">{exportMessage}</p>
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* STAGE 03: Virality Brain Pre-Flight Evaluation */}
      {stage === 'virality' && (
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ECE7DC]">
            <div>
              <p className="font-mono text-xs text-[#1E3A8A] mb-1">
                VIRALITY BRAIN · YAYIN ÖNCESİ ÖN KONTROL
              </p>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                {composition.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={viralityLoading}
                onClick={handleRunViralityBrain}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] cursor-pointer"
              >
                {viralityLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Yeniden Puanla</span>
              </button>
              <button
                type="button"
                onClick={handlePublishTrialReel}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Trial Reels Testine Gönder</span>
              </button>
            </div>
          </div>

          {viralityError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{viralityError}</span>
            </div>
          )}

          {!audit ? (
            <div className="py-10 text-center">
              <Brain className="w-8 h-8 mx-auto mb-3 text-[#78716C]" aria-hidden="true" />
              <p className="text-sm text-[#57534E] mb-4">
                Virality Brain henüz bu kompozisyonu denetlemedi.
              </p>
              <button
                type="button"
                disabled={viralityLoading}
                onClick={handleRunViralityBrain}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] cursor-pointer"
              >
                <span>Virality Brain Ön Kontrolünü Başlat</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#ECE7DC]">
                {[
                  { label: 'Viralite Skoru', val: audit.viralityScore },
                  { label: 'Kanca Gücü', val: audit.hookStrength },
                  { label: 'İnsani Doğallık', val: audit.humanAuthenticity },
                  { label: 'Loop Potansiyeli', val: audit.loopability },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="text-xs text-[#78716C]">{m.label}</div>
                    <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures mt-1">
                      {m.val}
                      <span className="text-xs font-normal text-[#78716C]">/100</span>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-sm leading-relaxed text-[#44403C]">
                <strong className="text-[#1C1917]">Virality Brain Kararı: </strong>
                {audit.verdict}
              </p>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-semibold text-[#1C1917]">
                    Zaman Damgalı Düzeltme Yamaları ({audit.patches.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleApplyViralityPatches}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] cursor-pointer"
                  >
                    {patchesApplied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Yamalar Sahnelere Uygulandı</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tüm Düzeltmeleri Sahnelere Otomatik Uygula</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="divide-y divide-[#ECE7DC] border border-[#E5DFD3] rounded-sm">
                  {audit.patches.map((patch, idx) => (
                    <div key={idx} className="p-4 space-y-1.5 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E3A8A]">
                          Sahne 0{patch.sceneOrder} · {patch.timestamp}
                        </span>
                        {patch.aiTellDetected && (
                          <span className="font-mono text-xs text-[#9A3412]">
                            AI-Tell (Yapay Kalıp) Tespit Edildi
                          </span>
                        )}
                      </div>
                      <p className="text-[#57534E]">{patch.issue}</p>
                      <p className="text-[#1C1917]">
                        <strong>Yeni Başlık ({patch.suggestedDurationSec}s): </strong>
                        {patch.suggestedHeadline}
                      </p>
                      <p className="text-xs text-[#44403C]">
                        <strong>Yeni Seslendirme: </strong>
                        {patch.suggestedVoiceover}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 04: Instagram Trial Reels Test Queue */}
      {stage === 'trial' && (
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#ECE7DC]">
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                Instagram Trial Reels Test Kuyruğu
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Takipçi olmayan kitle üzerinde risksiz kanca A/B testi; kazananlar
                otomatik ana akışa ve karusel geri dönüşümüne aktarılır.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePublishTrialReel}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mevcut Videoyu Trial Reels’e Ekle</span>
              </button>
              <button
                type="button"
                disabled={repurposeLoading}
                onClick={handleRunRepurpose}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] border border-[#D6CEBE] rounded-sm hover:bg-[#F5F2EB] whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Karusele Dönüştür</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#D6CEBE] bg-[#F5F2EB] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Deney / Kanca</th>
                  <th className="py-3 px-4 text-right">Viralite</th>
                  <th className="py-3 px-4 text-right">Takipçi Dışı</th>
                  <th className="py-3 px-4 text-right">3sn Tutma</th>
                  <th className="py-3 px-4 text-right">Kaydet / Paylaş</th>
                  <th className="py-3 px-4">Durum Kararı</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DC] text-sm">
                {trialReels.map((tr) => (
                  <tr key={tr.id} className="align-top">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#1C1917]">{tr.title}</div>
                      <div className="text-xs text-[#57534E] mt-0.5">
                        {tr.hookUsed}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-figures">
                      {tr.viralityScore}/100
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-figures">
                      {tr.nonFollowerViews.toLocaleString('tr-TR')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-figures">
                      %{tr.holdRate3sPct}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-figures">
                      {tr.saves} / {tr.shares}
                    </td>
                    <td className="py-3.5 px-4">
                      <div
                        className={`text-xs font-semibold ${
                          tr.status === 'promoted'
                            ? 'text-[#0F5132]'
                            : tr.status === 'rewrite'
                            ? 'text-[#9A3412]'
                            : 'text-[#1E3A8A]'
                        }`}
                      >
                        {tr.status === 'promoted'
                          ? 'Ana Akışa Terfi'
                          : tr.status === 'rewrite'
                          ? 'Kanca Yeniden Yazılmalı'
                          : 'Test Devam Ediyor'}
                      </div>
                      <div className="text-xs text-[#57534E] mt-0.5 max-w-xs">
                        {tr.recommendationNote}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAGE 05: Carousel & Hook Recycling */}
      {stage === 'repurpose' && (
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#ECE7DC]">
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                Kazanan İçerik Geri Dönüşümü (Karusel + Yeni A/B Kancaları)
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Yüksek performanslı Reels senaryosunu tek tıkla 5 slaytlık Instagram
                karuseline ve 3 yeni Trial Reels kanca varyasyonuna çevirin.
              </p>
            </div>
            <button
              type="button"
              disabled={repurposeLoading}
              onClick={handleRunRepurpose}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#1E3A8A] rounded-sm hover:bg-[#172D6B] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {repurposeLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Karusel Üretiliyor...</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Karusel & 3 Yeni Kanca Üret (AI)</span>
                </>
              )}
            </button>
          </div>

          {repurposeError && (
            <div
              role="alert"
              className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
            >
              {repurposeError}
            </div>
          )}

          {!repurposePack ? (
            <div className="py-10 text-center">
              <Layers className="w-8 h-8 mx-auto mb-3 text-[#78716C]" aria-hidden="true" />
              <p className="text-sm text-[#57534E]">
                Aktif Reels videosundan karusel slaytları ve yeni A/B kancaları
                oluşturmak için yukarıdaki düğmeye tıklayın.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div>
                <h3 className="font-editorial text-xl text-[#1C1917] mb-4">
                  {repurposePack.carouselTitle}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {repurposePack.slides.map((slide) => (
                    <div
                      key={slide.slideNumber}
                      className="aspect-[4/5] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="font-mono text-[11px] text-[#1E3A8A] mb-2 tabular-figures">
                          SLAYT 0{slide.slideNumber} / 0{repurposePack.slides.length}
                        </div>
                        <div className="font-editorial text-base font-medium text-[#1C1917] leading-snug mb-2">
                          {slide.heading}
                        </div>
                        <p className="text-xs leading-relaxed text-[#44403C]">
                          {slide.body}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#E5DFD3] text-[11px] text-[#78716C]">
                        Görsel: {slide.visualNote}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-5 border-t border-[#ECE7DC]">
                <h3 className="text-xs font-semibold text-[#1C1917] mb-3">
                  Döngüyü Besleyen 3 Yeni Trial Reels A/B Kancası
                </h3>
                <div className="divide-y divide-[#ECE7DC] border border-[#E5DFD3] rounded-sm">
                  {repurposePack.abHookVariants.map((variant, idx) => (
                    <div
                      key={idx}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-mono text-xs text-[#78716C]">
                          {variant.label} · Hedef: {variant.targetSegment}
                        </div>
                        <div className="text-sm font-medium text-[#1C1917] mt-0.5">
                          &ldquo;{variant.hookLine}&rdquo;
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={composeLoading}
                        onClick={() => handleComposeReel(variant.hookLine)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#1C1917] rounded-sm hover:bg-[#292524] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Yeni A/B Video Üret</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5-Platform Omni-Channel Distribution Pack */}
          <div className="pt-6 border-t border-[#E5DFD3] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#0F5132] mb-1">
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ÇOKLU PLATFORM DAĞITIM PAKETİ</span>
                </div>
                <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Tek Videodan 5 Platforma Yerel Yayın Metni
                </h3>
                <p className="text-xs text-[#57534E] mt-1">
                  Instagram Reels, TikTok, YouTube Shorts, X/Twitter ve LinkedIn için platform kültürüne özel açıklama, kapak yazısı ve etiketler üretir.
                </p>
              </div>
              <button
                type="button"
                disabled={omniLoading}
                data-testid="generate-omni-pack-btn"
                onClick={handleRunOmniPack}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#0F5132] rounded-sm hover:bg-[#0B3D26] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {omniLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>5 Platform Hazırlanıyor…</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>5 Platform Dağıtım Paketi Üret</span>
                  </>
                )}
              </button>
            </div>

            {omniError && (
              <div
                role="alert"
                className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-sm"
              >
                {omniError}
              </div>
            )}

            {omniPack && (
              <div
                data-testid="omni-pack-results"
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {omniPack.assets.map((asset) => {
                  const fullCopyText = `${asset.headlineOrHook}\n\n${asset.bodyCopy}\n\n${asset.callToAction}\n\n${asset.hashtags.join(' ')}`;
                  const isCopied = copiedPlatform === asset.platform;
                  return (
                    <div
                      key={asset.platform}
                      className="bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECE7DC]">
                          <span className="font-mono text-xs font-semibold text-[#1E3A8A]">
                            {asset.platform}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyAssetText(asset.platform, fullCopyText)
                            }
                            className="inline-flex items-center gap-1 text-xs text-[#44403C] hover:text-[#1C1917] cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#0F5132]" aria-hidden="true" />
                                <span className="text-[#0F5132]">Kopyalandı</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Kopyala</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="text-sm font-semibold text-[#1C1917]">
                          {asset.headlineOrHook}
                        </div>
                        <p className="text-xs text-[#44403C] leading-relaxed whitespace-pre-line">
                          {asset.bodyCopy}
                        </p>
                        <div className="text-xs text-[#0F5132] font-medium">
                          CTA: {asset.callToAction}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#ECE7DC] space-y-1 text-[11px] text-[#78716C]">
                        <div>
                          <strong className="text-[#44403C]">Kapak Yazısı: </strong>
                          {asset.thumbnailText}
                        </div>
                        <div className="font-mono text-[#57534E]">
                          {asset.hashtags.join(' ')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

