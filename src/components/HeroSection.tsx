import { EXECUTIVE_STRIP, PLATFORMS, REPORT_META } from '../data/reportData';
import { EditorialImagePlate } from './EditorialImagePlate';

export function HeroSection() {
  const getripping = PLATFORMS.getripping;
  const pulseboost = PLATFORMS.pulseboost;

  return (
    <section
      id="ozet"
      className="scroll-mt-20 pt-10 pb-14 lg:pt-14 lg:pb-16 border-b border-[#E5DFD3]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] tracking-wide mb-5">
          <span>{REPORT_META.issueLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{REPORT_META.dateLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{REPORT_META.readingTime}</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="basis-full sm:basis-auto">
            Video Yapay Zekâ Sistemleri
          </span>
        </div>

        <h1
          className="font-editorial text-[#1C1917] font-medium tracking-tight leading-[1.12] max-w-4xl mb-6"
          style={{
            fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)',
            textWrap: 'balance',
          }}
        >
          {REPORT_META.title}
        </h1>

        <p className="text-base sm:text-[17px] leading-[1.72] text-[#44403C] max-w-3xl mb-10">
          {REPORT_META.lead}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-stretch pb-10 border-b border-[#E5DFD3]">
          {[getripping, pulseboost].map((platform) => (
            <article
              key={platform.id}
              className="flex flex-col justify-between bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-6 sm:p-7"
            >
              <div>
                <div className="flex items-baseline justify-between gap-4 pb-4 mb-5 border-b border-[#ECE7DC]">
                  <div>
                    <p className="text-xs text-[#78716C] mb-1">
                      {platform.tagline}
                    </p>
                    <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                      {platform.name}
                    </h2>
                  </div>
                  <span
                    className="font-mono text-xs shrink-0"
                    style={{ color: platform.accentHex }}
                  >
                    {platform.domain}
                  </span>
                </div>

                <EditorialImagePlate
                  src={platform.imageSrc}
                  alt={platform.imageAlt}
                  caption={platform.figureCaption}
                  fallbackTitle={platform.name}
                  accentHex={platform.accentHex}
                />

                <p className="mt-5 text-[15px] leading-[1.68] text-[#44403C]">
                  {platform.summary}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#ECE7DC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                <span className="font-medium text-[#1C1917]">
                  Çalışma Döngüsü
                </span>
                <span className="font-mono text-[12px] text-[#57534E]">
                  {platform.paradigm}
                </span>
              </div>
            </article>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-8">
          {EXECUTIVE_STRIP.map((item) => (
            <div
              key={item.label}
              className="border-t border-[#D6CEBE] pt-4 flex flex-col gap-2"
            >
              <h3 className="text-xs font-medium text-[#78716C]">
                {item.label}
              </h3>
              <div className="text-sm leading-snug text-[#1C1917]">
                <span className="font-semibold text-[#1E3A8A]">Getripping: </span>
                <span>{item.getripping}</span>
              </div>
              <div className="text-sm leading-snug text-[#1C1917]">
                <span className="font-semibold text-[#0F5132]">PulseBoost: </span>
                <span>{item.pulseboost}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
