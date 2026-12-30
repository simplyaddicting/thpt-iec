import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Compass,
  Crown,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Rocket,
  Sparkles,
  Sun,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { EDUCATION_LEVELS } from '../config/blueprint';
import { PACKAGES_CATALOG, formatVnd, getPackagePrice } from '../config/packages';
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

  const animatedQuestions = useCountUp(totalQuestions || 640, 800);
  const animatedPercent = useCountUp(100, 750);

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

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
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
      num: `${animatedQuestions}+`,
      title: 'Câu hỏi chuẩn 2025',
      sub: 'Chia đủ 11 kho dạng bài thi vào 10',
    },
    {
      num: `${vocabDeckCount || 1}+ chủ đề`,
      title: 'Flashcard phát âm',
      sub: 'Giọng Anh-Anh, Anh-Mỹ & Quiz',
    },
    {
      num: `${lessonCount || 2}+ bài`,
      title: 'Bài học tương tác',
      sub: 'Ngữ pháp & mẹo đọc hiểu dễ nhớ',
    },
    {
      num: `${animatedPercent}%`,
      title: 'Lưu tiến độ tự động',
      sub: 'Ghi nhớ từ thuộc, bài học & thời gian',
    },
  ];

  const coreHighlights = [
    {
      eyebrow: 'Từ vựng & Ngữ pháp',
      image: '/images/feature-vocab-grammar.jpg',
      alt: 'Nhân vật IEC lật thẻ Flashcard từ vựng và sổ tay ngữ pháp',
      title: 'Nắm chắc Từ vựng & Ngữ pháp',
      desc: 'Học từ mới bằng thẻ Flashcard phát âm chuẩn Anh-Anh / Anh-Mỹ kết hợp bài Ngữ pháp tương tác có câu hỏi kiểm tra ngay trong bài đọc, giúp học sinh nhớ sâu mà không khô khan.',
      bullets: [
        'Lật thẻ Flashcard thông minh, đánh dấu "Đã thuộc" và tự động lưu tiến độ',
        'Luyện Quiz trắc nghiệm nhanh sau mỗi chủ đề từ vựng trọng tâm',
        'Bài giảng Ngữ pháp trình bày sinh động theo chuyên đề thi vào lớp 10',
      ],
      ctaLabel: 'Trải nghiệm Từ vựng & Ngữ pháp',
      to: '/tu-vung-va-ngu-phap',
    },
    {
      eyebrow: 'Đọc hiểu chuyên sâu',
      image: '/images/feature-reading.jpg',
      alt: 'Nhân vật IEC dùng kính lúp phân tích bài đọc hiểu tiếng Anh',
      title: 'Chinh phục kỹ năng Đọc hiểu',
      desc: 'Trang bị trọn bộ chiến thuật đọc lướt, định vị từ khóa, tránh bẫy NOT TRUE và thực hành trực tiếp ngay trên kho đoạn văn, biển báo, thông báo và điền cụm từ bám sát đề thi thật.',
      bullets: [
        'Hệ thống mẹo làm bài rõ ràng cho từng dạng câu hỏi đọc hiểu dễ mất điểm',
        'Thực hành trực tiếp kho đoạn văn, biển báo và bài đọc chuẩn cấu trúc 2025',
        'Chấm điểm tức thì kèm giải thích chi tiết và ghi nhớ bài đã hoàn thành',
      ],
      ctaLabel: 'Trải nghiệm Đọc hiểu',
      to: '/doc-hieu',
    },
    {
      eyebrow: 'Kho đề tổng hợp',
      image: '/images/feature-mock-exam.jpg',
      alt: 'Nhân vật IEC làm đề thi thử 40 câu có đồng hồ và biểu đồ điểm',
      title: 'Thi thử 40 câu & Sửa lỗi sai',
      desc: 'Ghép đề thi thử ngẫu nhiên đúng khung 40 câu trong 60 phút từ kho 11 dạng bài chuẩn hóa. Hệ thống tự động thống kê điểm mạnh — điểm yếu và gom các câu từng sai để ôn lại hiệu quả.',
      bullets: [
        'Mỗi lần bấm tạo một đề hoàn toàn mới từ ngân hàng 640+ câu hỏi chuẩn',
        'Tự động lưu nháp & giữ nguyên đồng hồ khi cần tạm dừng giữa chừng',
        'Theo dõi biểu đồ 11 kỹ năng và luyện tập riêng từng dạng bài còn yếu',
      ],
      ctaLabel: 'Khám phá Kho đề ngay',
      to: '/kho-de',
    },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Vibrant Curved IEC Top Header Bar (Treebii-inspired pill nav tray) */}
      <header className="sticky top-0 z-40">
        <div className="bg-gradient-to-r from-[#EA7820] via-[#DF6A18] to-[#D15B10] dark:from-[#DA6B17] dark:via-[#CC5E10] dark:to-[#BE520B] dark:border-b dark:border-amber-200/15 text-white rounded-b-[26px] shadow-float">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[78px] sm:h-[84px] flex items-center justify-between gap-3">
            {/* Left: Theme-matched IEC Logo pill (White pill in Light, Deep Midnight Navy pill in Dark) */}
            <Link
              to="/"
              className="inline-flex items-center bg-white/95 hover:bg-white dark:bg-[#0B1328] dark:hover:bg-[#121E3D] dark:ring-1 dark:ring-white/20 px-3.5 py-1.5 rounded-2xl shadow-sm transition-[background-color,transform] duration-200 active:scale-95 shrink-0"
            >
              <img
                src="/logo-iec-light.png"
                alt="Trung tâm Ngoại ngữ IEC"
                className="h-10 sm:h-12 w-auto object-contain block dark:hidden"
              />
              <img
                src="/logo-iec-dark.png"
                alt="Trung tâm Ngoại ngữ IEC"
                className="h-10 sm:h-12 w-auto object-contain hidden dark:block brightness-125 contrast-105"
              />
            </Link>

            {/* Center: Translucent Pill Navigation Bar */}
            <nav className="hidden lg:flex items-center gap-1 px-2 py-1.5 rounded-full bg-black/15 dark:bg-[#0B1328]/35 border border-white/20 dark:border-white/15 backdrop-blur-sm">
              <Link
                to="/tu-vung-va-ngu-phap"
                className="px-4 py-1.5 rounded-full text-sm font-semibold text-white/95 hover:text-white hover:bg-white/15 transition-colors duration-200"
              >
                Từ vựng &amp; Ngữ pháp
              </Link>
              <Link
                to="/doc-hieu"
                className="px-4 py-1.5 rounded-full text-sm font-semibold text-white/95 hover:text-white hover:bg-white/15 transition-colors duration-200"
              >
                Đọc hiểu
              </Link>
              <Link
                to="/kho-de"
                className="px-4 py-1.5 rounded-full text-sm font-semibold text-white/95 hover:text-white hover:bg-white/15 transition-colors duration-200"
              >
                Kho đề
              </Link>
              <Link
                to="/goi-hoc"
                className="px-4 py-1.5 rounded-full text-sm font-semibold text-white/95 hover:text-white hover:bg-white/15 transition-colors duration-200"
              >
                Gói học &amp; Combo
              </Link>
            </nav>

            {/* Right: Theme Toggle + Auth / User Account */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition-[background-color,transform] duration-200 active:scale-95"
              >
                {theme === 'dark' ? (
                  <Sun size={17} strokeWidth={1.85} />
                ) : (
                  <Moon size={17} strokeWidth={1.85} />
                )}
              </button>

              {user ? (
                <div className="flex items-center gap-2">
                  <Link
                    to={primaryLearningRoute}
                    className="hidden sm:inline-flex group h-9 px-4 rounded-xl bg-white hover:bg-white/95 text-[#B94A08] dark:bg-[#0B1328] dark:hover:bg-[#121E3D] dark:text-white dark:ring-1 dark:ring-white/20 text-sm font-bold items-center gap-1.5 shadow-sm transition-[background-color,transform] duration-200 active:scale-[0.97]"
                  >
                    <span>Vào học</span>
                    <ArrowRight
                      size={15}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </Link>

                  <div className="relative" ref={userMenuRef}>
                    <button
                      type="button"
                      onClick={() => setUserMenuOpen((v) => !v)}
                      aria-expanded={userMenuOpen}
                      aria-label="Tài khoản của bạn"
                      className="h-9 pl-1.5 pr-2.5 rounded-xl bg-black/15 hover:bg-black/25 dark:bg-[#0B1328]/45 dark:hover:bg-[#0B1328]/65 border border-white/25 dark:border-white/20 text-white inline-flex items-center gap-2 transition-colors duration-200"
                    >
                      <span className="relative w-6 h-6 rounded-lg bg-white text-[#C95A10] dark:bg-[#18274A] dark:text-amber-300 font-display text-[11px] font-extrabold flex items-center justify-center shrink-0">
                        {userInitials}
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#C95A10] dark:ring-[#0B1328]"
                          title="Đã đăng nhập"
                        />
                      </span>
                      <span className="hidden sm:inline text-xs font-semibold text-white max-w-[115px] truncate">
                        {user.name}
                      </span>
                      <ChevronDown
                        size={14}
                        className={`text-white/80 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''
                          }`}
                      />
                    </button>

                    {userMenuOpen && (
                      <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-paper-card border border-hairline-strong shadow-float p-2 z-50 text-ink animate-enter">
                        <div className="px-3 py-2.5 border-b border-hairline space-y-0.5">
                          <div className="text-sm font-semibold text-ink truncate">{user.name}</div>
                          <div className="text-xs text-ink-muted truncate">{user.email}</div>
                          <div className="pt-1 text-[11px] font-semibold text-pop">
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
                    className="h-9 px-4 rounded-xl bg-white/20 hover:bg-white/30 dark:bg-[#0B1328]/35 dark:hover:bg-[#0B1328]/55 border border-white/25 dark:border-white/20 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-200"
                  >
                    <LogIn size={15} />
                    <span>Đăng nhập</span>
                  </Link>
                  <Link
                    to="/dang-nhap?mode=register"
                    className="hidden sm:inline-flex h-9 px-4 rounded-xl bg-white hover:bg-white/95 text-[#B94A08] dark:bg-[#0B1328] dark:hover:bg-[#121E3D] dark:text-white dark:ring-1 dark:ring-white/20 text-sm font-bold items-center gap-1.5 shadow-sm transition-[background-color,transform] duration-200 active:scale-[0.97]"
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
                className="lg:hidden w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>

          {/* Mobile Slide/Fade Dropdown inside Curved Header */}
          <div className="lg:hidden lp-collapse" data-open={mobileMenuOpen ? 'true' : 'false'}>
            <div className="px-5 pb-5 pt-2 border-t border-white/15 space-y-2">
              {user && (
                <div className="px-3.5 py-2.5 rounded-xl bg-black/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{user.name}</div>
                    <div className="text-[11px] text-white/80">{userRoleLabel}</div>
                  </div>
                  <Link
                    to={primaryLearningRoute}
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-8 px-3 rounded-lg bg-white text-[#B94A08] dark:bg-[#0B1328] dark:text-white dark:ring-1 dark:ring-white/20 text-xs font-bold inline-flex items-center shrink-0"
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
                    className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white/95 hover:bg-white/15 transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              {!user ? (
                <div className="pt-2 border-t border-white/15 grid grid-cols-2 gap-2">
                  <Link
                    to="/dang-nhap"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-10 rounded-xl bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <LogIn size={14} /> Đăng nhập
                  </Link>
                  <Link
                    to="/dang-nhap?mode=register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-10 rounded-xl bg-white text-[#B94A08] dark:bg-[#0B1328] dark:text-white dark:ring-1 dark:ring-white/20 text-xs font-bold flex items-center justify-center gap-1.5"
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
                  className="w-full h-10 rounded-xl bg-black/20 hover:bg-black/30 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <LogOut size={14} /> Đăng xuất
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Subtle Scroll Progress Hairline */}
        <div className="h-[2px] w-full bg-transparent overflow-hidden">
          <div
            className="h-full bg-pop/70 origin-left transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${scrollProgress / 100})` }}
          />
        </div>
      </header>

      <main className="flex-1">
        {/* Treebii-inspired Floating Cutout Mascot & Dashed Orbit Hero */}
        <section className="relative overflow-hidden dark:bg-[radial-gradient(ellipse_75%_65%_at_74%_40%,rgba(59,130,246,0.16),transparent_68%),radial-gradient(ellipse_55%_45%_at_16%_28%,rgba(249,115,22,0.09),transparent_65%)]">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20 space-y-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left: Bold Brand Identity + Uppercase Slogan + 2 Matched CTAs */}
              <div className="lg:col-span-7 space-y-5">
                <div
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-paper-card dark:bg-[#131E38]/95 border border-hairline-strong dark:border-emerald-400/25 text-xs font-semibold text-semantic-correct dark:text-emerald-300 lp-hero-rise"
                  style={{ animationDelay: '0ms' }}
                >
                  <Rocket size={14} strokeWidth={2} />
                  <span>Trung tâm Ngoại ngữ IEC</span>
                </div>

                <div className="space-y-2.5 lp-hero-rise" style={{ animationDelay: '80ms' }}>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.08] text-ink">
                    IEC <span className="text-pop">English</span>
                  </h1>
                  <p className="font-display text-lg sm:text-xl lg:text-[22px] font-extrabold tracking-[0.01em] uppercase text-ink">
                    Học chắc nền tảng, bứt phá Tiếng Anh lớp 10
                  </p>
                </div>

                <p
                  className="text-sm sm:text-base text-ink-secondary leading-[1.75] max-w-xl lp-hero-rise"
                  style={{ animationDelay: '150ms' }}
                >
                  Chinh phục kỳ thi tuyển sinh vào lớp 10 cùng IEC — trải nghiệm Flashcard phát âm,
                  Ngữ pháp tương tác, Đọc hiểu chuyên sâu và Kho đề 40 câu chuẩn 2025.
                </p>

                {/* Primary & Secondary Matched IEC Orange Buttons */}
                <div
                  className="flex flex-wrap items-center gap-3.5 pt-2 lp-hero-rise"
                  style={{ animationDelay: '220ms' }}
                >
                  {user ? (
                    <Link
                      to={primaryLearningRoute}
                      className="group h-12 px-7 rounded-xl bg-[#EA580C] hover:bg-[#DC4E08] dark:bg-[#F57C1F] dark:hover:bg-[#FF8E36] text-white text-sm font-bold inline-flex items-center gap-2 shadow-[0_8px_22px_rgba(234,88,12,0.28)] dark:shadow-[0_8px_24px_rgba(245,124,31,0.34)] transition-[background-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span>Vào góc học tập</span>
                      <ArrowRight
                        size={16}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </Link>
                  ) : (
                    <Link
                      to="/dang-nhap?mode=register"
                      className="h-12 px-7 rounded-xl bg-[#EA580C] hover:bg-[#DC4E08] dark:bg-[#F57C1F] dark:hover:bg-[#FF8E36] text-white text-sm font-bold inline-flex items-center gap-2 shadow-[0_8px_22px_rgba(234,88,12,0.28)] dark:shadow-[0_8px_24px_rgba(245,124,31,0.34)] transition-[background-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span>Đăng ký ngay</span>
                    </Link>
                  )}

                  <Link
                    to="/tu-vung-va-ngu-phap"
                    className="h-12 px-7 rounded-xl bg-transparent hover:bg-pop/10 dark:bg-[#131E38]/80 dark:hover:bg-pop/15 text-pop border-2 border-pop/75 dark:border-pop/85 text-sm font-bold inline-flex items-center gap-2 transition-[background-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    <span>Học thử miễn phí</span>
                  </Link>
                </div>

                {/* Quiet Inline Level Toggle + Smooth Collapse Notice */}
                <div className="pt-2 space-y-2 lp-hero-rise" style={{ animationDelay: '290ms' }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-ink-muted mr-1">Cấp học:</span>
                    {EDUCATION_LEVELS.map((lvl) => {
                      const active = selectedLevel === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setSelectedLevel(lvl.id)}
                          className={`h-7 px-3 rounded-lg text-xs font-medium transition-[background-color,color,border-color] duration-200 border ${active
                            ? 'bg-paper-card text-ink border-hairline-strong font-semibold'
                            : 'bg-transparent text-ink-muted border-hairline hover:text-ink'
                            }`}
                        >
                          {lvl.label}
                          {!lvl.isLive && <span className="ml-1 opacity-65">(Sắp mở)</span>}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="lp-collapse"
                    data-open={selectedLevel === 'thpt' ? 'true' : 'false'}
                  >
                    <div>
                      <p className="mt-1 text-xs text-ink-secondary bg-paper-card border border-hairline rounded-xl px-4 py-2.5 max-w-lg leading-relaxed">
                        Chương trình THPT (Lớp 10–12 &amp; Tốt nghiệp) đang được chuẩn hóa học liệu.
                        Hiện tại chương trình THCS &amp; Vào 10 đã mở đầy đủ các gói học.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Transparent Cutout Mascot Floating inside Dashed Orbit Ring + 3 Icon Satellites */}
              <div className="lg:col-span-5 flex items-center justify-center">
                <div
                  className="relative w-[300px] h-[300px] sm:w-[370px] sm:h-[370px] lg:w-[410px] lg:h-[410px] flex items-center justify-center lp-hero-pop"
                  style={{ animationDelay: '140ms' }}
                >
                  {/* Soft ambient backdrop glow */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-8 rounded-full bg-pop/12 dark:bg-blue-500/20 blur-3xl pointer-events-none"
                  />

                  {/* Slowly rotating dashed circular orbit ring */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-4 rounded-full border-2 border-dashed border-ink/15 dark:border-blue-300/25 lp-orbit-slow pointer-events-none"
                  />

                  {/* Satellite 1: Top */}
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: '0ms' }}
                    className="lp-satellite-float absolute top-0 left-1/2 -translate-x-1/2 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-paper-card dark:bg-[#152345]/95 border border-hairline-strong dark:border-blue-300/25 shadow-paper flex items-center justify-center text-pop z-20"
                  >
                    <Award size={22} strokeWidth={1.75} />
                  </div>

                  {/* Satellite 2: Left-Upper */}
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: '1.1s' }}
                    className="lp-satellite-float absolute left-0 sm:left-1 top-[30%] w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-paper-card dark:bg-[#152345]/95 border border-hairline-strong dark:border-blue-300/25 shadow-paper flex items-center justify-center text-accent z-20"
                  >
                    <Sparkles size={20} strokeWidth={1.75} />
                  </div>

                  {/* Satellite 3: Right-Lower */}
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: '2.2s' }}
                    className="lp-satellite-float absolute right-0 sm:right-1 bottom-[20%] w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-paper-card dark:bg-[#152345]/95 border border-hairline-strong dark:border-blue-300/25 shadow-paper flex items-center justify-center text-semantic-correct z-20"
                  >
                    <BookOpen size={20} strokeWidth={1.75} />
                  </div>

                  {/* Transparent Cutout IEC Mascot */}
                  <img
                    src="/images/hero-mascot-cutout.png"
                    alt="Nhân vật Trung tâm Ngoại ngữ IEC đội mũ tốt nghiệp vẫy tay chào đón học sinh"
                    className="relative z-10 h-[84%] w-auto object-contain select-none lp-mascot-float drop-shadow-[0_18px_28px_rgba(15,23,42,0.22)]"
                    loading="eager"
                  />
                </div>
              </div>
            </div>

            {/* Clean 4-Column Stat Strip */}
            <Reveal variant="fade-up" delayMs={80}>
              <div className="bg-paper-card dark:bg-[#131E38]/95 rounded-2xl border border-hairline dark:border-blue-200/15 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-hairline shadow-paper">
                {heroMetrics.map((stat) => (
                  <div key={stat.title} className="px-6 py-5 space-y-1">
                    <div className="font-mono text-2xl font-semibold text-ink dark:text-white tabular-nums">
                      {stat.num}
                    </div>
                    <div className="text-xs font-semibold text-ink">{stat.title}</div>
                    <div className="text-xs text-ink-muted leading-relaxed">{stat.sub}</div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* 3 Large Alternating Left/Right Feature Sections */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-6 pb-20 sm:pt-10 sm:pb-28">
          <div className="space-y-20 sm:space-y-28">
            {coreHighlights.map((item, idx) => {
              const isReversed = idx % 2 === 1;

              return (
                <div
                  key={item.title}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center"
                >
                  {/* Text Column */}
                  <Reveal
                    variant={isReversed ? 'slide-right' : 'slide-left'}
                    className={`lg:col-span-6 space-y-5 ${isReversed ? 'lg:order-2' : 'lg:order-1'
                      }`}
                  >
                    <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-paper-card dark:bg-[#152345] border border-hairline-strong dark:border-blue-200/20 text-xs font-semibold text-ink-secondary dark:text-blue-200">
                      {item.eyebrow}
                    </div>

                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] leading-[1.16] text-pop">
                      {item.title}
                    </h2>

                    <p className="text-base sm:text-[17px] text-ink-secondary leading-[1.78]">
                      {item.desc}
                    </p>

                    <ul className="space-y-2.5 pt-1">
                      {item.bullets.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 text-sm sm:text-[15px] text-ink leading-relaxed"
                        >
                          <CheckCircle2
                            size={17}
                            strokeWidth={2}
                            className="text-semantic-correct shrink-0 mt-0.5"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2">
                      <Link
                        to={item.to}
                        className="group inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-paper-card dark:bg-[#152345] hover:bg-pop dark:hover:bg-pop text-ink hover:text-white border border-hairline-strong dark:border-blue-200/20 hover:border-pop text-sm font-bold shadow-paper transition-[background-color,color,border-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                      >
                        <span>{item.ctaLabel}</span>
                        <ArrowRight
                          size={16}
                          className="transition-transform duration-200 group-hover:translate-x-1"
                        />
                      </Link>
                    </div>
                  </Reveal>

                  {/* Large Visual Showcase Column */}
                  <Reveal
                    variant={isReversed ? 'slide-left' : 'slide-right'}
                    delayMs={90}
                    className={`lg:col-span-6 ${isReversed ? 'lg:order-1' : 'lg:order-2'
                      }`}
                  >
                    <Link
                      to={item.to}
                      className="group block rounded-[28px] overflow-hidden border border-hairline-strong dark:border-blue-200/20 bg-paper-card shadow-float dark:shadow-[0_20px_50px_rgba(2,6,23,0.6)] transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-pop/50"
                    >
                      <div className="aspect-[3/2] w-full overflow-hidden bg-paper-raised">
                        <img
                          src={item.image}
                          alt={item.alt}
                          loading="lazy"
                          className="w-full h-full object-cover block dark:brightness-[0.94] dark:contrast-[1.03] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      </div>
                    </Link>
                  </Reveal>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4 Packages Showcase */}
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
                    className={`group lp-card h-full rounded-2xl p-7 flex flex-col justify-between border ${isCombo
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
                              className={`transition-transform duration-200 group-hover:scale-110 ${isCombo ? 'text-pop' : 'text-ink-muted group-hover:text-accent'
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
