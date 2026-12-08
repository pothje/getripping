import type { ChannelCalibrationSummary, PulseAnalysisReport } from '../types/studio';

/**
 * Encodes normalized Float32 mono PCM samples (-1..1) into a standard 16-bit PCM WAV ArrayBuffer.
 */
export function encodeMonoWav(samples: Float32Array, sampleRate = 16000): ArrayBuffer {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate = SampleRate * 1 * 16/8
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Reads exact duration in seconds from a standard PCM WAV buffer header.
 */
export function parseWavDurationSec(wavBytes: Uint8Array): number {
  if (wavBytes.byteLength < 44) return 0;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  const riff =
    String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]) === 'RIFF';
  if (!riff) return 0;

  const byteRate = view.getUint32(28, true);
  if (byteRate <= 0) return 0;

  // Locate data chunk safely
  let offset = 12;
  while (offset + 8 <= wavBytes.byteLength) {
    const chunkId = String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === 'data') {
      return Number((chunkSize / byteRate).toFixed(2));
    }
    offset += 8 + chunkSize;
  }

  return Number(((wavBytes.byteLength - 44) / byteRate).toFixed(2));
}

/**
 * Strictly extracts an 11-character YouTube video ID from public YouTube URLs.
 */
export function extractYoutubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    let candidate: string | null = null;

    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/shorts/')) {
        candidate = parsed.pathname.split('/')[2] ?? null;
      } else if (parsed.pathname.startsWith('/embed/')) {
        candidate = parsed.pathname.split('/')[2] ?? null;
      }
    }

    if (candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export interface ParsedCaptionCue {
  startSec: number;
  text: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses YouTube timedtext XML (<text start="1.2" dur="3.4">...</text>) into clean timestamped cues.
 */
export function parseYoutubeCaptionXml(xml: string, maxCues = 45): ParsedCaptionCue[] {
  if (!xml || typeof xml !== 'string') return [];
  const cues: ParsedCaptionCue[] = [];
  const regex = /<text\b[^>]*\bstart="([0-9.]+)"[^>]*>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(xml)) !== null && cues.length < maxCues) {
    const startSec = Math.max(0, Math.round(Number(match[1]) || 0));
    const cleaned = decodeXmlEntities(match[2].replace(/<[^>]+>/g, ' '));
    if (cleaned) {
      cues.push({ startSec, text: cleaned });
    }
  }
  return cues;
}

export function formatSecondsClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Computes personal channel calibration metrics from historical PulseBoost reports that have logged actual post-publish outcomes.
 */
export function computeChannelCalibration(
  reports: PulseAnalysisReport[]
): ChannelCalibrationSummary {
  const logged = reports.filter((r) => Boolean(r.actualOutcome));
  if (logged.length === 0) {
    return {
      loggedCount: 0,
      avgActualViews: 0,
      avgActualHold3sPct: 0,
      avgActualCompletionPct: 0,
      avgPredictedScore: 0,
      calibrationNote:
        'Henüz yayın sonrası gerçek sonuç girilmedi. İlk videonuzun gerçek izlenme ve 3 sn tutma verisini kaydederek puanlamayı kendi kanalınıza kalibre edin.',
    };
  }

  const totalViews = logged.reduce((sum, r) => sum + (r.actualOutcome?.views ?? 0), 0);
  const totalHold = logged.reduce((sum, r) => sum + (r.actualOutcome?.hold3sPct ?? 0), 0);
  const totalComp = logged.reduce((sum, r) => sum + (r.actualOutcome?.completionPct ?? 0), 0);
  const totalPred = logged.reduce((sum, r) => sum + r.overallScore, 0);

  const avgActualViews = Math.round(totalViews / logged.length);
  const avgActualHold3sPct = Math.round(totalHold / logged.length);
  const avgActualCompletionPct = Math.round(totalComp / logged.length);
  const avgPredictedScore = Math.round(totalPred / logged.length);

  let calibrationNote = '';
  if (avgActualHold3sPct < 55) {
    calibrationNote = `Kanalınızın gerçek 3 sn tutma ortalaması %${avgActualHold3sPct} seviyesinde; sonraki analizlerde ilk 3 saniye kanca eşiği daha sıkı değerlendirilecek.`;
  } else if (avgActualCompletionPct >= 45) {
    calibrationNote = `Kanalınızın gerçek tamamlanma oranı güçlü (%${avgActualCompletionPct}, ort. ${avgActualViews.toLocaleString('tr-TR')} izlenme); sonraki analizler yüksek büyüme çıtasına göre kalibre edilecek.`;
  } else {
    calibrationNote = `${logged.length} yayınlanmış videonun gerçek verisi (ort. ${avgActualViews.toLocaleString('tr-TR')} izlenme, %${avgActualHold3sPct} 3 sn tutma) yeni tahminlere referans tabanı olarak ekleniyor.`;
  }

  return {
    loggedCount: logged.length,
    avgActualViews,
    avgActualHold3sPct,
    avgActualCompletionPct,
    avgPredictedScore,
    calibrationNote,
  };
}

/**
 * Browser-side helper: extracts a 16kHz mono WAV audio clip (up to maxSeconds) from an uploaded MP4/MOV/WebM File.
 * Returns base64 WAV without data URL prefix, or null if the file has no decodable audio track.
 */
export async function extractMonoWavBase64FromVideoFile(
  file: File,
  maxSeconds = 75
): Promise<{ base64: string; durationSec: number } | null> {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') return null;

  try {
    const rawBuffer = await file.arrayBuffer();
    // Skip decoding extraordinarily huge files (>60MB) to avoid freezing browser tab
    if (rawBuffer.byteLength > 60 * 1024 * 1024) {
      return null;
    }

    const tempCtx = new AudioCtx();
    let decoded: AudioBuffer;
    try {
      decoded = await tempCtx.decodeAudioData(rawBuffer.slice(0));
    } finally {
      await tempCtx.close().catch(() => {});
    }

    const targetRate = 16000;
    const clippedSec = Math.min(decoded.duration, maxSeconds);
    if (clippedSec <= 0.3) return null;

    const frameCount = Math.max(1, Math.floor(clippedSec * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0, 0, clippedSec);

    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);
    const wavBuffer = encodeMonoWav(channelData, targetRate);

    // Convert ArrayBuffer to base64 safely in chunks
    const bytes = new Uint8Array(wavBuffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return {
      base64: btoa(binary),
      durationSec: Number(clippedSec.toFixed(1)),
    };
  } catch {
    return null;
  }
}

/**
 * Concatenates multiple unary Gemini WAV buffers (24kHz mono 16-bit) into a single playable WAV Blob.
 * Per Gemini TTS docs, strips the 44-byte RIFF header from clips after the first and updates RIFF/data sizes.
 */
export function concatenateWavBuffers(wavBase64List: string[]): Blob | null {
  const validBuffers: Uint8Array[] = [];
  for (const b64 of wavBase64List) {
    if (!b64) continue;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    if (bytes.byteLength > 44) {
      validBuffers.push(bytes);
    }
  }
  if (validBuffers.length === 0) return null;

  const header = validBuffers[0].slice(0, 44);
  const pcmParts = validBuffers.map((buf) => buf.slice(44));
  const totalPcmBytes = pcmParts.reduce((sum, p) => sum + p.byteLength, 0);

  const out = new Uint8Array(44 + totalPcmBytes);
  out.set(header, 0);

  const view = new DataView(out.buffer);
  view.setUint32(4, 36 + totalPcmBytes, true);
  view.setUint32(40, totalPcmBytes, true);

  let offset = 44;
  for (const part of pcmParts) {
    out.set(part, offset);
    offset += part.byteLength;
  }

  return new Blob([out], { type: 'audio/wav' });
}
