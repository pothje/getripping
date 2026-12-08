import { useState } from 'react';
import {
  DIAGNOSTIC_PRESETS,
  PLATFORM_CONTEXT_NOTES,
  PLATFORMS,
  type PulseDepth,
  type RetentionPlatform,
} from '../data/reportData';

type ArchitectureView = 'getripping' | 'pulseboost' | 'side_by_side';

const VIEW_TABS: { id: ArchitectureView; label: string }[] = [
  { id: 'getripping', label: 'Getripping Mimarisi' },
  { id: 'pulseboost', label: 'PulseBoost AI Mimarisi' },
  { id: 'side_by_side', label: 'Yan Yana Akış' },
];

const DEPTH_OPTIONS: { id: PulseDepth; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'high', label: 'High Standard' },
  { id: 'legendary', label: 'Legendary (1M+)' },
];

const PLATFORM_OPTIONS: { id: RetentionPlatform; label: string }[] = [
  { id: 'reels', label: 'Instagram Reels' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube_long', label: 'YouTube Uzun Form' },
];

export function ArchitectureExplorer() {
  const [view, setView] = useState<ArchitectureView>('getripping');
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [pulseDepth, setPulseDepth] = useState<PulseDepth>('high');
  const [retentionPlatform, setRetentionPlatform] =
    useState<RetentionPlatform>('reels');
  const [selectedSecond, setSelectedSecond] = useState<number>(20);

  const activePlatform =
    view === 'pulseboost' ? PLATFORMS.pulseboost : PLATFORMS.getripping;
  const activeStage = activePlatform.stages[activeStageIdx] ?? activePlatform.stages[0];

  const diagnostic = DIAGNOSTIC_PRESETS[pulseDepth];
  const platformNote = PLATFORM_CONTEXT_NOTES[retentionPlatform];
  const selectedPoint =
    diagnostic.points.find((pt) => pt.second === selectedSecond) ??
    diagnostic.points[3];

  // SVG chart coordinates (width 640, height 220)
  const chartW = 640;
  const chartH = 220;
  const padL = 44;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const toX = (sec: number) => padL + (sec / 45) * plotW;
  const toY = (ret: number) => padT + ((100 - ret) / 100) * plotH;

  const polylinePoints = diagnostic.points
    .map((pt) => `${toX(pt.second).toFixed(1)},${toY(pt.retention).toFixed(1)}`)
    .join(' ');

  const areaPoints = [
    `${toX(0).toFixed(1)},${toY(0).toFixed(1)}`,
    ...diagnostic.points.map(
      (pt) => `${toX(pt.second).toFixed(1)},${toY(pt.retention).toFixed(1)}`
    ),
    `${toX(45).toFixed(1)},${toY(0).toFixed(1)}`,
  ].join(' ');

  return (
    <section
      id="mimari"
      className="scroll-mt-20 py-16 lg:py-20 border-b border-[#E5DFD3]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#78716C] mb-2">
              01 · ÇALIŞMA MEKANİZMALARI
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
              İki Sistem Sahne Arkasında Nasıl Çalışır?
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              Aşağıdaki mimari gezginde her iki platformun 5 aşamalı çalışma
              zincirini tek tek inceleyebilir veya yan yana karşılaştırabilirsiniz.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Mimari görünüm seçimi"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md self-start lg:self-auto"
          >
            {VIEW_TABS.map((tab) => {
              const isSelected = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setView(tab.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                    isSelected
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {view !== 'side_by_side' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col divide-y divide-[#E5DFD3] border-y border-[#E5DFD3]">
              {activePlatform.stages.map((stage, idx) => {
                const isActive = idx === activeStageIdx;
                return (
                  <button
                    key={stage.index}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveStageIdx(idx)}
                    className={`w-full text-left py-4 px-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E3A8A] ${
                      isActive ? 'bg-[#FFFFFF]' : 'hover:bg-[#F2EFE8]/70'
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className="font-mono text-xs font-semibold tabular-figures shrink-0"
                        style={{
                          color: isActive ? activePlatform.accentHex : '#78716C',
                        }}
                      >
                        {stage.index}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-[#1C1917]">
                          {stage.title}
                        </div>
                        <div className="text-xs text-[#78716C] mt-0.5">
                          {stage.subtitle}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 mb-6 border-b border-[#ECE7DC]">
                <div className="flex items-baseline gap-3">
                  <span
                    className="font-mono text-sm font-semibold tabular-figures"
                    style={{ color: activePlatform.accentHex }}
                  >
                    Aşama {activeStage.index} / 05
                  </span>
                  <span className="text-xs text-[#78716C]">
                    · {activePlatform.name}
                  </span>
                </div>
                <span className="text-xs text-[#78716C]">
                  {activeStage.subtitle}
                </span>
              </div>

              <h3 className="font-editorial text-2xl font-medium text-[#1C1917] mb-4">
                {activeStage.title}
              </h3>

              <p className="text-[15px] leading-[1.72] text-[#44403C] mb-8">
                {activeStage.detail}
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#ECE7DC]">
                <div>
                  <dt className="text-xs font-medium text-[#78716C] mb-1.5">
                    Girdi (Input)
                  </dt>
                  <dd className="text-sm leading-relaxed text-[#1C1917]">
                    {activeStage.input}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#78716C] mb-1.5">
                    Çalışma Motoru
                  </dt>
                  <dd className="text-sm leading-relaxed text-[#1C1917]">
                    {activeStage.engine}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#78716C] mb-1.5">
                    Çıktı (Output)
                  </dt>
                  <dd className="text-sm leading-relaxed text-[#1C1917]">
                    {activeStage.output}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {[PLATFORMS.getripping, PLATFORMS.pulseboost].map((platform) => (
              <div
                key={platform.id}
                className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-7"
              >
                <div className="flex items-baseline justify-between pb-4 mb-5 border-b border-[#ECE7DC]">
                  <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
                    {platform.name}
                  </h3>
                  <span
                    className="font-mono text-xs"
                    style={{ color: platform.accentHex }}
                  >
                    {platform.domain}
                  </span>
                </div>
                <ol className="divide-y divide-[#ECE7DC]">
                  {platform.stages.map((stage) => (
                    <li key={stage.index} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-baseline gap-3 mb-1">
                        <span
                          className="font-mono text-xs font-semibold tabular-figures"
                          style={{ color: platform.accentHex }}
                        >
                          {stage.index}.
                        </span>
                        <span className="text-sm font-semibold text-[#1C1917]">
                          {stage.title}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#57534E] pl-7">
                        {stage.output}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Pre-Flight Diagnostic Comparison */}
        <div className="mt-14 pt-12 border-t border-[#E5DFD3]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="max-w-2xl">
              <h3 className="font-editorial text-2xl sm:text-[26px] font-medium text-[#1C1917]">
                Ortak Kesişim Noktası: Yayın Öncesi Tutma (Retention) Teşhisi
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#57534E]">
                Hem Getripping’in <em>Virality Brain</em> katmanı hem de
                PulseBoost’un 3 kademeli teşhis motoru izleyici düşüşünü yayından
                önce tahmin eder. Farklı derinlik ve platform ayarlarında teşhis
                davranışını aşağıda inceleyin.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="PulseBoost analiz derinliği"
                className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md"
              >
                {DEPTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={pulseDepth === opt.id}
                    onClick={() => setPulseDepth(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      pulseDepth === opt.id
                        ? 'bg-[#FFFFFF] text-[#0F5132] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-xs font-medium text-[#57534E]">
                  Örnek 45 sn Video Tahmini İzleyici Tutma Eğrisi ·{' '}
                  {diagnostic.label}
                </span>
                <span className="font-mono text-xs text-[#78716C] tabular-figures">
                  Süre: {diagnostic.processingTime} · {diagnostic.creditIntensity}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                role="img"
                aria-label={`${diagnostic.label} derinliği için saniye bazlı tahmini izleyici tutma grafiği`}
                className="w-full h-auto overflow-visible"
              >
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = toY(val);
                  return (
                    <g key={val}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="#ECE7DC"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill="#78716C"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        %{val}
                      </text>
                    </g>
                  );
                })}

                <polygon points={areaPoints} fill="#0F5132" fillOpacity="0.08" />
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#0F5132"
                  strokeWidth="2.2"
                />

                {diagnostic.points.map((pt) => {
                  const cx = toX(pt.second);
                  const cy = toY(pt.retention);
                  const isFocused = pt.second === selectedPoint.second;
                  return (
                    <g key={pt.second}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isFocused ? 6 : 4}
                        fill={isFocused ? '#1E3A8A' : '#0F5132'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fill={isFocused ? '#1C1917' : '#78716C'}
                        fontWeight={isFocused ? '600' : '400'}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-4">
                <p className="text-xs text-[#78716C] mb-2">
                  Zaman damgası incele
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {diagnostic.points.map((pt) => (
                    <button
                      key={pt.second}
                      type="button"
                      aria-pressed={pt.second === selectedPoint.second}
                      onClick={() => setSelectedSecond(pt.second)}
                      className={`px-2.5 py-1.5 font-mono text-xs tabular-figures rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        pt.second === selectedPoint.second
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#44403C] border-[#E5DFD3] hover:border-[#A8A29E]'
                      }`}
                    >
                      {pt.label} (%{pt.retention})
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-[#ECE7DC] text-sm text-[#44403C]">
                <span className="font-mono text-xs font-semibold text-[#1E3A8A] mr-2">
                  [{selectedPoint.label} · %{selectedPoint.retention} tutma]
                </span>
                <span>
                  {selectedPoint.flag ??
                    'Bu aralıkta akış dengeli; izleyici kaybı beklenen platform eğrisi içinde.'}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-6 lg:border-l lg:border-[#ECE7DC] lg:pl-8">
              <div>
                <p className="text-xs font-medium text-[#78716C] mb-2">
                  Platform Kuralı Karşılaştırması
                </p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {PLATFORM_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={retentionPlatform === p.id}
                      onClick={() => setRetentionPlatform(p.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        retentionPlatform === p.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#57534E] border-[#E5DFD3] hover:text-[#1C1917]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-3 text-sm leading-relaxed text-[#44403C]">
                  <p>
                    <strong className="text-[#1E3A8A]">Getripping: </strong>
                    {platformNote.getrippingFit}
                  </p>
                  <p>
                    <strong className="text-[#0F5132]">PulseBoost AI: </strong>
                    {platformNote.pulseboostRule}
                  </p>
                </div>
              </div>

              <div className="pt-5 border-t border-[#ECE7DC]">
                <p className="text-xs font-medium text-[#78716C] mb-2">
                  {diagnostic.label} Seviyesinde Denetlenen Kriterler
                </p>
                <ul className="space-y-2 text-sm text-[#44403C]">
                  {diagnostic.focusCriteria.map((criterion) => (
                    <li key={criterion} className="flex items-start gap-2.5">
                      <span
                        className="font-mono text-xs text-[#0F5132] mt-0.5"
                        aria-hidden="true"
                      >
                        —
                      </span>
                      <span>{criterion}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
