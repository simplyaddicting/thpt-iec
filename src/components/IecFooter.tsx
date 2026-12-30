import React from 'react';
import { Building2, FileText, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const IecFooter: React.FC = () => {
  return (
    <footer className="mt-10 border-t border-hairline bg-paper-card">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-2.5 max-w-md">
            <BrandLogo compact />
            <div className="text-sm font-bold text-ink">
              TRUNG TÂM NGOẠI NGỮ IEC
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
              <Building2 size={14} strokeWidth={1.85} className="text-accent shrink-0" />
              <span>Công ty TNHH Tư vấn giáo dục D.E.S</span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-ink-secondary">
            <div className="flex items-start gap-2">
              <Phone size={14} strokeWidth={1.85} className="text-pop shrink-0 mt-0.5" />
              <span>
                Hotline:{' '}
                <a
                  href="tel:0968206969"
                  className="font-mono font-semibold text-ink hover:text-pop transition-colors duration-150"
                >
                  096 8206969
                </a>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <FileText size={14} strokeWidth={1.85} className="text-ink-muted shrink-0 mt-0.5" />
              <span>
                MST: <span className="font-mono font-semibold text-ink">0109277673</span>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Mail size={14} strokeWidth={1.85} className="text-ink-muted shrink-0 mt-0.5" />
              <a
                href="mailto:tuvandaotaodes@gmail.com"
                className="hover:text-accent transition-colors duration-150"
              >
                tuvandaotaodes@gmail.com
              </a>
            </div>
            <div className="flex items-start gap-2">
              <MapPin size={14} strokeWidth={1.85} className="text-ink-muted shrink-0 mt-0.5" />
              <span>
                Số 10 Ngõ 19 phố Đông Tác, Phường Kim Liên, Thành phố Hà Nội, Việt Nam
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span>© {new Date().getFullYear()} Trung tâm Ngoại ngữ IEC — Công ty TNHH Tư vấn giáo dục D.E.S</span>
          <span>Nền tảng luyện thi tiếng Anh chuẩn hóa</span>
        </div>
      </div>
    </footer>
  );
};
