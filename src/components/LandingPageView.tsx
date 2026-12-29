import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Crown,
  Layers,
  LogIn,
  Moon,
  Sun,
  Target,
  Zap,
} from 'lucide-react';
import { EDUCATION_LEVELS } from '../config/blueprint';
import { PACKAGES_CATALOG, formatVnd, getPackagePrice } from '../config/packages';
import { BrandLogo } from './BrandLogo';
import { IecFooter } from './IecFooter';
import type {
  BankPaymentSettings,
  EducationLevel,
  PackageCode,
  UserEntitlements,
  UserProfile,
} from '../types/exam';

interface LandingPageViewProps {
  user: UserProfile | null;
  entitlements: UserEntitlements;
  paymentSettings: BankPaymentSettings;
  totalQuestions: number;
  vocabDeckCount: number;
  lessonCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const PACKAGE_META: Record<
  PackageCode,
  {
    icon: typeof BookOpen;
    tag: string;
    urlPath: string;
  }
> = {
  vocab_grammar: {
    icon: BookOpen,
    tag: 'Flashcard · Ngữ pháp tương tác',
    urlPath: '/tu-vung-va-ngu-phap',
  },
  reading: {
    icon: Compass,
    tag: 'Chiến thuật · Kho bài đọc thật',
    urlPath: '/doc-hieu',
  },
  exam_bank: {
    icon: Layers,
    tag: '11 dạng bài chuẩn 2025',
    urlPath: '/kho-de',
  },
  combo: {
    icon: Crown,
    tag: 'Tiết kiệm nhất · Mở toàn bộ',
    urlPath: '/goi-hoc',
  },
};

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  user,
  entitlements,
  paymentSettings,
  totalQuestions,
  vocabDeckCount,
  lessonCount,
  theme,
  onToggleTheme,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('thcs');

  const isOwned = (code: PackageCode) => {
    if (code === 'combo') return entitlements.has_combo;
    if (code === 'vocab_grammar') return entitlements.has_vocab_grammar;
    if (code === 'reading') return entitlements.has_reading;
    return entitlements.has_exam_bank;
  };

  const primaryLearningRoute = entitlements.has_exam_bank
    ? '/kho-de'
    : entitlements.has_vocab_grammar
      ? '/tu-vung-va-ngu-phap'
      : entitlements.has_reading
        ? '/doc-hieu'
        : '/goi-hoc';

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur border-b border-hairline">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center shrink-0 hover:opacity-90 transition-opacity">
            <BrandLogo compact />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/tu-vung-va-ngu-phap"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors"
            >
              Từ vựng &amp; Ngữ pháp
            </Link>
            <Link
              to="/doc-hieu"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors"
            >
              Đọc hiểu
            </Link>
            <Link
              to="/kho-de"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors"
            >
              Kho đề tổng hợp
            </Link>
            <Link
              to="/goi-hoc"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors"
            >
              Gói học &amp; Combo
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors"
            >
              {theme === 'dark' ? (
                <Sun size={17} strokeWidth={1.65} />
              ) : (
                <Moon size={17} strokeWidth={1.65} />
              )}
            </button>

            {user ? (
              <Link
                to={primaryLearningRoute}
                className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Góc học tập</span>
                <ArrowRight size={15} />
              </Link>
            ) : (
              <Link
                to="/dang-nhap"
                className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <LogIn size={15} />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Open, Airy Hero (No outer card box, generous breathing room) */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-14 pb-20 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="text-sm font-medium text-ink-secondary">
                Trung tâm Ngoại ngữ IEC · Ôn thi vào 10 Cô Hòa
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold text-ink leading-[1.18] tracking-[-0.025em]">
                Học chắc nền tảng, luyện đề trúng cấu trúc{' '}
                <span className="text-accent">thi vào lớp 10 Tiếng Anh</span>
              </h1>

              <p className="text-base text-ink-secondary leading-[1.75] max-w-xl">
                Kết hợp Flashcard Từ vựng, Ngữ pháp tương tác, chiến thuật Đọc hiểu và kho đề ghép
                ngẫu nhiên 40 câu trong 60 phút — theo dõi tiến độ học mỗi ngày cho học sinh và giáo viên.
              </p>

              {/* Quiet Education Level Selector (THCS & THPT only) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-ink-muted mr-1">Cấp học:</span>
                {EDUCATION_LEVELS.map((lvl) => {
                  const active = selectedLevel === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setSelectedLevel(lvl.id)}
                      className={`h-8 px-3.5 rounded-xl text-xs font-medium transition-colors border ${
                        active
                          ? 'bg-paper-card text-ink border-hairline-strong font-semibold'
                          : 'bg-transparent text-ink-muted border-hairline hover:text-ink'
                      }`}
                    >
                      {lvl.label}
                      {!lvl.isLive && <span className="ml-1 opacity-65">(Sắp ra mắt)</span>}
                    </button>
                  );
                })}
              </div>

              {selectedLevel === 'thpt' && (
                <p className="text-xs text-ink-secondary bg-paper-card border border-hairline rounded-xl px-4 py-3 max-w-lg leading-relaxed">
                  Chương trình THPT (Lớp 10–12 &amp; Tốt nghiệp) đang được chuẩn hóa học liệu. Hiện tại chương trình THCS &amp; Vào 10 đã mở đầy đủ các gói học.
                </p>
              )}

              {/* Primary + Secondary Action + Quiet Link */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/tu-vung-va-ngu-phap"
                  className="h-12 px-6 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2 shadow-paper transition-colors active:scale-[0.98]"
                >
                  <Zap size={16} strokeWidth={1.85} />
                  <span>Học thử miễn phí</span>
                </Link>
                <Link
                  to="/goi-hoc"
                  className="h-12 px-5 rounded-xl bg-paper-card hover:bg-paper-raised text-ink text-sm font-semibold inline-flex items-center gap-2 border border-hairline-strong transition-colors"
                >
                  <span>Xem bảng giá &amp; Combo</span>
                </Link>
                <Link
                  to="/kho-de"
                  className="px-2 py-2 text-sm font-medium text-ink-secondary hover:text-accent inline-flex items-center gap-1 transition-colors"
                >
                  <span>Vào kho đề</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            {/* Right 4 Calm Metric Blocks (Kept intact, neutral icons, generous spacing) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {[
                {
                  icon: Layers,
                  num: `${totalQuestions || 640}+`,
                  title: 'Câu hỏi chuẩn 2025',
                  sub: 'Chia đủ 11 kho dạng bài thi vào 10',
                },
                {
                  icon: BookOpen,
                  num: `${vocabDeckCount || 1}+ chủ đề`,
                  title: 'Flashcard phát âm',
                  sub: 'Đọc giọng Anh-Anh, Anh-Mỹ và Quiz',
                },
                {
                  icon: ClipboardCheck,
                  num: `${lessonCount || 2}+ bài`,
                  title: 'Bài học tương tác',
                  sub: 'Ngữ pháp và mẹo đọc hiểu dễ nhớ',
                },
                {
                  icon: Target,
                  num: '100%',
                  title: 'Lưu tiến độ tự động',
                  sub: 'Ghi nhớ từ thuộc, bài học và mốc thời gian',
                },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="p-5 sm:p-6 rounded-2xl bg-paper-card border border-hairline space-y-2.5"
                >
                  <stat.icon size={18} strokeWidth={1.65} className="text-ink-muted" />
                  <div className="font-mono text-2xl font-semibold text-ink tabular-nums">
                    {stat.num}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-ink">{stat.title}</div>
                    <div className="text-xs text-ink-muted leading-relaxed">{stat.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3 Core Highlights (Placed above Package Registration, without Bước 01/02/03) */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: BookOpen,
                title: 'Nắm chắc Từ vựng & Ngữ pháp',
                desc: 'Học từ mới bằng thẻ Flashcard phát âm chuẩn và đọc bài Ngữ pháp tương tác có câu hỏi kiểm tra ngay trong bài.',
              },
              {
                icon: Compass,
                title: 'Chinh phục kỹ năng Đọc hiểu',
                desc: 'Áp dụng chiến thuật scanning, tránh bẫy NOT TRUE và thực hành trực tiếp từng đoạn đọc hiểu, điền cụm từ, biển báo.',
              },
              {
                icon: Award,
                title: 'Thi thử 40 câu & Sửa lỗi sai',
                desc: 'Ghép đề ngẫu nhiên đúng khung 60 phút, tự động gom câu từng làm sai để ôn lại và theo dõi biểu đồ 11 kỹ năng.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-7 rounded-2xl bg-paper-card border border-hairline space-y-3"
              >
                <item.icon size={18} strokeWidth={1.65} className="text-ink-muted" />
                <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Packages Showcase (Spacious, quiet chrome, Combo stands out cleanly) */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pb-20 sm:pb-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-ink-muted">
                Lộ trình học theo gói chuyên biệt
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink tracking-[-0.02em]">
                4 gói học cho mục tiêu đỗ cấp 3 công lập
              </h2>
            </div>
            <p className="text-sm text-ink-secondary max-w-md leading-relaxed">
              Mỗi gói đều có nội dung học thử miễn phí để trải nghiệm trước. Gói Combo mở khóa toàn bộ các đường dẫn học tập.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PACKAGES_CATALOG.map((pkg) => {
              const meta = PACKAGE_META[pkg.code];
              const Icon = meta.icon;
              const price = getPackagePrice(pkg.code, paymentSettings);
              const owned = isOwned(pkg.code);
              const isCombo = pkg.code === 'combo';

              return (
                <div
                  key={pkg.code}
                  className={`rounded-2xl p-7 flex flex-col justify-between border transition-colors ${
                    isCombo
                      ? 'bg-paper-card border-pop/45 shadow-paper'
                      : 'bg-paper-card border-hairline hover:border-hairline-strong'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-ink-muted">
                          <Icon
                            size={15}
                            strokeWidth={1.65}
                            className={isCombo ? 'text-pop' : 'text-ink-muted'}
                          />
                          <span className={isCombo ? 'text-pop font-semibold' : ''}>
                            {meta.tag}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-ink">{pkg.name}</h3>
                      </div>

                      {owned && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-semantic-correct shrink-0">
                          <CheckCircle2 size={14} strokeWidth={1.75} />
                          Đã mở
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-ink-secondary mt-2.5 leading-relaxed">
                      {pkg.tagline}
                    </p>

                    <div className="mt-5 flex items-baseline gap-2.5">
                      <span className="font-mono text-2xl font-bold text-ink tabular-nums">
                        {formatVnd(price)}
                      </span>
                      {pkg.original_price_vnd && pkg.original_price_vnd > price && (
                        <span className="font-mono text-sm text-ink-muted line-through tabular-nums">
                          {formatVnd(pkg.original_price_vnd)}
                        </span>
                      )}
                      <span className="text-xs text-ink-muted">/ trọn năm ôn thi</span>
                    </div>

                    <ul className="mt-5 space-y-2.5">
                      {pkg.highlights.map((h, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm text-ink-secondary leading-relaxed"
                        >
                          <CheckCircle2
                            size={15}
                            strokeWidth={1.65}
                            className="shrink-0 mt-1 text-ink-muted"
                          />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 pt-5 border-t border-hairline flex flex-wrap items-center gap-3">
                    {isCombo ? (
                      <Link
                        to="/goi-hoc"
                        className="flex-1 h-11 px-4 rounded-xl bg-pop hover:opacity-95 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity"
                      >
                        <Crown size={16} strokeWidth={1.75} />
                        <span>{owned ? 'Bạn đã sở hữu Combo' : 'Đăng ký Combo ngay'}</span>
                      </Link>
                    ) : (
                      <>
                        <Link
                          to={meta.urlPath}
                          className="flex-1 h-11 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span>{owned ? 'Vào học ngay' : 'Học thử miễn phí'}</span>
                          <ArrowRight size={15} />
                        </Link>
                        {!owned && (
                          <Link
                            to={`/goi-hoc?pkg=${pkg.code}`}
                            className="h-11 px-4 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-sm font-medium inline-flex items-center justify-center transition-colors"
                          >
                            Mua gói
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <IecFooter />
    </div>
  );
};
