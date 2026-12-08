import { useState } from 'react';
import { Layers } from 'lucide-react';

interface EditorialImagePlateProps {
  src: string;
  alt: string;
  caption: string;
  fallbackTitle: string;
  accentHex: string;
}

export function EditorialImagePlate({
  src,
  alt,
  caption,
  fallbackTitle,
  accentHex,
}: EditorialImagePlateProps) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className="m-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm border border-[#E5DFD3] bg-[#F2EFE8]">
        {!failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F2EFE8]">
            <Layers
              className="w-7 h-7 mb-3"
              style={{ color: accentHex }}
              aria-hidden="true"
            />
            <span className="font-editorial text-base text-[#1C1917]">
              {fallbackTitle}
            </span>
          </div>
        )}
      </div>
      <figcaption className="mt-2.5 font-editorial italic text-xs leading-relaxed text-[#78716C]">
        {caption}
      </figcaption>
    </figure>
  );
}
