import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  size?: 'sidebar' | 'hero';
}

/**
 * Logo Trung tâm Ngoại ngữ IEC — Ôn thi vào 10 Cô Hòa
 * Tự động đổi giữa phiên bản nền sáng (logo-iec-light.png) và nền tối (logo-iec-dark.png)
 * để luôn nổi bật, sắc nét mà không bị khung trắng cứng khi bật Dark mode.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  size = 'sidebar',
}) => {
  const isHero = size === 'hero';
  const imgHeight = isHero ? 'h-12 sm:h-14' : compact ? 'h-7' : 'h-9';

  return (
    <span className="inline-flex items-center gap-2.5 text-left select-none min-w-0">
      <span className="relative inline-flex items-center shrink-0">
        <img
          src="/logo-iec-light.png"
          alt="Logo Trung tâm IEC"
          className={`${imgHeight} w-auto object-contain block dark:hidden`}
        />
        <img
          src="/logo-iec-dark.png"
          alt="Logo Trung tâm IEC"
          className={`${imgHeight} w-auto object-contain hidden dark:block`}
        />
      </span>

      {!isHero && (
        <span className="flex flex-col leading-tight min-w-0">
          <span className="font-serif text-[14px] font-medium text-ink tracking-[-0.01em] truncate">
            Ôn thi vào 10 Cô Hòa
          </span>
          {!compact && (
            <span className="text-[11px] text-ink-muted truncate">
              Kho đề Tiếng Anh
            </span>
          )}
        </span>
      )}
    </span>
  );
};
