import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  size?: 'sidebar' | 'hero';
}

/**
 * Logo Trung tâm Ngoại ngữ IEC (chỉ hiển thị hình logo, không kèm chữ bên cạnh).
 * Tự động hoán đổi giữa phiên bản nền sáng (logo-iec-light.png) và nền tối (logo-iec-dark.png).
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  size = 'sidebar',
}) => {
  const imgHeight =
    size === 'hero' ? 'h-12 sm:h-14' : compact ? 'h-8' : 'h-11';

  return (
    <span className="inline-flex items-center select-none shrink-0">
      <img
        src="/logo-iec-light.png"
        alt="Trung tâm Ngoại ngữ IEC"
        className={`${imgHeight} w-auto object-contain block dark:hidden`}
      />
      <img
        src="/logo-iec-dark.png"
        alt="Trung tâm Ngoại ngữ IEC"
        className={`${imgHeight} w-auto object-contain hidden dark:block brightness-110 contrast-105`}
      />
    </span>
  );
};
