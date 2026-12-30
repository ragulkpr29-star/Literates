/**
 * Clean digital adaptation of the LITERATES – Art Emporium feather-inspired identity.
 * Supports `light` (on ivory/white backgrounds) and `dark` (on forest-green backgrounds).
 */
export default function BrandLogo({ variant = 'light', compact = false }) {
  const isDark = variant === 'dark';
  const titleColor = isDark ? 'text-ivory' : 'text-forest';
  const subColor = isDark ? 'text-copper-light' : 'text-forest/80';
  const quillStroke = isDark ? '#FAF8F2' : '#173D32';
  const fillBg = isDark ? '#285747' : '#EDE4D5';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 32 : 38}
        height={compact ? 32 : 38}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill={fillBg} />
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="15"
          stroke={isDark ? '#DDB092' : '#173D32'}
          strokeOpacity="0.22"
        />
        <path
          d="M47 12C34 15.5 23 26.5 17 40.5c-1.5 3.6-2.5 7.2-3 10.8l4.2-3.2c3.5-2.8 7.4-5.2 11.4-7.2C40.5 35.8 47.5 26.8 47 12Z"
          fill="#BD805B"
          fillOpacity={isDark ? '0.28' : '0.18'}
          stroke="#DDB092"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M14 51.3C21.5 38.5 31.8 26.2 45 14.2"
          stroke={quillStroke}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M24.5 37.5l8.5-1.6M31 29.8l8-1.1M37.5 22.8l5.8-.7"
          stroke="#BD805B"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="46.5" cy="13.2" r="2.2" fill="#DDB092" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[18px] sm:text-[21px] font-semibold tracking-[0.1em] ${titleColor}`}
        >
          LITERATES
        </span>
        {!compact && (
          <span
            className={`mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.28em] ${subColor}`}
          >
            Art Emporium
          </span>
        )}
      </span>
    </span>
  );
}
