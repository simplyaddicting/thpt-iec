import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Flame,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { api } from './api/client';
import { useTheme } from './lib/theme';
import { BrandLogo } from './components/BrandLogo';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { ExamRoomView } from './components/ExamRoomView';
import { QuestionBankView } from './components/QuestionBankView';
import { AdminUploadView } from './components/AdminUploadView';
import type {
  ExamAttempt,
  OptionKey,
  PoolSummary,
  SectionType,
  UserProfile,
} from './types/exam';

type TabKey = 'dashboard' | 'exam' | 'bank' | 'upload';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [totalGroups, setTotalGroups] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [sources, setSources] = useState<string[]>([]);

  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [mastery, setMastery] = useState<Record<string, { correct: number; total: number }>>({});
  const [wrongGroupCount, setWrongGroupCount] = useState(0);
  const [activeAttempt, setActiveAttempt] = useState<ExamAttempt | null>(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const refreshPools = useCallback(async () => {
    const res = await api.getPools();
    setPools(res.pools);
    setTotalGroups(res.totalGroups);
    setTotalQuestions(res.totalQuestions);
    setSources(res.sources);
  }, []);

  const refreshUserData = useCallback(async (userId: string) => {
    const res = await api.getAttempts(userId);
    setAttempts(res.attempts);
    setMastery(res.mastery);
    setWrongGroupCount(res.wrongGroupCount || 0);
    if (res.user) setUser(res.user);
  }, []);

  useEffect(() => {
    api
      .restoreSession()
      .then((u) => {
        if (u) setUser(u);
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshPools().catch(console.error);
    refreshUserData(user.id).catch(console.error);
  }, [user?.id, refreshPools, refreshUserData]);

  const handleLoginSuccess = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setActiveAttempt(null);
    setActiveTab('dashboard');
    setMobileNavOpen(false);
  };

  const handleStartRandomExam = async (shuffleOptions: boolean) => {
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateRandomExam(user.id, shuffleOptions);
      setActiveAttempt(res.attempt);
      setActiveTab('exam');
      setMobileNavOpen(false);
      await refreshUserData(user.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể tạo đề ngẫu nhiên');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartSectionPractice = async (sectionType: SectionType) => {
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateSectionPractice(user.id, sectionType);
      setActiveAttempt(res.attempt);
      setActiveTab('exam');
      setMobileNavOpen(false);
      await refreshUserData(user.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      showToast(e.message || 'Không thể tạo bài luyện dạng này');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartWrongReview = async () => {
    if (!user) return;
    setGenerating(true);
    try {
      const res = await api.generateWrongReview(user.id);
      setActiveAttempt(res.attempt);
      setActiveTab('exam');
      setMobileNavOpen(false);
      await refreshUserData(user.id);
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
      refreshUserData(user.id).catch(console.error);
    }
    setActiveTab('dashboard');
  };

  const handleOpenAttempt = async (attemptId: string) => {
    try {
      const res = await api.getAttempt(attemptId);
      setActiveAttempt(res.attempt);
      setActiveTab('exam');
      setMobileNavOpen(false);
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
      await refreshUserData(user.id);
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
      await refreshPools();
      showToast(`Đã xóa nhóm ${groupId}`);
    } catch (e: any) {
      showToast(e.message || 'Xóa nhóm thất bại');
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-ink-secondary text-sm font-medium">
        Đang mở góc ôn thi vào 10 Cô Hòa...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={handleLoginSuccess} theme={theme} onToggleTheme={toggleTheme} />;
  }

  const isAdmin = user.role === 'admin';
  const isFocusExam = activeTab === 'exam' && Boolean(activeAttempt);
  const submittedCount = attempts.filter((a) => a.status === 'submitted').length;
  const latestInProgress = attempts.find((a) => a.status === 'in_progress') || null;

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: typeof LayoutGrid;
    count?: string;
  }> = [
    { key: 'dashboard', label: 'Góc học tập', icon: LayoutGrid },
    {
      key: 'bank',
      label: 'Kho 11 dạng bài',
      icon: Layers,
      count: String(totalQuestions),
    },
    ...(isAdmin ? [{ key: 'upload' as TabKey, label: 'Nhập đề chuẩn hóa', icon: Upload }] : []),
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Row — Centered IEC Logo */}
      <div className="h-[72px] px-4 flex items-center justify-center relative border-b border-hairline shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab('dashboard');
            setMobileNavOpen(false);
          }}
          className="hover:opacity-90 transition-opacity duration-150 flex items-center justify-center"
        >
          <BrandLogo />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden absolute right-3 p-2 rounded-xl text-ink-muted hover:bg-paper-hover transition-colors duration-150"
          aria-label="Đóng menu"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      {/* Primary Quick CTA */}
      <div className="px-4 pt-4">
        <button
          type="button"
          disabled={generating}
          onClick={() => handleStartRandomExam(true)}
          className="w-full h-11 px-4 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold flex items-center justify-center gap-2 shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
        >
          <Zap size={17} strokeWidth={2} />
          <span>{generating ? 'Đang lắp đề...' : 'Làm đề ngẫu nhiên'}</span>
        </button>
      </div>

      {/* Navigation Group */}
      <div className="px-3 pt-5 flex-1 overflow-y-auto">
        <div className="px-2.5 pb-2 text-xs font-semibold text-ink-muted">Danh mục học</div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  setMobileNavOpen(false);
                }}
                className={`w-full h-10 px-3 rounded-xl text-sm flex items-center justify-between transition-colors duration-150 ${
                  active
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-secondary hover:bg-paper-raised hover:text-ink font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <item.icon
                    size={17}
                    strokeWidth={active ? 2 : 1.75}
                    className={active ? 'text-accent shrink-0' : 'text-ink-muted shrink-0'}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count && (
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-accent text-accent-fg font-semibold' : 'bg-paper-raised text-ink-muted'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          {wrongGroupCount > 0 && (
            <button
              type="button"
              disabled={generating}
              onClick={handleStartWrongReview}
              className="w-full h-10 px-3 rounded-xl text-sm font-medium flex items-center justify-between text-ink-secondary hover:bg-semantic-wrong-soft hover:text-semantic-wrong transition-colors duration-150"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <RotateCcw size={17} strokeWidth={1.85} className="text-semantic-wrong shrink-0" />
                <span className="truncate">Sửa câu hay sai</span>
              </span>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-semantic-wrong-soft text-semantic-wrong tabular-nums">
                {wrongGroupCount}
              </span>
            </button>
          )}

          {latestInProgress && (
            <button
              type="button"
              onClick={() => handleOpenAttempt(latestInProgress.id)}
              className={`w-full h-10 px-3 rounded-xl text-sm font-medium flex items-center justify-between transition-colors duration-150 ${
                activeTab === 'exam'
                  ? 'bg-semantic-flag-soft text-semantic-flag font-semibold'
                  : 'text-ink-secondary hover:bg-semantic-flag-soft/70 hover:text-semantic-flag'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Clock size={17} strokeWidth={1.85} className="text-semantic-flag shrink-0" />
                <span className="truncate">Bài đang làm dở</span>
              </span>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-semantic-flag-soft text-semantic-flag tabular-nums shrink-0">
                {Object.keys(latestInProgress.answers || {}).length}/{latestInProgress.total_questions}
              </span>
            </button>
          )}
        </nav>

        {/* Mini Streak & Progress Card inside Sidebar */}
        <div className="mt-6 p-4 rounded-2xl bg-paper-raised/80 border border-hairline space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-pop">
              <Flame size={16} strokeWidth={2} className="fill-pop/20" />
              Chuỗi học tập
            </span>
            <span className="font-mono text-sm font-bold text-pop tabular-nums">
              {user.current_streak} ngày
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-ink-secondary">
              <span>Cấu trúc đề thi</span>
              <span className="font-mono font-semibold text-ink tabular-nums">40 câu · 60p</span>
            </div>
            <div className="flex items-center justify-between text-ink-secondary">
              <span>Đề đã hoàn thành</span>
              <span className="font-mono font-semibold text-ink tabular-nums">{submittedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* User Footer + Theme Toggle */}
      <div className="p-3 border-t border-hairline shrink-0 space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full h-9 px-3 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-raised flex items-center justify-between transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun size={16} strokeWidth={1.75} className="text-pop" />
            ) : (
              <Moon size={16} strokeWidth={1.75} className="text-accent" />
            )}
            <span>{theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}</span>
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-paper-raised text-ink-muted">
            {theme === 'dark' ? 'Tối' : 'Sáng'}
          </span>
        </button>

        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-paper-raised/50">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink truncate">{user.name}</div>
            <div className="text-xs text-ink-muted">
              {user.role === 'admin' ? 'Giáo viên quản trị' : `Mục tiêu ${user.target_score.toFixed(1)} điểm`}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft transition-colors duration-150 shrink-0"
          >
            <LogOut size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper text-ink flex">
      {/* Desktop Left Sidebar */}
      {!isFocusExam && (
        <aside className="hidden lg:block w-64 shrink-0 bg-paper-sidebar border-r border-hairline sticky top-0 h-screen">
          {renderSidebarContent()}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileNavOpen && !isFocusExam && (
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
        {!isFocusExam && (
          <header className="lg:hidden h-16 px-4 bg-paper-card border-b border-hairline flex items-center justify-between sticky top-0 z-30">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors duration-150"
              aria-label="Mở menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <BrandLogo compact />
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
        )}

        <main
          className={`flex-1 w-full mx-auto ${
            isFocusExam
              ? 'max-w-[1360px] px-4 sm:px-6 lg:px-8 py-6'
              : 'max-w-[1220px] px-4 sm:px-6 lg:px-8 py-7'
          }`}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              user={user}
              attempts={attempts}
              mastery={mastery}
              wrongGroupCount={wrongGroupCount}
              totalQuestionsInBank={totalQuestions}
              sourceCount={sources.length}
              generating={generating}
              onStartRandomExam={handleStartRandomExam}
              onStartSectionPractice={handleStartSectionPractice}
              onStartWrongReview={handleStartWrongReview}
              onOpenAttempt={handleOpenAttempt}
              onOpenBank={() => setActiveTab('bank')}
            />
          )}

          {activeTab === 'exam' && activeAttempt && (
            <ExamRoomView
              attempt={activeAttempt}
              submitting={submitting}
              theme={theme}
              onToggleTheme={toggleTheme}
              onAutoSave={(ans, sec) => handleAutoSaveDraft(activeAttempt.id, ans, sec)}
              onSubmit={handleSubmitAttempt}
              onExit={handleExitExam}
            />
          )}

          {activeTab === 'bank' && (
            <QuestionBankView
              pools={pools}
              totalGroups={totalGroups}
              totalQuestions={totalQuestions}
              sources={sources}
              isAdmin={isAdmin}
              onPracticeSection={handleStartSectionPractice}
              onDeleteGroup={handleDeleteGroup}
              onGoUpload={() => setActiveTab('upload')}
            />
          )}

          {activeTab === 'upload' && isAdmin && (
            <AdminUploadView
              onImportSuccess={() => {
                refreshPools().catch(console.error);
                showToast('Đã cập nhật kho dạng bài thành công');
              }}
            />
          )}
        </main>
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
