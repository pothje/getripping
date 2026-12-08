import { useState } from 'react';
import { SOURCES } from '../data/reportData';
import {
  computeRecommendation,
  type DecisionProfile,
  type GoalChoice,
  type PlatformChoice,
  type StyleChoice,
  type TechChoice,
} from '../utils/reportLogic';
import { ScenarioSimulator } from './ScenarioSimulator';

type DecisionMode = 'simulator' | 'quick';

interface DecisionEngineProps {
  onOpenWorkspace?: (target: 'pulseboost' | 'getripping') => void;
}

export function DecisionEngine({ onOpenWorkspace }: DecisionEngineProps) {
  const [engineMode, setEngineMode] = useState<DecisionMode>('simulator');
  const [profile, setProfile] = useState<DecisionProfile>({
    goal: 'optimize',
    platforms: 'multi_platform',
    techComfort: 'no_code',
    contentStyle: 'creator_craft',
  });

  const recommendation = computeRecommendation(profile);

  const updateField = <K extends keyof DecisionProfile>(
    key: K,
    value: DecisionProfile[K]
  ) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <>
      <section
        id="karar"
        className="scroll-mt-20 py-16 lg:py-20 border-b border-[#E5DFD3]"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#78716C] mb-2">
                04 · KARAR MOTORU
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
                Çalışma Biçiminize Göre Hangi Araç Daha Uygun?
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
                Kendi senaryonuzu, bütçenizi ve haftalık kurgu sürenizi girerek
                iki platformu 6 boyutta simüle edin veya hızlı profil seçiciyle
                anında yönlendirme alın.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Karar motoru modları"
              className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md self-start lg:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={engineMode === 'simulator'}
                onClick={() => setEngineMode('simulator')}
                className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                  engineMode === 'simulator'
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Özel Senaryo Simülasyonu
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={engineMode === 'quick'}
                onClick={() => setEngineMode('quick')}
                className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                  engineMode === 'quick'
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Hızlı 4 Parametre
              </button>
            </div>
          </div>

          <div className={engineMode === 'simulator' ? '' : 'hidden'}>
            <ScenarioSimulator onOpenWorkspace={onOpenWorkspace} />
          </div>

          {engineMode === 'quick' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-7 space-y-6">
                <fieldset>
                  <legend className="text-sm font-semibold text-[#1C1917] mb-2.5">
                    1. Öncelikli Hedefiniz
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'automate', label: 'Otomatik video üretimi' },
                        { id: 'optimize', label: 'Mevcut videoyu iyileştirme' },
                        { id: 'both', label: 'İkisini birlikte yürütme' },
                    ] as { id: GoalChoice; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={profile.goal === opt.id}
                      onClick={() => updateField('goal', opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        profile.goal === opt.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#44403C] border-[#D6CEBE] hover:border-[#78716C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pt-5 border-t border-[#ECE7DC]">
                <legend className="text-sm font-semibold text-[#1C1917] mb-2.5">
                  2. Yayın Platformlarınız
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'instagram_only', label: 'Yalnızca Instagram Reels' },
                      {
                        id: 'multi_platform',
                        label: 'YouTube + TikTok + Reels',
                      },
                    ] as { id: PlatformChoice; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={profile.platforms === opt.id}
                      onClick={() => updateField('platforms', opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        profile.platforms === opt.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#44403C] border-[#D6CEBE] hover:border-[#78716C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pt-5 border-t border-[#ECE7DC]">
                <legend className="text-sm font-semibold text-[#1C1917] mb-2.5">
                  3. Teknik Kurulum Tercihiniz
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'developer', label: 'Claude Code & terminal uygundur' },
                      { id: 'no_code', label: 'Kodsuz web / mobil arayüz' },
                    ] as { id: TechChoice; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={profile.techComfort === opt.id}
                      onClick={() => updateField('techComfort', opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        profile.techComfort === opt.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#44403C] border-[#D6CEBE] hover:border-[#78716C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pt-5 border-t border-[#ECE7DC]">
                <legend className="text-sm font-semibold text-[#1C1917] mb-2.5">
                  4. İçerik Üretim Tarzınız
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'saas_volume', label: 'SaaS / büyüme & yüksek hacim' },
                      { id: 'creator_craft', label: 'Kamera önü & editoryal kalite' },
                    ] as { id: StyleChoice; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={profile.contentStyle === opt.id}
                      onClick={() => updateField('contentStyle', opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-sm border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        profile.contentStyle === opt.id
                          ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                          : 'bg-[#F9F7F2] text-[#44403C] border-[#D6CEBE] hover:border-[#78716C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div
              aria-live="polite"
              className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8"
            >
              <p className="font-mono text-xs text-[#78716C] mb-2">
                SONUÇ DEĞERLENDİRMESİ
              </p>
              <h3 className="font-editorial text-2xl font-medium text-[#1C1917] mb-4">
                {recommendation.title}
              </h3>

              {/* Proportional Fit Bar (text + numbers + color, accessible) */}
              <div className="mb-6">
                <div className="flex items-baseline justify-between text-xs font-mono tabular-figures mb-2">
                  <span className="text-[#1E3A8A] font-semibold">
                    Getripping Uyumu: %{recommendation.getrippingFitPct}
                  </span>
                  <span className="text-[#0F5132] font-semibold">
                    PulseBoost Uyumu: %{recommendation.pulseboostFitPct}
                  </span>
                </div>
                <div className="relative w-full h-2.5 bg-[#0F5132] rounded-xs overflow-hidden">
                  <div
                    className="h-full w-full bg-[#1E3A8A] origin-left transition-transform duration-150"
                    style={{
                      transform: `scaleX(${recommendation.getrippingFitPct / 100})`,
                    }}
                  />
                </div>
              </div>

              <p className="text-[15px] leading-[1.7] text-[#44403C] mb-6">
                {recommendation.rationale}
              </p>

              <div className="pt-5 border-t border-[#ECE7DC] mb-5">
                <h4 className="text-xs font-semibold text-[#1C1917] mb-3">
                  Önerilen İlk 3 Uygulama Adımı
                </h4>
                <ol className="space-y-2.5 text-sm leading-relaxed text-[#44403C]">
                  {recommendation.actionSteps.map((step, index) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-[#78716C] mt-0.5 tabular-figures">
                        0{index + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-4 border-t border-[#ECE7DC] text-sm text-[#57534E]">
                <strong className="text-[#9A3412]">Kritik Dikkat Noktası: </strong>
                {recommendation.watchOut}
              </div>
            </div>
          </div>
          )}
        </div>
      </section>

      {/* Sources & Institutional Footnotes */}
      <section className="py-14 bg-[#F4F0E8]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8">
            <p className="font-mono text-xs text-[#78716C] mb-2">
              05 · KAYNAKÇA VE METODOLOJİ
            </p>
            <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
              İncelenen Birincil Kaynaklar
            </h2>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SOURCES.map((src) => (
              <li
                key={src.id}
                className="border-t border-[#D6CEBE] pt-4 text-sm"
              >
                <div className="flex items-baseline gap-2.5 mb-1">
                  <span className="font-mono text-xs text-[#78716C] tabular-figures">
                    [{src.id}]
                  </span>
                  <span className="font-semibold text-[#1C1917]">
                    {src.publisher}
                  </span>
                </div>
                <div className="text-[#44403C] mb-1">{src.title}</div>
                <p className="text-xs leading-relaxed text-[#78716C]">
                  {src.scope}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
