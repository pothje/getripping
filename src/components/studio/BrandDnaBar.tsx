import { useState } from 'react';
import { ChevronDown, ChevronUp, Dna, Plus } from 'lucide-react';
import type { BrandDnaProfile } from '../../types/studio';

interface BrandDnaBarProps {
  profiles: BrandDnaProfile[];
  activeBrand: BrandDnaProfile;
  onSelectBrand: (brandId: string) => void;
  onUpdateBrand: (updated: BrandDnaProfile) => void;
  onCreateBrand: () => void;
}

export function BrandDnaBar({
  profiles,
  activeBrand,
  onSelectBrand,
  onUpdateBrand,
  onCreateBrand,
}: BrandDnaBarProps) {
  const [expanded, setExpanded] = useState(false);

  const patch = <K extends keyof BrandDnaProfile>(
    key: K,
    value: BrandDnaProfile[K]
  ) => {
    onUpdateBrand({ ...activeBrand, [key]: value });
  };

  return (
    <section
      aria-label="Aktif Marka DNA Profili"
      data-testid="brand-dna-bar"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-sm"
    >
      <div className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#0F5132] shrink-0">
            <Dna className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Marka DNA</span>
          </div>

          <label htmlFor="active-brand-select" className="sr-only">
            Aktif Marka Profili Seç
          </label>
          <select
            id="active-brand-select"
            value={activeBrand.id}
            onChange={(e) => onSelectBrand(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-sm cursor-pointer"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.primaryPlatform}
              </option>
            ))}
          </select>

          <span className="text-xs text-[#57534E] truncate max-w-[420px]">
            <strong className="font-medium text-[#1C1917]">{activeBrand.productName}</strong>
            {' · '}
            {activeBrand.coreOffer || activeBrand.niche}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onCreateBrand();
              setExpanded(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#E5DFD3] rounded-sm hover:border-[#C6BEB0] hover:text-[#1C1917] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Yeni Profil</span>
          </button>

          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm hover:bg-[#FAF8F4] whitespace-nowrap cursor-pointer"
          >
            <span>{expanded ? 'DNA’yı Gizle' : 'DNA’yı Düzenle'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 sm:px-5 py-4 border-t border-[#ECE7DC] bg-[#FAF8F4]/70 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div>
            <label
              htmlFor="dna-name"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Profil Adı
            </label>
            <input
              id="dna-name"
              type="text"
              value={activeBrand.name}
              onChange={(e) => patch('name', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-product"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Ürün / Marka
            </label>
            <input
              id="dna-product"
              type="text"
              value={activeBrand.productName}
              onChange={(e) => patch('productName', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-platform"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Ana Platform
            </label>
            <select
              id="dna-platform"
              value={activeBrand.primaryPlatform}
              onChange={(e) =>
                patch(
                  'primaryPlatform',
                  e.target.value as BrandDnaProfile['primaryPlatform']
                )
              }
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            >
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="TikTok">TikTok</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="LinkedIn Video">LinkedIn Video</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dna-niche"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Niş / Sektör
            </label>
            <input
              id="dna-niche"
              type="text"
              value={activeBrand.niche}
              onChange={(e) => patch('niche', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-audience"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Hedef Kitle
            </label>
            <input
              id="dna-audience"
              type="text"
              value={activeBrand.targetAudience}
              onChange={(e) => patch('targetAudience', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-tone"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Marka Tonu
            </label>
            <input
              id="dna-tone"
              type="text"
              value={activeBrand.brandTone}
              onChange={(e) => patch('brandTone', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-offer"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Ana Teklif / CTA
            </label>
            <input
              id="dna-offer"
              type="text"
              value={activeBrand.coreOffer}
              onChange={(e) => patch('coreOffer', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="dna-forbidden"
              className="block text-[11px] font-medium text-[#57534E] mb-1"
            >
              Yasaklı Klişeler
            </label>
            <input
              id="dna-forbidden"
              type="text"
              value={activeBrand.forbiddenCliches}
              onChange={(e) => patch('forbiddenCliches', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm"
            />
          </div>
        </div>
      )}
    </section>
  );
}
