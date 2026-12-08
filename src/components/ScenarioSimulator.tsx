import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { PulseDepth } from '../data/reportData';
import {
  SCENARIO_PRESETS,
  simulateCustomScenario,
  validateScenarioInput,
  type CustomScenarioInput,
  type SavedScenarioSnapshot,
  type ScenarioChannel,
} from '../utils/scenarioSimulator';

const STORAGE_KEY = 'studio_decision_scenarios_v1';

const ALL_CHANNELS: ScenarioChannel[] = [
  'Instagram Reels',
  'TikTok',
  'YouTube Shorts',
  'YouTube Uzun Form',
];

const DEPTH_OPTIONS: { id: PulseDepth; label: string }[] = [
  { id: 'standard', label: 'Standard (1× kredi)' },
  { id: 'high', label: 'High Standard (2× kredi)' },
  { id: 'legendary', label: 'Legendary 1M+ (3× kredi)' },
];

const PRIORITY_SLIDERS: Array<{
  key: 'automationPriority' | 'diagnosticDepthPriority' | 'creativeControlPriority';
  label: string;
  lowHint: string;
  highHint: string;
}> = [
  {
    key: 'automationPriority',
    label: 'Uçtan Uca Otomasyon ve Hacim Önceliği',
    lowHint: 'Düşük',
    highHint: 'Kritik',
  },
  {
    key: 'diagnosticDepthPriority',
    label: 'Yayın Öncesi Teşhis ve Tutma Derinliği',
    lowHint: 'Temel',
    highHint: 'Cerrahi',
  },
  {
    key: 'creativeControlPriority',
    label: 'Kamera Önü ve Manuel Kurgu Kontrolü',
    lowHint: 'Esnek',
    highHint: 'Tam Kontrol',
  },
];

function readSavedScenarios(): SavedScenarioSnapshot[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedScenarioSnapshot[]) : [];
  } catch {
    return [];
  }
}

interface ScenarioSimulatorProps {
  onOpenWorkspace?: (target: 'pulseboost' | 'getripping') => void;
}

export function ScenarioSimulator({ onOpenWorkspace }: ScenarioSimulatorProps) {
  const [input, setInput] = useState<CustomScenarioInput>(
    () => SCENARIO_PRESETS[0].input
  );
  const [activePresetId, setActivePresetId] = useState<string>(
    SCENARIO_PRESETS[0].id
  );
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioSnapshot[]>(
    () => readSavedScenarios()
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScenarios));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [savedScenarios]);

  const result = simulateCustomScenario(input);

  const updateInput = <K extends keyof CustomScenarioInput>(
    key: K,
    value: CustomScenarioInput[K]
  ) => {
    setFormError(null);
    setSaveFeedback(null);
    setActivePresetId('custom');
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const toggleChannel = (channel: ScenarioChannel) => {
    setFormError(null);
    setSaveFeedback(null);
    setActivePresetId('custom');
    setInput((prev) => {
      const exists = prev.channels.includes(channel);
      if (exists && prev.channels.length === 1) {
        setFormError('En az bir yayın kanalı seçili kalmalıdır.');
        return prev;
      }
      return {
        ...prev,
        channels: exists
          ? prev.channels.filter((c) => c !== channel)
          : [...prev.channels, channel],
      };
    });
  };

  const applyPreset = (presetId: string) => {
    const found = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setFormError(null);
    setSaveFeedback(null);
    setActivePresetId(found.id);
    setInput({ ...found.input, channels: [...found.input.channels] });
  };

  const handleReset = () => {
    applyPreset(SCENARIO_PRESETS[0].id);
  };

  const handleSaveScenario = () => {
    const validation = validateScenarioInput(input);
    if (!validation.valid) {
      setFormError(validation.error ?? 'Senaryo bilgileri eksik.');
      return;
    }

    const snapshot: SavedScenarioSnapshot = {
      id: `scn-${Date.now()}`,
      savedAt: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      input: { ...input, channels: [...input.channels] },
      result,
    };

    setSavedScenarios((prev) => [snapshot, ...prev].slice(0, 8));
    setFormError(null);
    setSaveFeedback(`"${input.scenarioName.trim()}" karşılaştırma tablosuna eklendi.`);
  };

  const handleLoadSaved = (snapshot: SavedScenarioSnapshot) => {
    setInput({
      ...snapshot.input,
      channels: [...snapshot.input.channels],
    });
    setActivePresetId('custom');
    setFormError(null);
    setSaveFeedback(`"${snapshot.input.scenarioName}" simülatöre geri yüklendi.`);
  };

  const handleRemoveSaved = (id: string) => {
    setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
  };

  const winnerAccent =
    result.winner === 'getripping'
      ? 'text-[#1E3A8A]'
      : result.winner === 'pulseboost'
      ? 'text-[#0F5132]'
      : 'text-[#1C1917]';

  return (
    <div className="space-y-8">
      {/* Preset Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E5DFD3]">
        <div className="flex items-center gap-2 text-xs text-[#57534E]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#78716C] shrink-0" aria-hidden="true" />
          <span className="font-medium text-[#1C1917]">Hazır Başlangıç Senaryoları:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SCENARIO_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#F9F7F2] border-[#1C1917]'
                    : 'bg-[#FFFFFF] text-[#44403C] border-[#D6CEBE] hover:border-[#78716C]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sıfırla</span>
          </button>
        </div>
      </div>

      {/* Main 12-Column Simulation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: User Scenario Form */}
        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-7 space-y-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="scenario-name-input"
                className="block text-xs font-semibold text-[#1C1917] mb-1.5"
              >
                1. Senaryo Adı
              </label>
              <input
                id="scenario-name-input"
                type="text"
                value={input.scenarioName}
                onChange={(e) => updateInput('scenarioName', e.target.value)}
                placeholder="Örn. B2B SaaS Günlük Reels veya YouTube Eğitim Kanalı"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="scenario-brief-textarea"
                className="block text-xs font-semibold text-[#1C1917] mb-1.5"
              >
                2. Kendi Senaryonuzu Tarif Edin
              </label>
              <textarea
                id="scenario-brief-textarea"
                rows={3}
                value={input.scenarioBrief}
                onChange={(e) => updateInput('scenarioBrief', e.target.value)}
                placeholder="Örn. Haftada 4 YouTube Shorts ve TikTok üretiyorum, kamera önü kalitesini koruyarak kodsuz bir arayüzde retention düşüşlerini görmek istiyorum..."
                className="w-full px-3 py-2 text-sm leading-relaxed bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
              />
              {result.detectedSignals.length > 0 && (
                <div className="mt-2 text-xs text-[#57534E]">
                  <span className="font-mono text-[11px] text-[#78716C] mr-1.5">
                    Metinden algılanan ipuçları:
                  </span>
                  {result.detectedSignals.map((sig, idx) => (
                    <span key={sig.label}>
                      {idx > 0 ? ' · ' : ''}
                      <span
                        className={
                          sig.favors === 'getripping'
                            ? 'text-[#1E3A8A] font-medium'
                            : 'text-[#0F5132] font-medium'
                        }
                      >
                        {sig.label}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Operational Sliders */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-4">
            <p className="text-xs font-semibold text-[#1C1917]">
              3. Hacim, Bütçe ve Zaman Kısıtları
            </p>

            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <label htmlFor="sim-videos-range" className="text-[#44403C]">
                  Aylık Video Hedefi
                </label>
                <span className="font-mono font-semibold text-[#1C1917] tabular-figures">
                  {input.monthlyVideos} video / ay
                </span>
              </div>
              <input
                id="sim-videos-range"
                type="range"
                min={4}
                max={90}
                step={2}
                value={input.monthlyVideos}
                onChange={(e) =>
                  updateInput('monthlyVideos', Number(e.target.value))
                }
                className="w-full accent-[#1C1917] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <label htmlFor="sim-budget-range" className="text-[#44403C]">
                  Aylık Araç Bütçesi (USD)
                </label>
                <span className="font-mono font-semibold text-[#1C1917] tabular-figures">
                  ${input.monthlyBudgetUsd} / ay
                </span>
              </div>
              <input
                id="sim-budget-range"
                type="range"
                min={20}
                max={400}
                step={10}
                value={input.monthlyBudgetUsd}
                onChange={(e) =>
                  updateInput('monthlyBudgetUsd', Number(e.target.value))
                }
                className="w-full accent-[#1C1917] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <label htmlFor="sim-hours-range" className="text-[#44403C]">
                  Haftalık Video / Kurgu İçin Ayrılan Süre
                </label>
                <span className="font-mono font-semibold text-[#1C1917] tabular-figures">
                  {input.weeklyHoursAvailable} saat / hafta
                </span>
              </div>
              <input
                id="sim-hours-range"
                type="range"
                min={1}
                max={30}
                step={1}
                value={input.weeklyHoursAvailable}
                onChange={(e) =>
                  updateInput('weeklyHoursAvailable', Number(e.target.value))
                }
                className="w-full accent-[#1C1917] cursor-pointer"
              />
            </div>
          </div>

          {/* Target Channels & Technical Flags */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-4">
            <fieldset>
              <legend className="text-xs font-semibold text-[#1C1917] mb-2">
                4. Hedef Yayın Kanalları
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {ALL_CHANNELS.map((channel) => {
                  const checked = input.channels.includes(channel);
                  return (
                    <label
                      key={channel}
                      className={`flex items-center gap-2 px-3 py-2 text-xs rounded-sm border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#F7F5F0] border-[#1C1917] text-[#1C1917] font-medium'
                          : 'bg-[#FFFFFF] border-[#E5DFD3] text-[#57534E] hover:border-[#A8A29E]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChannel(channel)}
                        className="accent-[#1C1917]"
                      />
                      <span>{channel}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-2.5 text-xs text-[#44403C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.hasTechnicalSetup}
                  onChange={(e) =>
                    updateInput('hasTechnicalSetup', e.target.checked)
                  }
                  className="mt-0.5 accent-[#1E3A8A]"
                />
                <span>Terminal / Claude Code kurulumu yapabilirim</span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-[#44403C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.hasClaudeMax}
                  onChange={(e) => updateInput('hasClaudeMax', e.target.checked)}
                  className="mt-0.5 accent-[#1E3A8A]"
                />
                <span>Mevcut Claude Max aboneliğim var</span>
              </label>
            </div>

            <div>
              <label
                htmlFor="sim-depth-select"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                PulseBoost Kıyaslama Derinliği
              </label>
              <select
                id="sim-depth-select"
                value={input.pulseDepth}
                onChange={(e) =>
                  updateInput('pulseDepth', e.target.value as PulseDepth)
                }
                className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
              >
                {DEPTH_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Priority Weights */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-3.5">
            <p className="text-xs font-semibold text-[#1C1917]">
              5. Öncelik Ağırlıkları (1–5)
            </p>
            {PRIORITY_SLIDERS.map((slider) => {
              const val = input[slider.key];
              return (
                <div key={slider.key}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <label
                      htmlFor={`sim-${slider.key}`}
                      className="text-[#44403C]"
                    >
                      {slider.label}
                    </label>
                    <span className="font-mono font-semibold text-[#1C1917] tabular-figures">
                      {val} / 5
                    </span>
                  </div>
                  <input
                    id={`sim-${slider.key}`}
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={val}
                    onChange={(e) =>
                      updateInput(slider.key, Number(e.target.value))
                    }
                    className="w-full accent-[#1C1917] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#78716C]">
                    <span>{slider.lowHint}</span>
                    <span>{slider.highHint}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Validation / Save Action */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-3">
            {formError && (
              <p
                role="alert"
                className="text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3 py-2"
              >
                {formError}
              </p>
            )}
            {saveFeedback && (
              <p
                role="status"
                className="text-xs text-[#0F5132] bg-[#EDF5F0] border border-[#C6E0D0] rounded-sm px-3 py-2"
              >
                {saveFeedback}
              </p>
            )}
            <button
              type="button"
              onClick={handleSaveScenario}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#F9F7F2] bg-[#1C1917] hover:bg-[#292524] rounded-sm transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
              <span>Senaryoyu Karşılaştırmaya Ekle</span>
            </button>
          </div>
        </div>

        {/* Right: Live Simulation Verdict, 6-Dimension Breakdown & 3-Month Projection */}
        <div
          aria-live="polite"
          className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-8 space-y-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="font-mono text-xs text-[#78716C]">
                CANLI SİMÜLASYON SONUCU
              </span>
              <span className={`font-mono text-xs font-semibold ${winnerAccent}`}>
                {result.confidenceLabel}
              </span>
            </div>
            <h3 className="font-editorial text-2xl font-medium text-[#1C1917] leading-snug">
              {result.title}
            </h3>
          </div>

          {/* Score Summary & Proportional Fit Bar */}
          <div>
            <div className="flex items-baseline justify-between text-xs font-mono tabular-figures mb-2">
              <span className="text-[#1E3A8A] font-semibold">
                Getripping: {result.getrippingScore}/100 (%{result.getrippingFitPct})
              </span>
              <span className="text-[#0F5132] font-semibold">
                PulseBoost: {result.pulseboostScore}/100 (%{result.pulseboostFitPct})
              </span>
            </div>
            <div className="relative w-full h-2.5 bg-[#0F5132] rounded-xs overflow-hidden">
              <div
                className="h-full w-full bg-[#1E3A8A] origin-left transition-transform duration-150"
                style={{
                  transform: `scaleX(${result.getrippingFitPct / 100})`,
                }}
              />
            </div>
          </div>

          <p className="text-sm leading-[1.7] text-[#44403C]">{result.summary}</p>

          {/* 3-Month Projection Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#ECE7DC]">
            <div className="p-4 bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E3A8A]">
                  Getripping · 3 Aylık Tahmin
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    result.projections.getripping.budgetFit === 'over'
                      ? 'text-[#9A3412] font-semibold'
                      : 'text-[#57534E]'
                  }`}
                >
                  {result.projections.getripping.budgetFit === 'over'
                    ? 'Bütçeyi aşıyor'
                    : result.projections.getripping.budgetFit === 'stretch'
                    ? 'Bütçe sınırında'
                    : 'Bütçe içi'}
                </span>
              </div>
              <div className="font-mono text-lg font-semibold text-[#1C1917] tabular-figures">
                ${result.projections.getripping.quarterlyCostUsd}
                <span className="text-xs font-normal text-[#78716C] ml-1.5">
                  ({result.projections.getripping.monthlyCostLabel})
                </span>
              </div>
              <div className="text-xs text-[#44403C] font-mono tabular-figures">
                İş yükü: ~{result.projections.getripping.monthlyHours} saat/ay (
                {result.projections.getripping.hoursFit === 'ok'
                  ? 'kapasite içi'
                  : 'süre dar'}
                )
              </div>
              <div className="text-[11px] text-[#78716C]">
                {result.projections.getripping.extraMetricLabel}
              </div>
            </div>

            <div className="p-4 bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F5132]">
                  PulseBoost · 3 Aylık Tahmin
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    result.projections.pulseboost.budgetFit === 'over'
                      ? 'text-[#9A3412] font-semibold'
                      : 'text-[#57534E]'
                  }`}
                >
                  {result.projections.pulseboost.budgetFit === 'over'
                    ? 'Bütçeyi aşıyor'
                    : result.projections.pulseboost.budgetFit === 'stretch'
                    ? 'Bütçe sınırında'
                    : 'Bütçe içi'}
                </span>
              </div>
              <div className="font-mono text-lg font-semibold text-[#1C1917] tabular-figures">
                ~${result.projections.pulseboost.quarterlyCostUsd}
                <span className="text-xs font-normal text-[#78716C] ml-1.5">
                  ({result.projections.pulseboost.monthlyCostLabel})
                </span>
              </div>
              <div className="text-xs text-[#44403C] font-mono tabular-figures">
                İş yükü: ~{result.projections.pulseboost.monthlyHours} saat/ay (
                {result.projections.pulseboost.hoursFit === 'ok'
                  ? 'kapasite içi'
                  : 'süre darboğazı'}
                )
              </div>
              <div className="text-[11px] text-[#78716C]">
                {result.projections.pulseboost.extraMetricLabel}
              </div>
            </div>
          </div>

          {/* 6-Dimension Breakdown */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-4">
            <h4 className="text-xs font-semibold text-[#1C1917]">
              6 Boyutlu Senaryo Kırılımı
            </h4>
            <div className="space-y-3.5">
              {result.dimensions.map((dim) => (
                <div key={dim.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1C1917]">{dim.label}</span>
                    <span className="font-mono text-[11px] tabular-figures text-[#57534E]">
                      <span className="text-[#1E3A8A] font-semibold">
                        G:{dim.getripping}
                      </span>
                      <span className="mx-1.5 text-[#D6CEBE]">/</span>
                      <span className="text-[#0F5132] font-semibold">
                        P:{dim.pulseboost}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-1.5 bg-[#EFECE4] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#1E3A8A] origin-left transition-transform duration-150"
                        style={{ transform: `scaleX(${dim.getripping / 100})` }}
                      />
                    </div>
                    <div className="h-1.5 bg-[#EFECE4] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#0F5132] origin-left transition-transform duration-150"
                        style={{ transform: `scaleX(${dim.pulseboost / 100})` }}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#78716C]">
                    {dim.note}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Action Steps & WatchOut */}
          <div className="pt-5 border-t border-[#ECE7DC] space-y-4">
            <div>
              <h4 className="text-xs font-semibold text-[#1C1917] mb-2.5">
                Bu Senaryo İçin İlk 3 Adım
              </h4>
              <ol className="space-y-2 text-sm leading-relaxed text-[#44403C]">
                {result.actionSteps.map((step, idx) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#78716C] mt-0.5 tabular-figures">
                      0{idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="pt-4 border-t border-[#ECE7DC] text-xs leading-relaxed text-[#57534E]">
              <strong className="text-[#9A3412]">Kritik Risk / Darboğaz: </strong>
              {result.watchOut}
            </div>

            {onOpenWorkspace && (
              <div className="pt-4 border-t border-[#ECE7DC] flex flex-wrap gap-2.5">
                {result.winner !== 'pulseboost' && (
                  <button
                    type="button"
                    onClick={() => onOpenWorkspace('getripping')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#F9F7F2] bg-[#1E3A8A] hover:bg-[#1E40AF] rounded-sm cursor-pointer transition-colors"
                  >
                    <span>Getripping Engine’de Dene</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                {result.winner !== 'getripping' && (
                  <button
                    type="button"
                    onClick={() => onOpenWorkspace('pulseboost')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#F9F7F2] bg-[#0F5132] hover:bg-[#146C43] rounded-sm cursor-pointer transition-colors"
                  >
                    <span>PulseBoost Lab’de Dene</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Scenarios Comparison Table */}
      <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="font-editorial text-xl font-medium text-[#1C1917]">
              Kayıtlı Senaryolar Karşılaştırması ({savedScenarios.length})
            </h3>
            <p className="text-xs text-[#78716C] mt-0.5">
              Farklı bütçe, hacim ve kanal senaryolarını kaydederek yan yana kıyaslayın.
            </p>
          </div>
        </div>

        {savedScenarios.length === 0 ? (
          <p className="text-sm text-[#78716C] py-4 border-t border-[#ECE7DC]">
            Henüz kayıtlı senaryo yok. Yukarıda kendi senaryonuzu tanımlayıp{' '}
            <strong className="text-[#1C1917]">Senaryoyu Karşılaştırmaya Ekle</strong>{' '}
            düğmesine tıkladığınızda burada yan yana listelenir.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-[#ECE7DC]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-[#78716C] font-mono">
                  <th className="py-3 pr-4 font-medium">Senaryo</th>
                  <th className="py-3 px-3 font-medium">Hacim / Bütçe</th>
                  <th className="py-3 px-3 font-medium">Önerilen</th>
                  <th className="py-3 px-3 font-medium">Uyum (G / P)</th>
                  <th className="py-3 px-3 font-medium">3 Aylık Maliyet</th>
                  <th className="py-3 pl-3 text-right font-medium">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DC]">
                {savedScenarios.map((snap) => {
                  const winnerLabel =
                    snap.result.winner === 'getripping'
                      ? 'Getripping'
                      : snap.result.winner === 'pulseboost'
                      ? 'PulseBoost AI'
                      : 'Hibrit';
                  const winnerColor =
                    snap.result.winner === 'getripping'
                      ? 'text-[#1E3A8A]'
                      : snap.result.winner === 'pulseboost'
                      ? 'text-[#0F5132]'
                      : 'text-[#1C1917]';
                  const recQuarterly =
                    snap.result.winner === 'getripping'
                      ? `$${snap.result.projections.getripping.quarterlyCostUsd}`
                      : snap.result.winner === 'pulseboost'
                      ? `~$${snap.result.projections.pulseboost.quarterlyCostUsd}`
                      : `~$${
                          snap.result.projections.getripping.quarterlyCostUsd +
                          snap.result.projections.pulseboost.quarterlyCostUsd
                        }`;

                  return (
                    <tr key={snap.id} className="hover:bg-[#FAF8F4]">
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-[#1C1917]">
                          {snap.input.scenarioName}
                        </div>
                        <div className="text-[11px] text-[#78716C]">
                          {snap.input.channels.join(', ')} · {snap.savedAt}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-figures text-[#44403C] whitespace-nowrap">
                        {snap.input.monthlyVideos}/ay · ${snap.input.monthlyBudgetUsd}
                      </td>
                      <td className={`py-3 px-3 font-semibold whitespace-nowrap ${winnerColor}`}>
                        {winnerLabel}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-figures whitespace-nowrap">
                        <span className="text-[#1E3A8A]">%{snap.result.getrippingFitPct}</span>
                        <span className="mx-1 text-[#D6CEBE]">/</span>
                        <span className="text-[#0F5132]">%{snap.result.pulseboostFitPct}</span>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-figures text-[#1C1917] whitespace-nowrap">
                        {recQuarterly}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleLoadSaved(snap)}
                          className="text-[#1C1917] underline underline-offset-2 hover:text-[#0F5132] mr-3 cursor-pointer"
                        >
                          Yükle
                        </button>
                        <button
                          type="button"
                          aria-label={`${snap.input.scenarioName} senaryosunu sil`}
                          onClick={() => handleRemoveSaved(snap.id)}
                          className="inline-flex items-center text-[#78716C] hover:text-[#9A3412] align-middle cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
