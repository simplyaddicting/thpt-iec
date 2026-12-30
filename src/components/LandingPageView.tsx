import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Crown,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Sun,
  Target,
  Upload,
  UserPlus,
  Users,
  X,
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
  onLogout: () => Promise<void> | void;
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

type RevealVariant = 'fade-up' | 'slide-left' | 'slide-right' | 'pop';

const Reveal: React.FC<{
  children: React.ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
}> = ({ children, variant = 'fade-up', delayMs = 0, className = '' }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
          } else if (entry.boundingClientRect.top > window.innerHeight * 0.95) {
            // Re-arms cleanly when scrolled back up above the section (smooth fade/slide in & out without jitter)
            setVisible(false);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible ? 'true' : 'false'}
      data-variant={variant}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`lp-reveal ${className}`}
    >
      {children}
    </div>
  );
};

function useCountUp(target: number, durationMs = 750): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const from = Math.max(0, Math.floor(target * 0.35));

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  user,
  entitlements,
  paymentSettings,
  totalQuestions,
  vocabDeckCount,
  lessonCount,
  theme,
  onToggleTheme,
  onLogout,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('thcs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);

  // Close user menu on outside click or Escape
  useEffect(() => {
    if (!userMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [userMenuOpen]);

  const userInitials = user
    ? user.name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(-2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'U'
    : '';

  const userRoleLabel =
    user?.role === 'admin'
      ? 'Quản trị viên IEC'
      : user?.role === 'teacher'
        ? 'Giáo viên IEC'
        : entitlements.has_combo
          ? 'Thành viên Combo'
          : entitlements.unlocked.length > 0
            ? `Đang mở ${entitlements.unlocked.length} gói`
            : 'Tài khoản học thử';

  const animatedQuestions = useCountUp(totalQuestions || 640, 800);
  const animatedPercent = useCountUp(100, 750);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setIsScrolled(y > 12);
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(100, Math.round((y / maxScroll) * 100)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const heroMetrics = [
    {
      icon: Layers,
      num: `${animatedQuestions}+`,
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
      num: `${animatedPercent}%`,
      title: 'Lưu tiến độ tự động',
      sub: 'Ghi nhớ từ thuộc, bài học và mốc thời gian',
    },
  ];

  const coreHighlights = [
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
  ];

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Quiet Sticky Top Bar with Smooth Scroll Shadow + Hairline Progress */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b transition-[background-color,box-shadow,border-color] duration-300 ${
          isScrolled
            ? 'bg-paper-card/95 border-hairline-strong shadow-paper'
            : 'bg-paper/85 border-hairline'
        }`}
      >
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center shrink-0 hover:opacity-90 transition-opacity">
            <BrandLogo compact />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/tu-vung-va-ngu-phap"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors duration-200"
            >
              Từ vựng &amp; Ngữ pháp
            </Link>
            <Link
              to="/doc-hieu"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors duration-200"
            >
              Đọc hiểu
            </Link>
            <Link
              to="/kho-de"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors duration-200"
            >
              Kho đề tổng hợp
            </Link>
            <Link
              to="/goi-hoc"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors duration-200"
            >
              Gói học &amp; Combo
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-[background-color,transform] duration-200 active:scale-95"
            >
              {theme === 'dark' ? (
                <Sun size={17} strokeWidth={1.65} />
              ) : (
                <Moon size={17} strokeWidth={1.65} />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to={primaryLearningRoute}
                  className="hidden sm:inline-flex group h-9 px-3.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold items-center gap-1.5 transition-[background-color,transform] duration-200 active:scale-[0.97]"
                >
                  <span>Góc học tập</span>
                  <ArrowRight
                    size={15}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </Link>

                {/* Logged-in User Avatar & Account Dropdown */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    aria-expanded={userMenuOpen}
                    aria-label="Tài khoản của bạn"
                    className="h-9 pl-1.5 pr-2.5 rounded-xl bg-paper-card hover:bg-paper-raised border border-hairline-strong inline-flex items-center gap-2 transition-colors duration-200"
                  >
                    <span className="relative w-6 h-6 rounded-lg bg-accent-soft text-accent font-display text-[11px] font-bold flex items-center justify-center shrink-0">
                      {userInitials}
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-semantic-correct ring-2 ring-paper-card"
                        title="Đã đăng nhập"
                      />
                    </span>
                    <span className="hidden sm:inline text-xs font-semibold text-ink max-w-[120px] truncate">
                      {user.name}
                    </span>
                    <ChevronDown
                      size={14}
                      className={`text-ink-muted transition-transform duration-200 ${
                        userMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-paper-card border border-hairline-strong shadow-float p-2 z-50 animate-enter">
                      <div className="px-3 py-2.5 border-b border-hairline space-y-0.5">
                        <div className="text-sm font-semibold text-ink truncate">{user.name}</div>
                        <div className="text-xs text-ink-muted truncate">{user.email}</div>
                        <div className="pt-1 text-[11px] font-semibold text-accent">
                          {userRoleLabel}
                        </div>
                      </div>

                      <div className="py-1 space-y-0.5">
                        <Link
                          to={primaryLearningRoute}
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center gap-2.5 transition-colors"
                        >
                          <LayoutGrid size={15} className="text-ink-muted" />
                          <span>Vào góc học tập</span>
                        </Link>
                        <Link
                          to="/goi-hoc"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center gap-2.5 transition-colors"
                        >
                          <Crown size={15} className="text-ink-muted" />
                          <span>Gói học &amp; kích hoạt</span>
                        </Link>
                        {(user.role === 'admin' || user.role === 'teacher') && (
                          <Link
                            to="/lop-hoc"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center gap-2.5 transition-colors"
                          >
                            <Users size={15} className="text-ink-muted" />
                            <span>Quản lý lớp học</span>
                          </Link>
                        )}
                        {user.role === 'admin' && (
                          <Link
                            to="/quan-tri"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center gap-2.5 transition-colors"
                          >
                            <Upload size={15} className="text-ink-muted" />
                            <span>Quản trị &amp; Bulk Upload</span>
                          </Link>
                        )}
                      </div>

                      <div className="pt-1 border-t border-hairline">
                        <button
                          type="button"
                          onClick={async () => {
                            setUserMenuOpen(false);
                            await onLogout();
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-semantic-wrong hover:bg-semantic-wrong-soft flex items-center gap-2.5 transition-colors"
                        >
                          <LogOut size={15} />
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/dang-nhap"
                  className="h-9 px-3.5 rounded-xl bg-paper-card hover:bg-paper-raised border border-hairline-strong text-ink text-sm font-medium inline-flex items-center gap-1.5 transition-colors duration-200"
                >
                  <LogIn size={15} className="text-ink-muted" />
                  <span>Đăng nhập</span>
                </Link>
                <Link
                  to="/dang-nhap?mode=register"
                  className="hidden sm:inline-flex h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold items-center gap-1.5 transition-[background-color,transform] duration-200 active:scale-[0.97]"
                >
                  <UserPlus size={15} />
                  <span>Đăng ký</span>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Smooth Slide/Fade Mobile Nav Dropdown */}
        <div className="md:hidden lp-collapse" data-open={mobileMenuOpen ? 'true' : 'false'}>
          <div className="px-5 pb-4 pt-2 border-t border-hairline bg-paper-card/95 space-y-2">
            {user && (
              <div className="px-3.5 py-2.5 rounded-xl bg-paper-raised flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-ink truncate">{user.name}</div>
                  <div className="text-[11px] text-ink-muted">{userRoleLabel}</div>
                </div>
                <Link
                  to={primaryLearningRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-8 px-3 rounded-lg bg-accent text-accent-fg text-xs font-semibold inline-flex items-center shrink-0"
                >
                  Vào học
                </Link>
              </div>
            )}

            <div className="space-y-1">
              {[
                { to: '/tu-vung-va-ngu-phap', label: 'Từ vựng & Ngữ pháp' },
                { to: '/doc-hieu', label: 'Đọc hiểu' },
                { to: '/kho-de', label: 'Kho đề tổng hợp' },
                { to: '/goi-hoc', label: 'Gói học & Combo' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            {!user ? (
              <div className="pt-2 border-t border-hairline grid grid-cols-2 gap-2">
                <Link
                  to="/dang-nhap"
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-10 rounded-xl bg-paper-raised text-ink text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <LogIn size={14} /> Đăng nhập
                </Link>
                <Link
                  to="/dang-nhap?mode=register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-10 rounded-xl bg-accent text-accent-fg text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <UserPlus size={14} /> Đăng ký
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setMobileMenuOpen(false);
                  await onLogout();
                }}
                className="w-full h-10 rounded-xl bg-semantic-wrong-soft text-semantic-wrong text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <LogOut size={14} /> Đăng xuất
              </button>
            )}
          </div>
        </div>

        {/* Subtle Scroll Progress Hairline */}
        <div className="h-[2px] w-full bg-transparent overflow-hidden">
          <div
            className="h-full bg-accent/70 origin-left transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${scrollProgress / 100})` }}
          />
        </div>
      </header>

      <main className="flex-1">
        {/* Open, Airy Hero with Staggered Slide-Up & Metric Pop-In */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-14 pb-20 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div
                className="text-sm font-medium text-ink-secondary lp-hero-rise"
                style={{ animationDelay: '0ms' }}
              >
                Trung tâm Ngoại ngữ IEC · Ôn thi vào 10 Cô Hòa
              </div>

              <h1
                className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold text-ink leading-[1.18] tracking-[-0.025em] lp-hero-rise"
                style={{ animationDelay: '80ms' }}
              >
                Học chắc nền tảng, luyện đề trúng cấu trúc{' '}
                <span className="text-accent">thi vào lớp 10 Tiếng Anh</span>
              </h1>

              <p
                className="text-base text-ink-secondary leading-[1.75] max-w-xl lp-hero-rise"
                style={{ animationDelay: '150ms' }}
              >
                Kết hợp Flashcard Từ vựng, Ngữ pháp tương tác, chiến thuật Đọc hiểu và kho đề ghép
                ngẫu nhiên 40 câu trong 60 phút — theo dõi tiến độ học mỗi ngày cho học sinh và giáo
                viên.
              </p>

              {/* Quiet Education Level Selector + Smooth Slide/Fade In-Out THPT Notice */}
              <div className="space-y-2.5 lp-hero-rise" style={{ animationDelay: '210ms' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-ink-muted mr-1">Cấp học:</span>
                  {EDUCATION_LEVELS.map((lvl) => {
                    const active = selectedLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setSelectedLevel(lvl.id)}
                        className={`h-8 px-3.5 rounded-xl text-xs font-medium transition-[background-color,color,border-color,transform] duration-200 active:scale-95 border ${
                          active
                            ? 'bg-paper-card text-ink border-hairline-strong font-semibold shadow-paper'
                            : 'bg-transparent text-ink-muted border-hairline hover:text-ink'
                        }`}
                      >
                        {lvl.label}
                        {!lvl.isLive && <span className="ml-1 opacity-65">(Sắp ra mắt)</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Smooth Bidirectional Collapse/Fade Notice */}
                <div className="lp-collapse" data-open={selectedLevel === 'thpt' ? 'true' : 'false'}>
                  <div>
                    <p className="mt-1 text-xs text-ink-secondary bg-paper-card border border-hairline rounded-xl px-4 py-3 max-w-lg leading-relaxed">
                      Chương trình THPT (Lớp 10–12 &amp; Tốt nghiệp) đang được chuẩn hóa học liệu.
                      Hiện tại chương trình THCS &amp; Vào 10 đã mở đầy đủ các gói học.
                    </p>
                  </div>
                </div>
              </div>

              {/* Primary + Secondary Action + Quiet Link */}
              <div
                className="flex flex-wrap items-center gap-3 pt-1 lp-hero-rise"
                style={{ animationDelay: '280ms' }}
              >
                <Link
                  to="/tu-vung-va-ngu-phap"
                  className="group h-12 px-6 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2 shadow-paper transition-[background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <Zap
                    size={16}
                    strokeWidth={1.85}
                    className="transition-transform duration-200 group-hover:scale-110"
                  />
                  <span>Học thử miễn phí</span>
                </Link>
                <Link
                  to="/goi-hoc"
                  className="h-12 px-5 rounded-xl bg-paper-card hover:bg-paper-raised text-ink text-sm font-semibold inline-flex items-center gap-2 border border-hairline-strong transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <span>Xem bảng giá &amp; Combo</span>
                </Link>
                <Link
                  to="/kho-de"
                  className="group px-2 py-2 text-sm font-medium text-ink-secondary hover:text-accent inline-flex items-center gap-1 transition-colors duration-200"
                >
                  <span>Vào kho đề</span>
                  <ArrowRight
                    size={15}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
              </div>
            </div>

            {/* Right 4 Calm Metric Blocks with Diagonal Pop-In */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {heroMetrics.map((stat, idx) => (
                <div
                  key={stat.title}
                  style={{ animationDelay: `${140 + idx * 75}ms` }}
                  className="group lp-hero-pop lp-card p-5 sm:p-6 rounded-2xl bg-paper-card border border-hairline hover:border-hairline-strong space-y-2.5"
                >
                  <stat.icon
                    size={18}
                    strokeWidth={1.65}
                    className="text-ink-muted group-hover:text-accent transition-[color,transform] duration-200 group-hover:scale-110"
                  />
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

        {/* 3 Core Highlights (Scroll Pop-In with Stagger) */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {coreHighlights.map((item, idx) => (
              <Reveal key={item.title} variant="pop" delayMs={idx * 90}>
                <div className="group lp-card h-full p-7 rounded-2xl bg-paper-card border border-hairline hover:border-hairline-strong space-y-3">
                  <item.icon
                    size={18}
                    strokeWidth={1.65}
                    className="text-ink-muted group-hover:text-accent transition-[color,transform] duration-200 group-hover:scale-110"
                  />
                  <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 4 Packages Showcase (Scroll Slide-Up Header + Alternating Smooth Reveal Cards) */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pb-20 sm:pb-24">
          <Reveal variant="fade-up" className="mb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-ink-muted">
                  Lộ trình học theo gói chuyên biệt
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink tracking-[-0.02em]">
                  4 gói học cho mục tiêu đỗ cấp 3 công lập
                </h2>
              </div>
              <p className="text-sm text-ink-secondary max-w-md leading-relaxed">
                Mỗi gói đều có nội dung học thử miễn phí để trải nghiệm trước. Gói Combo mở khóa
                toàn bộ các đường dẫn học tập.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PACKAGES_CATALOG.map((pkg, idx) => {
              const meta = PACKAGE_META[pkg.code];
              const Icon = meta.icon;
              const price = getPackagePrice(pkg.code, paymentSettings);
              const owned = isOwned(pkg.code);
              const isCombo = pkg.code === 'combo';

              return (
                <Reveal
                  key={pkg.code}
                  variant={isCombo ? 'pop' : 'fade-up'}
                  delayMs={(idx % 2) * 100}
                >
                  <div
                    className={`group lp-card h-full rounded-2xl p-7 flex flex-col justify-between border ${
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
                              className={`transition-transform duration-200 group-hover:scale-110 ${
                                isCombo ? 'text-pop' : 'text-ink-muted group-hover:text-accent'
                              }`}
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
                          className="group/btn flex-1 h-11 px-4 rounded-xl bg-pop hover:opacity-95 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-[opacity,transform] duration-200 active:scale-[0.98]"
                        >
                          <Crown
                            size={16}
                            strokeWidth={1.75}
                            className="transition-transform duration-200 group-hover/btn:scale-110"
                          />
                          <span>{owned ? 'Bạn đã sở hữu Combo' : 'Đăng ký Combo ngay'}</span>
                        </Link>
                      ) : (
                        <>
                          <Link
                            to={meta.urlPath}
                            className="group/btn flex-1 h-11 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-200 active:scale-[0.98]"
                          >
                            <span>{owned ? 'Vào học ngay' : 'Học thử miễn phí'}</span>
                            <ArrowRight
                              size={15}
                              className="transition-transform duration-200 group-hover/btn:translate-x-1"
                            />
                          </Link>
                          {!owned && (
                            <Link
                              to={`/goi-hoc?pkg=${pkg.code}`}
                              className="h-11 px-4 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-sm font-medium inline-flex items-center justify-center transition-[background-color,transform] duration-200 active:scale-[0.98]"
                            >
                              Mua gói
                            </Link>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>
      </main>

      <IecFooter />
    </div>
  );
};
