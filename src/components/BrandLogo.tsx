import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

/**
 * Logo học thuật riêng cho "Ôn thi vào 10 Cô Hòa"
 * (Nền xanh rêu #1B4D3E phẳng với biểu tượng quyển sách mở + mốc lớp 10, chữ Newsreader serif)
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 text-left select-none">
      {/* Bespoke Academic Emblem */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={compact ? 'w-7 h-7 shrink-0' : 'w-8 h-8 shrink-0'}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#1B4D3E" />
        <rect
          x="3.5"
          y="3.5"
          width="29"
          height="29"
          rx="5.5"
          stroke="#FDFBF7"
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        {/* Open book base line */}
        <path
          d="M9.5 25.5C12.2 24.3 15.2 24.3 18 25.8C20.8 24.3 23.8 24.3 26.5 25.5"
          stroke="#FDFBF7"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Academic "10" numeral */}
        <text
          x="18"
          y="20.5"
          textAnchor="middle"
          fill="#FDFBF7"
          fontFamily="Newsreader, Georgia, serif"
          fontSize="14.5"
          fontWeight="500"
          letterSpacing="-0.5"
        >
          10
        </text>
      </svg>

      {!compact ? (
        <span className="flex flex-col leading-tight min-w-0">
          <span className="font-serif text-[15px] font-medium text-ink tracking-[-0.01em] truncate">
            Ôn thi vào 10 Cô Hòa
          </span>
          <span className="text-[11px] text-ink-muted truncate">
            Kho đề luyện thi Tiếng Anh
          </span>
        </span>
      ) : (
        <span className="font-serif text-[15px] font-medium text-ink tracking-[-0.01em] truncate">
          Ôn thi vào 10 Cô Hòa
        </span>
      )}
    </span>
  );
};
