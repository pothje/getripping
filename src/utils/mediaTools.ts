import type {
  ReelComposition,
  ReelScene,
  SceneTtsAudio,
  VideoFrameSample,
} from '../types/studio';

export interface ExtractedVideoInfo {
  durationSec: number;
  width: number;
  height: number;
  frames: VideoFrameSample[];
}

export interface RecordReelOptions {
  onProgress?: (pct: number) => void;
  ttsTracks?: SceneTtsAudio[];
}

export async function resizeImageFileToDataUrl(
  file: File,
  maxDim = 720
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir görsel dosyası (PNG, JPG, WebP) seçin.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Görsel boyutu 12 MB sınırını aşıyor.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Görsel tarayıcıda okunamadı.'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Görsel işleme bağlamı başlatılamadı.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function preloadSceneBackgroundImages(
  scenes: ReelScene[]
): Promise<Record<string, HTMLImageElement>> {
  const loaded: Record<string, HTMLImageElement> = {};
  await Promise.all(
    scenes.map(async (scene) => {
      if (!scene.bgImageDataUrl || !scene.bgImageDataUrl.startsWith('data:image/')) {
        return;
      }
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Background load failed'));
          image.src = scene.bgImageDataUrl as string;
        });
        loaded[scene.id] = img;
      } catch {
        // Fallback cleanly to architectural solid canvas background
      }
    })
  );
  return loaded;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function extractVideoFramesFromFile(
  file: File,
  maxFrames = 8
): Promise<ExtractedVideoInfo> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error('Video dosyası tarayıcı tarafından okunamadı.'));
    });

    const durationSec = Math.max(1, Math.round(video.duration || 15));
    const width = video.videoWidth || 720;
    const height = video.videoHeight || 1280;

    const targetW = Math.min(480, width);
    const targetH = Math.max(180, Math.round((height / width) * targetW));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { durationSec, width, height, frames: [] };
    }

    const sampleCount = Math.min(maxFrames, Math.max(3, Math.ceil(durationSec / 6)));
    const frames: VideoFrameSample[] = [];

    for (let i = 0; i < sampleCount; i++) {
      const targetTime =
        sampleCount === 1
          ? 0
          : Math.min(
              Math.max(0.1, (video.duration * i) / (sampleCount - 1) - 0.1),
              Math.max(0.1, video.duration - 0.15)
            );

      await new Promise<void>((resolve) => {
        const handleSeeked = () => {
          video.removeEventListener('seeked', handleSeeked);
          resolve();
        };
        video.addEventListener('seeked', handleSeeked);
        video.currentTime = targetTime;
      });

      ctx.drawImage(video, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      const base64 = dataUrl.split(',')[1] ?? '';
      if (base64) {
        frames.push({
          second: Math.round(targetTime),
          mimeType: 'image/jpeg',
          data: base64,
        });
      }
    }

    return { durationSec, width, height, frames };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function generateDemoKeyframes(title: string): VideoFrameSample[] {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return [];
  }

  const beats = [
    { second: 0, bg: '#1C1917', fg: '#F9F7F2', heading: '00:00 · AÇILIŞ KANCASI', sub: title },
    { second: 12, bg: '#F2EFE8', fg: '#1C1917', heading: '00:12 · SORUN ANLATIMI', sub: 'Tekrar eden orta bölüm' },
    { second: 28, bg: '#1E3A8A', fg: '#FFFFFF', heading: '00:28 · ÜRÜN KANITI', sub: 'Ekran kaydı & metrikler' },
    { second: 42, bg: '#0F5132', fg: '#FFFFFF', heading: '00:42 · KAPANIŞ CTA', sub: 'Kaydet ve profili incele' },
  ];

  return beats.map((beat) => {
    ctx.fillStyle = beat.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = beat.fg;
    ctx.font = '600 16px sans-serif';
    ctx.fillText(beat.heading, 28, 220);
    ctx.font = '700 24px serif';
    wrapCanvasText(ctx, beat.sub, 28, 270, 304, 34);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    return {
      second: beat.second,
      mimeType: 'image/jpeg' as const,
      data: dataUrl.split(',')[1] ?? '',
    };
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function renderReelSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  composition: ReelComposition,
  scene: ReelScene,
  sceneProgress: number,
  globalTimeSec: number,
  totalDurationSec: number,
  bgImage?: HTMLImageElement | null
): void {
  const hasBgImage = Boolean(bgImage && bgImage.complete && bgImage.naturalWidth > 0);

  const basePalette =
    composition.themeStyle === 'editorial-light'
      ? {
          bg: '#F9F7F2',
          panel: '#FFFFFF',
          text: '#1C1917',
          muted: '#57534E',
          grid: 'rgba(28, 25, 23, 0.06)',
          accent: '#1E3A8A',
        }
      : composition.themeStyle === 'lapis-contrast'
      ? {
          bg: '#132456',
          panel: '#1B3170',
          text: '#F8FAFC',
          muted: '#CBD5E1',
          grid: 'rgba(255, 255, 255, 0.07)',
          accent: '#93C5FD',
        }
      : {
          bg: '#141312',
          panel: '#1F1D1B',
          text: '#F9F7F2',
          muted: '#A8A29E',
          grid: 'rgba(255, 255, 255, 0.06)',
          accent: '#D6CEBE',
        };

  const palette = hasBgImage
    ? {
        bg: '#141312',
        panel: 'rgba(18, 17, 15, 0.84)',
        text: '#F9F7F2',
        muted: '#E7E2D8',
        grid: 'rgba(255, 255, 255, 0.16)',
        accent: '#93C5FD',
      }
    : basePalette;

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  if (hasBgImage && bgImage) {
    // Full-bleed cover-fit B-roll / product screenshot with smooth Ken Burns zoom
    const zoom = 1 + Math.max(0, Math.min(1, sceneProgress)) * 0.06;
    const imgRatio = bgImage.naturalWidth / Math.max(1, bgImage.naturalHeight);
    const canvasRatio = width / Math.max(1, height);

    let drawW = width * zoom;
    let drawH = height * zoom;
    if (imgRatio > canvasRatio) {
      drawH = height * zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = width * zoom;
      drawH = drawW / imgRatio;
    }
    const offsetX = (width - drawW) / 2;
    const offsetY = (height - drawH) / 2;

    ctx.drawImage(bgImage, offsetX, offsetY, drawW, drawH);

    // Readable editorial gradient scrim so typography stays crisp over any screenshot
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(15, 14, 13, 0.68)');
    scrim.addColorStop(0.45, 'rgba(15, 14, 13, 0.48)');
    scrim.addColorStop(1, 'rgba(15, 14, 13, 0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Subtle architectural grid lines when no custom B-roll image is set
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    const step = Math.round(width / 6);
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }

  // Top segmented progress bars (Instagram Reels style)
  const marginX = Math.round(width * 0.07);
  const topY = Math.round(height * 0.045);
  const gap = Math.max(4, Math.round(width * 0.012));
  const barH = Math.max(4, Math.round(height * 0.005));
  const count = Math.max(1, composition.scenes.length);
  const segW = (width - marginX * 2 - gap * (count - 1)) / count;

  composition.scenes.forEach((s, idx) => {
    const sx = marginX + idx * (segW + gap);
    ctx.fillStyle = palette.grid;
    ctx.fillRect(sx, topY, segW, barH);

    let fillRatio = 0;
    if (s.order < scene.order) {
      fillRatio = 1;
    } else if (s.order === scene.order) {
      fillRatio = Math.max(0, Math.min(1, sceneProgress));
    }
    if (fillRatio > 0) {
      ctx.fillStyle = palette.text;
      ctx.fillRect(sx, topY, segW * fillRatio, barH);
    }
  });

  // Top metadata line
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.round(width * 0.032)}px "IBM Plex Mono", monospace`;
  ctx.fillText(
    `${composition.productName.toUpperCase()}  ·  0${scene.order}/0${count}`,
    marginX,
    topY + Math.round(height * 0.05)
  );

  // Kinetic slide-up offset for smooth motion entrance
  const ease = 1 - Math.pow(1 - Math.min(1, sceneProgress * 3.5), 3);
  const slideOffset = (1 - ease) * Math.round(height * 0.035);

  // Role tag line (clean text, zero pill)
  const roleMap: Record<ReelScene['role'], string> = {
    hook: 'AÇILIŞ KANCASI',
    problem: 'PROBLEM ÇERÇEVESİ',
    proof: 'KANIT VE MEKANİZMA',
    payoff: 'SONUÇ ETKİSİ',
    cta: 'AKSİYON ÇAĞRISI',
  };

  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${Math.round(width * 0.031)}px "IBM Plex Mono", monospace`;
  ctx.fillText(roleMap[scene.role] ?? 'SAHNE', marginX, Math.round(height * 0.27 + slideOffset));

  // Main kinetic serif headline
  ctx.fillStyle = palette.text;
  ctx.font = `600 ${Math.round(width * 0.088)}px "Fraunces", Georgia, serif`;
  const afterHeadlineY = wrapCanvasText(
    ctx,
    scene.headline,
    marginX,
    Math.round(height * 0.34 + slideOffset),
    width - marginX * 2,
    Math.round(width * 0.105)
  );

  // Caption line
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.round(width * 0.042)}px "Plus Jakarta Sans", sans-serif`;
  wrapCanvasText(
    ctx,
    scene.caption,
    marginX,
    afterHeadlineY + Math.round(height * 0.025),
    width - marginX * 2,
    Math.round(width * 0.062)
  );

  // Dynamic lower-third voiceover subtitle card (high-contrast caption box)
  const subBoxY = Math.round(height * 0.72);
  const subBoxH = Math.round(height * 0.17);
  ctx.fillStyle = palette.panel;
  ctx.fillRect(marginX, subBoxY, width - marginX * 2, subBoxH);
  ctx.strokeStyle = palette.grid;
  ctx.strokeRect(marginX, subBoxY, width - marginX * 2, subBoxH);

  // Highlight spoken words progressively based on sceneProgress
  const words = scene.voiceover.split(/\s+/);
  const visibleWordCount = Math.max(
    1,
    Math.min(words.length, Math.ceil(words.length * Math.max(0.25, sceneProgress * 1.1)))
  );
  const spokenSnippet = words.slice(0, visibleWordCount).join(' ');

  const padX = Math.round(width * 0.048);
  const padTop = Math.round(height * 0.05);
  ctx.fillStyle = palette.text;
  ctx.font = `500 ${Math.round(width * 0.038)}px "Plus Jakarta Sans", sans-serif`;
  wrapCanvasText(
    ctx,
    spokenSnippet,
    marginX + padX,
    subBoxY + padTop,
    width - marginX * 2 - padX * 2,
    Math.round(width * 0.056)
  );

  // Footer timer
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.round(width * 0.03)}px "IBM Plex Mono", monospace`;
  ctx.fillText(
    `${globalTimeSec.toFixed(1)}s / ${totalDurationSec.toFixed(1)}s  ·  ${scene.visualDirection.slice(0, 26)}`,
    marginX,
    Math.round(height * 0.94)
  );
}

export async function recordReelCompositionToWebm(
  composition: ReelComposition,
  optionsOrProgress?: ((pct: number) => void) | RecordReelOptions
): Promise<Blob> {
  const options: RecordReelOptions =
    typeof optionsOrProgress === 'function'
      ? { onProgress: optionsOrProgress }
      : optionsOrProgress ?? {};

  const { onProgress, ttsTracks = [] } = options;

  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas render motoru başlatılamadı.');
  }

  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('Bu tarayıcı yerel video kaydını desteklemiyor.');
  }

  const bgImages = await preloadSceneBackgroundImages(composition.scenes);

  const totalDurationSec = Math.min(
    60,
    composition.scenes.reduce((sum, s) => sum + Math.max(2, s.durationSec), 0)
  );

  // Prepare synchronized audio stream if Gemini TTS tracks are provided
  let audioCtx: AudioContext | null = null;
  let scheduledSources: AudioBufferSourceNode[] = [];
  const videoStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  let hasAudioTrack = false;

  const trackBySceneId = new Map<string, SceneTtsAudio>();
  ttsTracks.forEach((t) => trackBySceneId.set(t.sceneId, t));

  if (trackBySceneId.size > 0 && typeof AudioContext !== 'undefined') {
    try {
      audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const dest = audioCtx.createMediaStreamDestination();
      const masterGain = audioCtx.createGain();
      masterGain.gain.value = 1.0;
      masterGain.connect(dest);

      const decodedClips: { startOffsetSec: number; buffer: AudioBuffer }[] = [];
      let offsetAcc = 0;
      for (const scene of composition.scenes) {
        const track = trackBySceneId.get(scene.id);
        if (track?.audioBase64) {
          const ab = base64ToArrayBuffer(track.audioBase64);
          const decoded = await audioCtx.decodeAudioData(ab.slice(0));
          decodedClips.push({ startOffsetSec: offsetAcc, buffer: decoded });
        }
        offsetAcc += Math.max(2, scene.durationSec);
      }

      if (decodedClips.length > 0) {
        const baseStartTime = audioCtx.currentTime + 0.05;
        scheduledSources = decodedClips.map(({ startOffsetSec, buffer }) => {
          const src = audioCtx!.createBufferSource();
          src.buffer = buffer;
          src.connect(masterGain);
          src.start(baseStartTime + startOffsetSec);
          return src;
        });
        dest.stream.getAudioTracks().forEach((t) => combinedTracks.push(t));
        hasAudioTrack = true;
      }
    } catch {
      // If Web Audio decode fails on an environment, fall back to clean video-only export
      if (audioCtx) {
        await audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
    }
  }

  const stream = new MediaStream(combinedTracks);
  const candidateMimes = hasAudioTrack
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType =
    candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 3_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  // True 1:1 real-time duration so exported video & Gemini TTS audio match exactly
  const targetExportMs = Math.max(2000, Math.round(totalDurationSec * 1000));
  const startTime = performance.now();

  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      scheduledSources.forEach((src) => {
        try {
          src.stop();
        } catch {
          // ignore already ended sources
        }
      });
      if (audioCtx) {
        audioCtx.close().catch(() => undefined);
      }
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => {
      if (audioCtx) {
        audioCtx.close().catch(() => undefined);
      }
      reject(new Error('Video render sırasında hata oluştu.'));
    };
  });

  recorder.start(250);

  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const elapsedMs = now - startTime;
      const ratio = Math.min(1, elapsedMs / targetExportMs);
      const virtualTimeSec = ratio * totalDurationSec;

      let acc = 0;
      let activeScene = composition.scenes[0];
      let localProgress = 0;

      for (const s of composition.scenes) {
        const dur = Math.max(2, s.durationSec);
        if (
          virtualTimeSec <= acc + dur ||
          s === composition.scenes[composition.scenes.length - 1]
        ) {
          activeScene = s;
          localProgress = Math.max(0, Math.min(1, (virtualTimeSec - acc) / dur));
          break;
        }
        acc += dur;
      }

      renderReelSceneToCanvas(
        ctx,
        width,
        height,
        composition,
        activeScene,
        localProgress,
        virtualTimeSec,
        totalDurationSec,
        bgImages[activeScene.id] ?? null
      );

      onProgress?.(Math.round(ratio * 100));

      if (ratio < 1) {
        requestAnimationFrame(step);
      } else {
        recorder.stop();
        resolve();
      }
    };

    requestAnimationFrame(step);
  });

  return finished;
}

