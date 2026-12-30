import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Compass,
  Crown,
  Flame,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api, emptyEntitlements } from './api/client';
import { DEFAULT_PAYMENT_SETTINGS } from './config/packages';
import { useTheme } from './lib/theme';
import { BrandLogo } from './components/BrandLogo';
import { IecFooter } from './components/IecFooter';
import { LandingPageView } from './components/LandingPageView';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { ExamRoomView } from './components/ExamRoomView';
import { QuestionBankView } from './components/QuestionBankView';
import { AdminUploadView } from './components/AdminUploadView';
import { TeacherClassesView } from './components/TeacherClassesView';
import { VocabGrammarView } from './components/VocabGrammarView';
import { ReadingHubView } from './components/ReadingHubView';
import { PackagesStoreView } from './components/PackagesStoreView';
import type {
  BankPaymentSettings,
  Classroom,
  ExamAttempt,
  OptionKey,
  PoolSummary,
  SectionType,
  StudyTrackId,
  UserEntitlements,
  UserProfile,
} from './types/exam';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [totalGroups, setTotalGroups] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [sources, setSources] = useState<string[]>([]);
  const [vocabDeckCount, setVocabDeckCount] = useState(0);
  const [lessonCount, setLessonCount] = useState(0);

  const [entitlements, setEntitlements] = useState<UserEntitlements>(emptyEntitlements());
  const [paymentSettings, setPaymentSettings] =
    useState<BankPaymentSettings>(DEFAULT_PAYMENT_SETTINGS);

  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [mastery, setMastery] = useState<Record<string, { correct: number; total: number }>>({});
  const [myClasses, setMyClasses] = useState<Classroom[]>([]);
  const [wrongGroupCount, setWrongGroupCount] = useState(0);
  const [activeAttempt, setActiveAttempt] = useState<ExamAttempt | null>(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    const [poolRes, setRes, vocabRes, lessonRes] = await Promise.all([
      api.getPools().catch(() => ({ pools: [], totalGroups: 0, totalQuestions: 0, sources: [] })),
      api.getPaymentSettings().catch(() => ({ settings: DEFAULT_PAYMENT_SETTINGS })),
      api.getVocabDecks().catch(() => ({ decks: [], progress: {} })),
      api.getInteractiveLessons().catch(() => ({ lessons: [], progress: {} })),
    ]);
    setPools(poolRes.pools);
    setTotalGroups(poolRes.totalGroups);
    setTotalQuestions(poolRes.totalQuestions);
    setSources(poolRes.sources);
    setPaymentSettings(setRes.settings);
    setVocabDeckCount(vocabRes.decks.length);
    setLessonCount(lessonRes.lessons.length);
  }, []);

  const refreshEntitlements = useCallback(async (targetUser: UserProfile | null) => {
    const res = await api.getUserEntitlements(targetUser).catch(() => ({
      entitlements: emptyEntitlements(),
    }));
    setEntitlements(res.entitlements);
  }, []);

  const refreshUserData = useCallback(
    async (targetUser: UserProfile) => {
      const [attRes, clsRes] = await Promise.all([
        api.getAttempts(targetUser.id),
        api.getMyClasses(targetUser.id).catch(() => ({ classes: [] as Classroom[] })),
      ]);
      setAttempts(attRes.attempts);
      setMastery(attRes.mastery);
      setWrongGroupCount(attRes.wrongGroupCount || 0);
      setMyClasses(clsRes.classes || []);
      if (attRes.user) setUser(attRes.user);
      await refreshEntitlements(attRes.user || targetUser);
    },
    [refreshEntitlements]
  );

  useEffect(() => {
    refreshPublicCatalog().catch(console.error);
    api
      .restoreSession()
      .then((u) => {
        if (u) setUser(u);
      })
      .finally(() => setBooting(false));
  }, [refreshPublicCatalog]);

  useEffect(() => {
    if (!user) {
      setEntitlements(emptyEntitlements());
      setAttempts([]);
      setMyClasses([]);
      setWrongGroupCount(0);
      return;
    }
    refreshUserData(user).catch(console.error);
  }, [user?.id, refreshUserData]);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  const requireLoginOrPrompt = (actionLabel: string): boolean => {
    if (user) return true;
    showToast(`Hãy đăng nhập để ${actionLabel} và lưu tiến độ nhé!`);
    navigate('/dang-nhap', { state: { from: location.pathname } });
    return false;
  };

  const getDefaultRoute = (ent: UserEntitlements): string => {
    if (ent.has_exam_bank) return '/kho-de';
    if (ent.has_vocab_grammar) return '/tu-vung-va-ngu-phap';
    if (ent.has_reading) return '/doc-hieu';
    return '/goi-hoc';
  };

  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    const { entitlements: ent } = await api
      .getUserEntitlements(loggedInUser)
      .catch(() => ({ entitlements: emptyEntitlements() }));
    setEntitlements(ent);
    const from = (location.state as any)?.from;
    navigate(from && from !== '/dang-nhap' ? from : getDefaultRoute(ent), { replace: true });
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setActiveAttempt(null);
    setEntitlements(emptyEntitlements());
    setMobileNavOpen(false);
    navigate('/');
  };

  const handleStartRandomExam = async (shuffleOptions: boolean) => {
    if (!requireLoginOrPrompt('bắt đầu làm đề thi thử')) return;
    if (!user) return;
    const fullCount = attempts.filter((a) => a.mode === 'random_full').length;
    if (!entitlements.has_exam_bank && fullCount >= 1) {
      showToast('Bạn đã dùng hết 1 đề thi thử miễn phí — Mở gói Kho đề hoặc Combo để làm không giới hạn!');
      navigate('/goi-hoc?pkg=exam_bank');
      return;
    }
    setGenerating(true);
    try {
      const res = await api.generateRandomExam(user.id, shuffleOptions);
      setActiveAttempt(res.attempt);
      await refreshUserData(user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể tạo đề ngẫu nhiên');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartSectionPractice = async (sectionType: SectionType) => {
    if (!requireLoginOrPrompt('luyện tập dạng bài')) return;
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateSectionPractice(user.id, sectionType);
      setActiveAttempt(res.attempt);
      await refreshUserData(user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể tạo bài luyện dạng này');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartGroupPractice = async (groupId: string) => {
    if (!requireLoginOrPrompt('làm bài đọc hiểu')) return;
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateSingleGroupPractice(user.id, groupId);
      setActiveAttempt(res.attempt);
      await refreshUserData(user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể mở bài đọc này');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartTrackPractice = async (trackId: StudyTrackId) => {
    if (!requireLoginOrPrompt('luyện tập chuyên đề')) return;
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateTrackPractice(user.id, trackId);
      setActiveAttempt(res.attempt);
      await refreshUserData(user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể tạo bài luyện phân khu này');
    } finally {
      setGenerating(false);
    }
  };

  const handleJoinClass = async (code: string) => {
    if (!user) return;
    try {
      const res = await api.joinClassByCode(user.id, code);
      await refreshUserData(user);
      const granted = res.classroom.granted_packages || [];
      showToast(
        granted.length > 0
          ? `Đã vào lớp "${res.classroom.name}" & tự động mở gói học theo lớp!`
          : `Đã tham gia lớp "${res.classroom.name}"`
      );
    } catch (e: any) {
      showToast(e.message || 'Không tìm thấy mã lớp này');
    }
  };

  const handleLeaveClass = async (classId: string) => {
    if (!user) return;
    if (!window.confirm('Bạn muốn rời khỏi lớp học này?')) return;
    try {
      await api.leaveClass(user.id, classId);
      await refreshUserData(user);
      showToast('Đã rời lớp học');
    } catch (e: any) {
      showToast(e.message || 'Không thể rời lớp');
    }
  };

  const handleStartWrongReview = async () => {
    if (!requireLoginOrPrompt('ôn câu từng sai')) return;
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateWrongReview(user.id);
      setActiveAttempt(res.attempt);
      await refreshUserData(user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Hiện chưa có câu làm sai cần ôn lại');
    } finally {
      setGenerating(false);
    }
  };

  const handleAutoSaveDraft = useCallback(
    async (attemptId: string, answers: Record<string, OptionKey>, timeSpentSeconds: number) => {
      await api.saveAttemptDraft(attemptId, answers, timeSpentSeconds);
      setActiveAttempt((prev) =>
        prev && prev.id === attemptId && prev.status === 'in_progress'
          ? { ...prev, answers, time_spent_seconds: timeSpentSeconds }
          : prev
      );
      setAttempts((prev) =>
        prev.map((a) =>
          a.id === attemptId && a.status === 'in_progress'
            ? { ...a, answers, time_spent_seconds: timeSpentSeconds }
            : a
        )
      );
    },
    []
  );

  const handleExitExam = async (
    answers: Record<string, OptionKey>,
    timeSpentSeconds: number
  ) => {
    if (activeAttempt && activeAttempt.status === 'in_progress') {
      try {
        await handleAutoSaveDraft(activeAttempt.id, answers, timeSpentSeconds);
        showToast('Đã lưu tiến độ và mốc thời gian bài làm dở');
      } catch (e: any) {
        showToast(e.message || 'Không thể lưu nháp trước khi thoát');
      }
    }
    if (user) {
      refreshUserData(user).catch(console.error);
    }
    setActiveAttempt(null);
  };

  const handleOpenAttempt = async (attemptId: string) => {
    try {
      const res = await api.getAttempt(attemptId);
      setActiveAttempt(res.attempt);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể mở bài làm');
    }
  };

  const handleSubmitAttempt = async (
    answers: Record<string, OptionKey>,
    timeSpentSeconds: number
  ) => {
    if (!activeAttempt || !user) return;
    setSubmitting(true);
    try {
      const res = await api.submitAttempt(activeAttempt.id, answers, timeSpentSeconds);
      setActiveAttempt(res.attempt);
      if (res.user) setUser(res.user);
      await refreshUserData(res.user || user);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`Tuyệt vời! Bạn đạt ${res.attempt.score_10.toFixed(2)} / 10.00 điểm`);
    } catch (e: any) {
      showToast(e.message || 'Nộp bài thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!window.confirm(`Xóa nhóm "${groupId}" khỏi kho dạng bài?`)) return;
    try {
      await api.deleteGroup(groupId);
      await refreshPublicCatalog();
      showToast(`Đã xóa nhóm ${groupId}`);
    } catch (e: any) {
      showToast(e.message || 'Xóa nhóm thất bại');
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-ink-secondary text-sm font-medium">
        Đang mở nền tảng Ôn thi vào 10 Cô Hòa...
      </div>
    );
  }

  // Focus Mode: Active Exam Room takes full workspace regardless of current route
  if (activeAttempt) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <main className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <ExamRoomView
            attempt={activeAttempt}
            submitting={submitting}
            theme={theme}
            onToggleTheme={toggleTheme}
            onAutoSave={(ans, sec) => handleAutoSaveDraft(activeAttempt.id, ans, sec)}
            onSubmit={handleSubmitAttempt}
            onExit={handleExitExam}
          />
        </main>
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 bg-ink text-paper-card px-5 py-3 rounded-2xl shadow-float text-sm font-semibold animate-enter">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // Standalone Public Routes (No App Sidebar): / and /dang-nhap
  if (location.pathname === '/') {
    return (
      <>
        <LandingPageView
          user={user}
          entitlements={entitlements}
          paymentSettings={paymentSettings}
          totalQuestions={totalQuestions}
          vocabDeckCount={vocabDeckCount}
          lessonCount={lessonCount}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
        />
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 bg-ink text-paper-card px-5 py-3 rounded-2xl shadow-float text-sm font-semibold animate-enter">
            {toast}
          </div>
        )}
      </>
    );
  }

  const defaultWorkspaceRoute = getDefaultRoute(entitlements);

  if (location.pathname === '/dang-nhap') {
    if (user) return <Navigate to={defaultWorkspaceRoute} replace />;
    return <LoginView onSuccess={handleLoginSuccess} theme={theme} onToggleTheme={toggleTheme} />;
  }

  // Multi-Route Learning App Shell (Sidebar + Routes)
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';
  const submittedCount = attempts.filter((a) => a.status === 'submitted').length;
  const latestInProgress = attempts.find((a) => a.status === 'in_progress') || null;

  // Chỉ hiện chức năng thuộc các gói người dùng đã mua (hoặc mục đang học thử hiện tại), giấu nút Trang chủ
  const showVocabGrammar =
    entitlements.has_vocab_grammar || location.pathname === '/tu-vung-va-ngu-phap';
  const showReading = entitlements.has_reading || location.pathname === '/doc-hieu';
  const showExamBank =
    entitlements.has_exam_bank ||
    location.pathname === '/kho-de' ||
    location.pathname === '/kho-de/ngan-hang';

  const primaryNav: Array<{
    to: string;
    label: string;
    icon: typeof LayoutGrid;
    count?: string;
  }> = [
    ...(showVocabGrammar
      ? [
          {
            to: '/tu-vung-va-ngu-phap',
            label: 'Từ vựng & Ngữ pháp',
            icon: BookOpen,
            count: !entitlements.has_vocab_grammar ? 'Học thử' : undefined,
          },
        ]
      : []),
    ...(showReading
      ? [
          {
            to: '/doc-hieu',
            label: 'Đọc hiểu',
            icon: Compass,
            count: !entitlements.has_reading ? 'Học thử' : undefined,
          },
        ]
      : []),
    ...(showExamBank
      ? [
          {
            to: '/kho-de',
            label: 'Kho đề tổng hợp',
            icon: LayoutGrid,
            count: !entitlements.has_exam_bank ? 'Học thử' : undefined,
          },
          ...(entitlements.has_exam_bank || location.pathname === '/kho-de/ngan-hang'
            ? [
                {
                  to: '/kho-de/ngan-hang',
                  label: 'Kho 11 dạng bài',
                  icon: Layers,
                  count: totalQuestions ? String(totalQuestions) : undefined,
                },
              ]
            : []),
        ]
      : []),
    {
      to: '/goi-hoc',
      label: entitlements.has_combo ? 'Gói học của bạn' : 'Gói học & Combo',
      icon: Crown,
    },
  ];

  const adminNav: Array<{ to: string; label: string; icon: typeof Users }> = [
    ...(isStaff ? [{ to: '/lop-hoc', label: 'Quản lý lớp học', icon: Users }] : []),
    ...(isAdmin ? [{ to: '/quan-tri', label: 'Quản trị & Bulk Upload', icon: Upload }] : []),
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Row — Centered IEC Logo */}
      <div className="h-[72px] px-4 flex items-center justify-center relative border-b border-hairline shrink-0">
        <Link
          to="/"
          onClick={() => setMobileNavOpen(false)}
          className="hover:opacity-90 transition-opacity duration-150 flex items-center justify-center"
        >
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden absolute right-3 p-2 rounded-xl text-ink-muted hover:bg-paper-hover transition-colors duration-150"
          aria-label="Đóng menu"
        >
          <X size={18} strokeWidth={1.65} />
        </button>
      </div>

      {/* Navigation Groups (Calm, spacious, uniform 16px icons) */}
      <div className="px-3 pt-5 pb-4 flex-1 overflow-y-auto space-y-6">
        <div>
          <div className="px-3 pb-2 text-xs font-medium text-ink-muted">Học tập</div>
          <nav className="space-y-1">
            {primaryNav.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname === item.to ||
                    (item.to === '/goi-hoc' && location.pathname === '/combo');
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`w-full h-9 px-3 rounded-xl text-[13.5px] flex items-center justify-between transition-colors duration-150 ${
                    active
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-secondary hover:bg-paper-raised hover:text-ink font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <item.icon
                      size={16}
                      strokeWidth={active ? 1.9 : 1.65}
                      className={active ? 'text-accent shrink-0' : 'text-ink-muted shrink-0'}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {item.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Contextual Quick Resume / Wrong Review (only shown when relevant) */}
        {user && (latestInProgress || wrongGroupCount > 0) && (
          <div>
            <div className="px-3 pb-2 text-xs font-medium text-ink-muted">Đang làm &amp; ôn lỗi</div>
            <div className="space-y-1">
              {latestInProgress && (
                <button
                  type="button"
                  onClick={() => handleOpenAttempt(latestInProgress.id)}
                  className="w-full h-9 px-3 rounded-xl text-[13.5px] font-medium flex items-center justify-between text-ink-secondary hover:bg-paper-raised hover:text-ink transition-colors duration-150"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Clock size={16} strokeWidth={1.65} className="text-ink-muted shrink-0" />
                    <span className="truncate">Làm tiếp bài dở</span>
                  </span>
                  <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                    {Object.keys(latestInProgress.answers || {}).length}/
                    {latestInProgress.total_questions}
                  </span>
                </button>
              )}

              {wrongGroupCount > 0 && (
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleStartWrongReview}
                  className="w-full h-9 px-3 rounded-xl text-[13.5px] font-medium flex items-center justify-between text-ink-secondary hover:bg-paper-raised hover:text-ink transition-colors duration-150"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <RotateCcw size={16} strokeWidth={1.65} className="text-ink-muted shrink-0" />
                    <span className="truncate">Ôn câu hay sai</span>
                  </span>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {wrongGroupCount}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Staff / Admin Section */}
        {adminNav.length > 0 && (
          <div>
            <div className="px-3 pb-2 text-xs font-medium text-ink-muted">Quản trị</div>
            <nav className="space-y-1">
              {adminNav.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`w-full h-9 px-3 rounded-xl text-[13.5px] flex items-center gap-2.5 transition-colors duration-150 ${
                      active
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink-secondary hover:bg-paper-raised hover:text-ink font-medium'
                    }`}
                  >
                    <item.icon
                      size={16}
                      strokeWidth={active ? 1.9 : 1.65}
                      className={active ? 'text-accent shrink-0' : 'text-ink-muted shrink-0'}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Quiet User Footer + Theme Toggle */}
      <div className="p-3 border-t border-hairline shrink-0 space-y-2">
        {user && (
          <div className="px-3 py-1.5 flex items-center justify-between text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Flame size={14} strokeWidth={1.75} className="text-pop" />
              <span className="font-mono tabular-nums">{user.current_streak} ngày</span>
              <span>·</span>
              <span className="font-mono tabular-nums">{submittedCount} đề</span>
            </span>
            <span className="font-medium text-ink-secondary">
              {entitlements.has_combo
                ? 'Combo'
                : entitlements.unlocked.length > 0
                  ? `${entitlements.unlocked.length} gói`
                  : 'Học thử'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="w-full h-9 px-3 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center justify-between transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun size={15} strokeWidth={1.65} className="text-ink-muted" />
            ) : (
              <Moon size={15} strokeWidth={1.65} className="text-ink-muted" />
            )}
            <span>{theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}</span>
          </span>
        </button>

        {user ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-paper-raised/60 transition-colors">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink truncate">{user.name}</div>
              <div className="text-xs text-ink-muted">
                {user.role === 'admin'
                  ? 'Quản trị viên'
                  : user.role === 'teacher'
                    ? 'Giáo viên'
                    : `Mục tiêu ${user.target_score.toFixed(1)} điểm`}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft transition-colors duration-150 shrink-0"
            >
              <LogOut size={15} strokeWidth={1.65} />
            </button>
          </div>
        ) : (
          <Link
            to="/dang-nhap"
            state={{ from: location.pathname }}
            className="w-full h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn size={15} />
            <span>Đăng nhập / Đăng ký</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper text-ink flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-paper-sidebar border-r border-hairline sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-paper-sidebar border-r border-hairline h-full shadow-float">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            className="flex-1 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Đóng nền"
          />
        </div>
      )}

      {/* Main Fluid Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden h-16 px-4 bg-paper-card border-b border-hairline flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors duration-150"
            aria-label="Mở menu"
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>
          <Link to="/">
            <BrandLogo compact />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <Sun size={17} strokeWidth={1.75} className="text-pop" />
            ) : (
              <Moon size={17} strokeWidth={1.75} className="text-accent" />
            )}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <Routes>
            <Route
              path="/tu-vung-va-ngu-phap"
              element={
                <VocabGrammarView
                  user={user}
                  entitlements={entitlements}
                  pools={pools}
                  generating={generating}
                  onStartTrackPractice={handleStartTrackPractice}
                  onStartSectionPractice={handleStartSectionPractice}
                  onNotify={showToast}
                />
              }
            />

            <Route
              path="/doc-hieu"
              element={
                <ReadingHubView
                  user={user}
                  entitlements={entitlements}
                  pools={pools}
                  generating={generating}
                  onStartGroupPractice={handleStartGroupPractice}
                  onNotify={showToast}
                />
              }
            />

            <Route
              path="/kho-de"
              element={
                user ? (
                  <DashboardView
                    user={user}
                    entitlements={entitlements}
                    pools={pools}
                    attempts={attempts}
                    mastery={mastery}
                    myClasses={myClasses}
                    wrongGroupCount={wrongGroupCount}
                    totalQuestionsInBank={totalQuestions}
                    sourceCount={sources.length}
                    generating={generating}
                    onStartRandomExam={handleStartRandomExam}
                    onStartTrackPractice={handleStartTrackPractice}
                    onStartSectionPractice={handleStartSectionPractice}
                    onStartWrongReview={handleStartWrongReview}
                    onJoinClass={handleJoinClass}
                    onLeaveClass={handleLeaveClass}
                    onOpenAttempt={handleOpenAttempt}
                    onOpenBank={() => navigate('/kho-de/ngan-hang')}
                  />
                ) : (
                  <div className="max-w-xl mx-auto my-8 rounded-3xl bg-paper-card border border-hairline p-8 text-center shadow-paper space-y-4 animate-enter">
                    <div className="w-14 h-14 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mx-auto">
                      <Zap size={26} />
                    </div>
                    <h1 className="font-display text-2xl font-extrabold text-ink">
                      Gói Kho đề tổng hợp thi vào 10
                    </h1>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      Đăng nhập tài khoản để ghép ngẫu nhiên đề 40 câu / 60 phút từ kho{' '}
                      <strong className="text-ink">{totalQuestions || 640} câu chuẩn 2025</strong>,
                      lưu kết quả chấm điểm tự động và theo dõi biểu đồ 11 dạng bài!
                    </p>
                    <div className="flex flex-wrap justify-center gap-3 pt-2">
                      <Link
                        to="/dang-nhap"
                        state={{ from: '/kho-de' }}
                        className="h-11 px-6 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center gap-2"
                      >
                        <LogIn size={16} />
                        <span>Đăng nhập &amp; Thi thử miễn phí</span>
                      </Link>
                      <Link
                        to="/goi-hoc?pkg=exam_bank"
                        className="h-11 px-5 rounded-2xl bg-paper-raised text-ink text-sm font-semibold inline-flex items-center"
                      >
                        Xem bảng giá gói
                      </Link>
                    </div>
                  </div>
                )
              }
            />

            <Route
              path="/kho-de/ngan-hang"
              element={
                entitlements.has_exam_bank ? (
                  <QuestionBankView
                    pools={pools}
                    totalGroups={totalGroups}
                    totalQuestions={totalQuestions}
                    sources={sources}
                    isAdmin={Boolean(isAdmin)}
                    onPracticeSection={handleStartSectionPractice}
                    onDeleteGroup={handleDeleteGroup}
                    onGoUpload={() => navigate('/quan-tri')}
                  />
                ) : (
                  <div className="max-w-xl mx-auto my-8 rounded-2xl bg-paper-card border border-hairline p-8 text-center space-y-4 animate-enter">
                    <div className="w-12 h-12 rounded-xl bg-accent-soft text-accent flex items-center justify-center mx-auto">
                      <Crown size={22} />
                    </div>
                    <h1 className="font-display text-xl font-bold text-ink">
                      Kho 11 dạng bài &amp; lời giải chi tiết
                    </h1>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      Chức năng tra cứu toàn bộ {totalQuestions || 640} câu hỏi, đáp án và giải thích theo 11 dạng thuộc{' '}
                      <strong className="text-ink">Gói Kho đề tổng hợp</strong> hoặc{' '}
                      <strong className="text-ink">Combo</strong>.
                    </p>
                    <div className="flex flex-wrap justify-center gap-3 pt-1">
                      <Link
                        to="/goi-hoc?pkg=exam_bank"
                        className="h-10 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2"
                      >
                        <Crown size={15} />
                        <span>Mở khóa gói Kho đề</span>
                      </Link>
                      <Link
                        to="/kho-de"
                        className="h-10 px-4 rounded-xl bg-paper-raised text-ink text-sm font-medium inline-flex items-center"
                      >
                        Về góc luyện đề
                      </Link>
                    </div>
                  </div>
                )
              }
            />

            <Route
              path="/goi-hoc"
              element={
                <PackagesStoreView
                  user={user}
                  entitlements={entitlements}
                  paymentSettings={paymentSettings}
                  onRefreshEntitlements={() => refreshEntitlements(user)}
                  onNotify={showToast}
                />
              }
            />
            <Route
              path="/combo"
              element={
                <PackagesStoreView
                  user={user}
                  entitlements={entitlements}
                  paymentSettings={paymentSettings}
                  onRefreshEntitlements={() => refreshEntitlements(user)}
                  onNotify={showToast}
                />
              }
            />

            <Route
              path="/lop-hoc"
              element={
                user && isStaff ? (
                  <TeacherClassesView
                    user={user}
                    onInspectAttempt={handleOpenAttempt}
                    onNotify={showToast}
                  />
                ) : (
                  <Navigate to={defaultWorkspaceRoute} replace />
                )
              }
            />

            <Route
              path="/quan-tri"
              element={
                user && isAdmin ? (
                  <AdminUploadView
                    onImportSuccess={() => {
                      refreshPublicCatalog().catch(console.error);
                      showToast('Đã cập nhật kho học liệu thành công');
                    }}
                    onSettingsUpdated={(next) => setPaymentSettings(next)}
                    onNotify={showToast}
                  />
                ) : (
                  <Navigate to={defaultWorkspaceRoute} replace />
                )
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <IecFooter />
      </div>

      {/* Friendly Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-paper-card px-5 py-3 rounded-2xl shadow-float text-sm font-semibold animate-enter">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
