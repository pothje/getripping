import { useState } from 'react';
import { PLATFORMS, type PulseDepth } from '../data/reportData';
import { computeOperationalEstimate } from '../utils/reportLogic';

const DEPTH_CHOICES: { id: PulseDepth; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'high', label: 'High Standard' },
  { id: 'legendary', label: 'Legendary' },
];

export function CostAndTradeoffs() {
  const [monthlyVideos, setMonthlyVideos] = useState<number>(20);
  const [hasClaudeMax, setHasClaudeMax] = useState<boolean>(false);
  const [pulseDepth, setPulseDepth] = useState<PulseDepth>('high');

  const estimate = computeOperationalEstimate({
    monthlyVideos,
    hasClaudeMax,
    pulseDepth,
  });

  return (
    <section
      id="maliyet"
      className="scroll-mt-20 py-16 lg:py-20 border-b border-[#E5DFD3]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-xs text-[#78716C] mb-2">
            03 · MALİYET, KISITLAR VE İŞ YÜKÜ
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
            Güçlü Yönler, Gizli Maliyetler ve Aylık Operasyon Hesabı
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            Her iki platformun abonelik bedelinin ötesinde göz önünde
            bulundurulması gereken teknik ve operasyonel maliyetler vardır.
          </p>
        </div>

        {/* Strengths and Limitations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-14">
          {[PLATFORMS.getripping, PLATFORMS.pulseboost].map((platform) => (
            <div
              key={platform.id}
              className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-7"
            >
              <div className="flex items-baseline justify-between pb-4 mb-6 border-b border-[#ECE7DC]">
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

              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-semibold text-[#1C1917] mb-3">
                    Öne Çıkan Güçlü Yönler
                  </h4>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#44403C]">
                    {platform.coreStrengths.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span
                          className="font-mono text-xs font-semibold mt-0.5 shrink-0"
                          style={{ color: platform.accentHex }}
                          aria-hidden="true"
                        >
                          +
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 border-t border-[#ECE7DC]">
                  <h4 className="text-xs font-semibold text-[#57534E] mb-3">
                    Dikkat Edilmesi Gereken Kısıtlar
                  </h4>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#57534E]">
                    {platform.keyLimitations.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span
                          className="font-mono text-xs font-semibold text-[#9A3412] mt-0.5 shrink-0"
                          aria-hidden="true"
                        >
                          −
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Operational Cost & Workload Estimator */}
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-2 pb-5 mb-6 border-b border-[#ECE7DC]">
            <div>
              <h3 className="font-editorial text-2xl font-medium text-[#1C1917]">
                İnteraktif Aylık Maliyet ve Süre Simülatörü
              </h3>
              <p className="text-sm text-[#57534E] mt-1">
                Aylık video hacminize göre iki yaklaşımın tahmini nakit maliyeti
                ve manuel kurgu iş yükünü karşılaştırın.
              </p>
            </div>
            <span className="font-mono text-xs text-[#78716C] shrink-0">
              Tahmini modelleme · USD bazlı
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <label
                    htmlFor="monthly-videos-slider"
                    className="text-sm font-medium text-[#1C1917]"
                  >
                    Aylık Video Hacmi
                  </label>
                  <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-figures">
                    {monthlyVideos} video / ay
                  </span>
                </div>
                <input
                  id="monthly-videos-slider"
                  type="range"
                  min={4}
                  max={60}
                  step={2}
                  value={monthlyVideos}
                  onChange={(e) => setMonthlyVideos(Number(e.target.value))}
                  className="w-full accent-[#1C1917] cursor-pointer"
                />
                <div className="flex justify-between font-mono text-[11px] text-[#78716C] mt-1 tabular-figures">
                  <span>4 video</span>
                  <span>30 video</span>
                  <span>60 video</span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#ECE7DC]">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasClaudeMax}
                    onChange={(e) => setHasClaudeMax(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#1E3A8A] cursor-pointer"
                  />
                  <span className="text-sm leading-relaxed text-[#44403C]">
                    <strong className="text-[#1C1917]">
                      Halihazırda Claude Code Max aboneliğim var
                    </strong>
                    <br />
                    <span className="text-xs text-[#78716C]">
                      İşaretlenmezse Getripping toplamına +$100/ay harici Claude
                      maliyeti eklenir.
                    </span>
                  </span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#ECE7DC]">
                <p className="text-sm font-medium text-[#1C1917] mb-2.5">
                  PulseBoost Ortalama Analiz Derinliği
                </p>
                <div
                  role="group"
                  aria-label="Simülatör analiz derinliği"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md"
                >
                  {DEPTH_CHOICES.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      aria-pressed={pulseDepth === choice.id}
                      onClick={() => setPulseDepth(choice.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        pulseDepth === choice.id
                          ? 'bg-[#FFFFFF] text-[#0F5132] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 lg:border-l lg:border-[#ECE7DC] lg:pl-8">
              <div className="border border-[#E5DFD3] bg-[#FAF8F4] rounded-sm p-5">
                <p className="text-xs font-semibold text-[#1E3A8A] mb-3">
                  Getripping Tahmini
                </p>
                <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures">
                  ~${estimate.getrippingTotalUsd}
                  <span className="text-xs font-normal text-[#78716C]"> / ay</span>
                </div>
                <p className="font-mono text-xs text-[#78716C] mt-1 tabular-figures">
                  ${estimate.getrippingSubscriptionUsd} plan + $
                  {estimate.claudeExtraUsd} Claude
                </p>

                <dl className="mt-5 pt-4 border-t border-[#E5DFD3] space-y-2.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#57534E]">Tahmini manuel efor</dt>
                    <dd className="font-mono font-medium text-[#1C1917] tabular-figures">
                      {estimate.getrippingManualHours} saat/ay
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#57534E]">Render otomasyonu</dt>
                    <dd className="font-medium text-[#1C1917]">Dahil</dd>
                  </div>
                </dl>
              </div>

              <div className="border border-[#E5DFD3] bg-[#FAF8F4] rounded-sm p-5">
                <p className="text-xs font-semibold text-[#0F5132] mb-3">
                  PulseBoost AI Tahmini
                </p>
                <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-figures">
                  ${estimate.pulseboostEstimatedUsdMin}–$
                  {estimate.pulseboostEstimatedUsdMax}
                  <span className="text-xs font-normal text-[#78716C]"> / ay</span>
                </div>
                <p className="font-mono text-xs text-[#78716C] mt-1 tabular-figures">
                  ~{estimate.pulseboostEstimatedCredits} analiz kredisi / ay
                </p>

                <dl className="mt-5 pt-4 border-t border-[#E5DFD3] space-y-2.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#57534E]">Tahmini çekim/kurgu</dt>
                    <dd className="font-mono font-medium text-[#1C1917] tabular-figures">
                      {estimate.pulseboostManualHours} saat/ay
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#57534E]">Kredi devri</dt>
                    <dd className="font-medium text-[#1C1917]">Devretmez</dd>
                  </div>
                </dl>
              </div>

              <div className="sm:col-span-2 pt-4 border-t border-[#ECE7DC]">
                <p className="text-sm leading-relaxed text-[#44403C]">
                  <strong className="text-[#1C1917]">Özet Yorum: </strong>
                  {estimate.costDeltaNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
