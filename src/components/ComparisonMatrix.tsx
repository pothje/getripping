import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import {
  COMPARISON_ROWS,
  type ComparisonCategory,
} from '../data/reportData';
import { filterComparisonRows } from '../utils/reportLogic';

const CATEGORIES: ComparisonCategory[] = [
  'Tümü',
  'Mimari & AI',
  'Video Üretimi',
  'Analiz & Teşhis',
  'Platform & Erişim',
  'Maliyet',
];

export function ComparisonMatrix() {
  const [selectedCategory, setSelectedCategory] =
    useState<ComparisonCategory>('Tümü');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(
    'core-purpose'
  );

  const filteredRows = filterComparisonRows(
    COMPARISON_ROWS,
    selectedCategory,
    searchQuery
  );

  const handleResetFilters = () => {
    setSelectedCategory('Tümü');
    setSearchQuery('');
  };

  return (
    <section
      id="karsilastirma"
      className="scroll-mt-20 py-16 lg:py-20 border-b border-[#E5DFD3]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <p className="font-mono text-xs text-[#78716C] mb-2">
            02 · KARŞILAŞTIRMA MATRİSİ
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
            12 Kritik Boyutta Yan Yana Değerlendirme
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            Kategoriye veya anahtar kelimeye göre filtreleyin; herhangi bir
            satırı açarak o farkın pratik iş akışına etkisini okuyun.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div
            role="group"
            aria-label="Karşılaştırma kategorisi"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] border border-[#E5DFD3] rounded-md"
          >
            {CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <label htmlFor="matrix-search" className="sr-only">
              Karşılaştırma tablosunda ara
            </label>
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="matrix-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Örn. Claude, kredi, Trial Reels..."
              className="w-full pl-9 pr-9 py-2 text-sm bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1E3A8A]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#78716C] mb-3 font-mono tabular-figures">
          <span>
            Gösterilen: {filteredRows.length} / {COMPARISON_ROWS.length} kriter
          </span>
          <span>Detaylı mimari notu görmek için satır başlığına tıklayın</span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm p-10 text-center">
            <p className="font-editorial text-lg text-[#1C1917] mb-2">
              Eşleşen karşılaştırma kriteri bulunamadı
            </p>
            <p className="text-sm text-[#57534E] mb-5">
              &ldquo;{searchQuery}&rdquo; araması ve seçili kategori için sonuç
              yok.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 text-xs font-medium text-[#F9F7F2] bg-[#1C1917] rounded-sm hover:bg-[#292524] transition-colors cursor-pointer"
            >
              Filtreleri Sıfırla
            </button>
          </div>
        ) : (
          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#D6CEBE] bg-[#F5F2EB]">
                  <th
                    scope="col"
                    className="py-3.5 px-5 text-xs font-semibold text-[#57534E] w-[24%]"
                  >
                    Değerlendirme Boyutu
                  </th>
                  <th
                    scope="col"
                    className="py-3.5 px-5 text-xs font-semibold text-[#1E3A8A] w-[35%]"
                  >
                    Getripping (getripping.com)
                  </th>
                  <th
                    scope="col"
                    className="py-3.5 px-5 text-xs font-semibold text-[#0F5132] w-[35%]"
                  >
                    PulseBoost AI (pulseboost.ai)
                  </th>
                  <th
                    scope="col"
                    className="py-3.5 px-4 text-xs font-semibold text-[#57534E] text-right w-[6%]"
                  >
                    Not
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DC]">
                {filteredRows.map((row) => {
                  const isExpanded = expandedRowId === row.id;
                  return (
                    <Fragment key={row.id}>
                      <tr className="align-top hover:bg-[#FAF8F4] transition-colors">
                        <th scope="row" className="py-4 px-5 font-normal">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedRowId(isExpanded ? null : row.id)
                            }
                            className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                          >
                            <div className="text-sm font-semibold text-[#1C1917] group-hover:underline underline-offset-2">
                              {row.dimension}
                            </div>
                            <div className="text-xs text-[#78716C] mt-1">
                              {row.category}
                            </div>
                          </button>
                        </th>
                        <td className="py-4 px-5 text-sm leading-relaxed text-[#44403C]">
                          {row.getripping}
                        </td>
                        <td className="py-4 px-5 text-sm leading-relaxed text-[#44403C]">
                          {row.pulseboost}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`${row.dimension} mimari notunu ${
                              isExpanded ? 'gizle' : 'göster'
                            }`}
                            onClick={() =>
                              setExpandedRowId(isExpanded ? null : row.id)
                            }
                            className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFECE4] transition-colors cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#FAF8F4]">
                          <td colSpan={4} className="py-3.5 px-5">
                            <p className="text-sm leading-relaxed text-[#44403C] max-w-4xl">
                              <span className="font-mono text-xs font-semibold text-[#1C1917] mr-2">
                                Mimari Değerlendirme:
                              </span>
                              {row.architecturalNote}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
