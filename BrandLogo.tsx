interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'dark', size = 'md' }: BrandLogoProps) {
  const iconBox =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-11 w-11 rounded-xl' : 'h-9 w-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const textColor = variant === 'dark' ? 'text-white' : 'text-slate-900';

  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <div
        className={`${iconBox} bg-[#0F172A] border border-white/10 flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none">
          <path
            d="M4 8.5C4 7.11929 5.11929 6 6.5 6H11.3787C11.9882 6 12.5758 6.22334 13.0309 6.62791L14.4691 7.90624C14.9242 8.31081 15.5118 8.53415 16.1213 8.53415H21.5C22.8807 8.53415 24 9.65344 24 11.0342V19.5C24 20.8807 22.8807 22 21.5 22H6.5C5.11929 22 4 20.8807 4 19.5V8.5Z"
            fill="#1E293B"
            stroke="#A3E635"
            strokeWidth="1.75"
          />
          <path
            d="M10.25 14.75L12.75 17.25L18 12"
            stroke="#A3E635"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <span className={`font-display font-bold tracking-tight ${textSize} ${textColor}`}>
        Tugas<span className="text-lime-500">Pintar</span>
      </span>
    </div>
  );
}
