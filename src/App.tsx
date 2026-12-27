import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Shuffle,
  Sun,
  Upload,
  X,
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
      showToast(`Đã chấm xong: ${res.attempt.score_10.toFixed(2)} / 10.00 điểm`);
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
      <div className="min-h-screen flex items-center justify-center bg-paper text-ink-muted text-sm">
        Đang tải kho đề Ôn thi vào 10 Cô Hòa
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
    { key: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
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
      {/* Brand Row — Logo căn giữa */}
      <div className="h-16 px-4 flex items-center justify-center relative border-b border-hairline shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab('dashboard');
            setMobileNavOpen(false);
          }}
          className="hover:opacity-85 transition-opacity duration-150 flex items-center justify-center"
        >
          <BrandLogo />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden absolute right-3 p-1.5 rounded-lg text-ink-muted hover:bg-paper-hover transition-colors duration-150"
          aria-label="Đóng menu"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      {/* Primary Quick Action */}
      <div className="px-4 pt-4">
        <button
          type="button"
          disabled={generating}
          onClick={() => handleStartRandomExam(true)}
          className="w-full h-9 px-3 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium flex items-center justify-center gap-2 shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
        >
          <Shuffle size={16} strokeWidth={1.5} />
          <span>{generating ? 'Đang lắp đề' : 'Đề ngẫu nhiên'}</span>
        </button>
      </div>

      {/* Navigation Group */}
      <div className="px-3 pt-6 flex-1 overflow-y-auto">
        <div className="px-2 pb-2 text-xs text-ink-muted">Không gian học</div>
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
                className={`w-full h-9 px-2.5 rounded-lg text-sm flex items-center justify-between transition-colors duration-150 ${
                  active
                    ? 'bg-paper-card text-ink font-medium border border-hairline shadow-paper'
                    : 'text-ink-secondary hover:bg-paper-hover/70 hover:text-ink border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-4 flex items-center justify-center shrink-0">
                    <item.icon
                      size={16}
                      strokeWidth={1.5}
                      className={active ? 'text-accent' : 'text-ink-muted'}
                    />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count && (
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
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
              className="w-full h-9 px-2.5 rounded-lg text-sm flex items-center justify-between text-ink-secondary hover:bg-paper-hover/70 hover:text-ink border border-transparent transition-colors duration-150"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-4 flex items-center justify-center shrink-0">
                  <RotateCcw size={16} strokeWidth={1.5} className="text-semantic-wrong" />
                </span>
                <span className="truncate">Ôn câu từng sai</span>
              </span>
              <span className="font-mono text-xs text-semantic-wrong tabular-nums">
                {wrongGroupCount}
              </span>
            </button>
          )}

          {latestInProgress && (
            <button
              type="button"
              onClick={() => handleOpenAttempt(latestInProgress.id)}
              className={`w-full h-9 px-2.5 rounded-lg text-sm flex items-center justify-between transition-colors duration-150 ${
                activeTab === 'exam'
                  ? 'bg-paper-card text-ink font-medium border border-hairline shadow-paper'
                  : 'text-ink-secondary hover:bg-paper-hover/70 hover:text-ink border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-4 flex items-center justify-center shrink-0">
                  <FileText
                    size={16}
                    strokeWidth={1.5}
                    className="text-semantic-flag"
                  />
                </span>
                <span className="truncate">Bài đang làm dở</span>
              </span>
              <span className="font-mono text-xs text-semantic-flag tabular-nums shrink-0">
                {Object.keys(latestInProgress.answers || {}).length}/{latestInProgress.total_questions}
              </span>
            </button>
          )}
        </nav>

        {/* Quiet Exam Blueprint Summary */}
        <div className="px-2 pt-6 pb-2 text-xs text-ink-muted">Khung đề 2025</div>
        <div className="px-2.5 py-2.5 rounded-lg bg-paper-raised/60 border border-hairline space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Số câu mỗi đề</span>
            <span className="font-mono text-ink tabular-nums">40 câu</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Thời gian làm bài</span>
            <span className="font-mono text-ink tabular-nums">60 phút</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Đề đã hoàn thành</span>
            <span className="font-mono text-ink tabular-nums">{submittedCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Chuỗi luyện tập</span>
            <span className="font-mono text-accent font-medium tabular-nums">
              {user.current_streak} ngày
            </span>
          </div>
        </div>
      </div>

      {/* User Footer + Theme Toggle */}
      <div className="p-3 border-t border-hairline shrink-0 space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full h-8 px-2.5 rounded-lg text-xs text-ink-secondary hover:text-ink hover:bg-paper-hover/70 flex items-center justify-between transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun size={15} strokeWidth={1.5} className="text-ink-muted" />
            ) : (
              <Moon size={15} strokeWidth={1.5} className="text-ink-muted" />
            )}
            <span>{theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}</span>
          </span>
          <span className="font-mono text-[11px] text-ink-muted">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>

        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink truncate">{user.name}</div>
            <div className="text-xs text-ink-muted">
              {user.role === 'admin' ? 'Giáo viên quản trị' : `Mục tiêu ${user.target_score.toFixed(1)} điểm`}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-semantic-wrong hover:bg-paper-hover transition-colors duration-150 shrink-0"
          >
            <LogOut size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper text-ink flex">
      {/* Desktop Left Sidebar (hidden during Exam Room focus mode) */}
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
            className="flex-1 bg-ink/25"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Đóng nền"
          />
        </div>
      )}

      {/* Main Fluid Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar (only on small screens when not in exam focus) */}
        {!isFocusExam && (
          <header className="lg:hidden h-14 px-4 bg-paper-card border-b border-hairline flex items-center justify-between sticky top-0 z-30">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors duration-150"
              aria-label="Mở menu"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>
            <BrandLogo compact />
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-paper-raised transition-colors duration-150"
            >
              {theme === 'dark' ? (
                <Sun size={16} strokeWidth={1.5} />
              ) : (
                <Moon size={16} strokeWidth={1.5} />
              )}
            </button>
          </header>
        )}

        <main
          className={`flex-1 w-full mx-auto ${
            isFocusExam ? 'max-w-[1360px] px-4 sm:px-6 lg:px-8 py-6' : 'max-w-[1200px] px-4 sm:px-6 lg:px-8 py-8'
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
                showToast('Đã cập nhật kho dạng bài');
              }}
            />
          )}
        </main>
      </div>

      {/* Quiet Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-paper-card px-4 py-2.5 rounded-lg shadow-float text-sm font-medium animate-enter">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
