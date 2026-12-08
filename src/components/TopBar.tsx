import { Check, Download } from 'lucide-react';

interface TopBarProps {
  readingProgress: number;
  exportConfirmed: boolean;
  onExportMarkdown: () => void;
}

const NAV_ITEMS = [
  { href: '#ozet', label: 'Özet' },
  { href: '#mimari', label: 'Çalışma Mimarisi' },
  { href: '#karsilastirma', label: 'Karşılaştırma' },
  { href: '#maliyet', label: 'Maliyet' },
  { href: '#karar', label: 'Karar Motoru' },
];

export function TopBar({
  readingProgress,
  exportConfirmed,
  onExportMarkdown,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#F9F7F2]/95 backdrop-blur-sm border-b border-[#E5DFD3]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
        <a
          href="#ozet"
          className="font-editorial text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
        >
          Analiz Raporu
        </a>

        <nav
          aria-label="Rapor bölümleri"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="py-1 whitespace-nowrap shrink-0 hover:text-[#1C1917] hover:underline underline-offset-4 decoration-[#A8A29E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F9F7F2] bg-[#1C1917] rounded-md hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            {exportConfirmed ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>İndirildi</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Raporu İndir (.md)</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-[#ECE7DC] overflow-hidden"
      >
        <div
          className="h-full bg-[#1C1917] origin-left transition-transform duration-150"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, readingProgress))})` }}
        />
      </div>
    </header>
  );
}
