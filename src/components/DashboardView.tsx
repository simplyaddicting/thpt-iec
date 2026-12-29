import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  FileCheck2,
  Flame,
  GraduationCap,
  Headphones,
  Lock,
  PenTool,
  Play,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  EXAM_BLUEPRINT_2025,
  STUDY_TRACKS_IEC,
} from '../config/blueprint';
import type {
  Classroom,
  EducationLevel,
  ExamAttempt,
  PoolSummary,
  SectionType,
  StudyTrackId,
  UserEntitlements,
  UserProfile,
} from '../types/exam';

interface DashboardViewProps {
  user: UserProfile;
  entitlements?: UserEntitlements;
  pools: PoolSummary[];
  attempts: ExamAttempt[];
  mastery: Record<string, { correct: number; total: number }>;
  myClasses: Classroom[];
  wrongGroupCount: number;
  totalQuestionsInBank: number;
  sourceCount: number;
  generating: boolean;
  onStartRandomExam: (shuffleOptions: boolean) => void;
  onStartTrackPractice: (trackId: StudyTrackId) => void;
  onStartSectionPractice: (sectionType: SectionType) => void;
  onStartWrongReview: () => void;
  onJoinClass: (code: string) => Promise<void>;
  onLeaveClass: (classId: string) => Promise<void>;
  onOpenAttempt: (attemptId: string) => void;
  onOpenBank: () => void;
}

type WorkspaceTab = 'practice' | 'history' | 'profile';

function formatDuration(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}p ${String(rem).padStart(2, '0')}s`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getLast14Days(): Array<{ iso: string; dayNum: string; isToday: boolean }> {
  const result = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    result.push({
      iso,
      dayNum: String(d.getDate()).padStart(2, '0'),
      isToday: i === 0,
    });
  }
  return result;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  entitlements,
  pools,
  attempts,
  mastery,
  myClasses,
  wrongGroupCount,
  totalQuestionsInBank,
  sourceCount,
  generating,
  onStartRandomExam,
  onStartTrackPractice,
  onStartSectionPractice,
  onStartWrongReview,
  onJoinClass,
  onLeaveClass,
  onOpenAttempt,
  onOpenBank,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('practice');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('thcs');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningClass, setJoiningClass] = useState(false);

  const hasExamBank = entitlements ? entitlements.has_exam_bank : true;
  const fullAttemptCount = attempts.filter((a) => a.mode === 'random_full').length;
  const examFreeLimitReached = !hasExamBank && fullAttemptCount >= 1;

  const activeLevelMeta =
    EDUCATION_LEVELS.find((l) => l.id === selectedLevel) || EDUCATION_LEVELS[0];

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setJoiningClass(true);
    try {
      await onJoinClass(joinCodeInput.trim());
      setJoinCodeInput('');
    } finally {
      setJoiningClass(false);
    }
  };

  const TRACK_ICONS: Record<StudyTrackId, typeof BookOpen> = {
    vocab_grammar: BookOpen,
    phonetics_reading: Headphones,
    writing_focus: PenTool,
    mock_exam: FileCheck2,
  };

  const submitted = attempts.filter((a) => a.status === 'submitted');
  const latestInProgress = attempts.find((a) => a.status === 'in_progress') || null;
  const fullSubmitted = submitted.filter((a) => a.mode === 'random_full');

  const avgNum =
    submitted.length > 0
      ? submitted.reduce((s, a) => s + a.score_10, 0) / submitted.length
      : 0;
  const avgScore = submitted.length > 0 ? avgNum.toFixed(2) : '—';
  const bestNum = submitted.length > 0 ? Math.max(...submitted.map((a) => a.score_10)) : 0;
  const bestScore = submitted.length > 0 ? bestNum.toFixed(2) : null;

  const goalPct =
    submitted.length > 0 && user.target_score > 0
      ? Math.min(100, Math.round((avgNum / user.target_score) * 100))
      : 0;

  const last14 = getLast14Days();
  const practicedSet = new Set(user.practice_dates || []);
  const activeDaysLast14 = last14.filter((d) => practicedSet.has(d.iso)).length;

  const sectionData = EXAM_BLUEPRINT_2025.map((slot) => {
    const m = mastery[slot.section_type] || { correct: 0, total: 0 };
    const pct = m.total > 0 ? Math.round((m.correct / m.total) * 100) : null;
    return { slot, ...m, pct };
  });

  const hasMasteryData = sectionData.some((s) => s.pct !== null);
  const focusSection = hasMasteryData
    ? [...sectionData]
        .filter((s) => s.pct !== null)
        .sort((a, b) => (a.pct ?? 100) - (b.pct ?? 100))[0]
    : sectionData[2];

  const badges = [
    {
      id: 'first-exam',
      label: 'Khởi hành',
      desc: 'Nộp bài luyện đầu tiên',
      unlocked: submitted.length >= 1,
      icon: Play,
    },
    {
      id: 'full-40',
      label: 'Chinh phục 40 câu',
      desc: 'Hoàn thành 1 đề đủ 40 câu',
      unlocked: fullSubmitted.length >= 1,
      icon: CheckCircle2,
    },
    {
      id: 'streak-3',
      label: 'Chăm chỉ 3 ngày',
      desc: 'Đạt chuỗi từ 3 ngày liên tiếp',
      unlocked: user.longest_streak >= 3,
      icon: Flame,
    },
    {
      id: 'score-8',
      label: 'Bứt phá 8+',
      desc: 'Đạt từ 8.0 điểm trở lên',
      unlocked: bestNum >= 8.0,
      icon: Trophy,
    },
    {
      id: 'zero-wrong',
      label: 'Sạch câu sai',
      desc: 'Không còn câu sai tồn đọng',
      unlocked: submitted.length >= 1 && wrongGroupCount === 0,
      icon: ShieldCheck,
    },
  ];
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const inProgressAnswered = latestInProgress
    ? Object.keys(latestInProgress.answers || {}).length
    : 0;
  const inProgressPct = latestInProgress
    ? Math.round((inProgressAnswered / Math.max(1, latestInProgress.total_questions)) * 100)
    : 0;

  return (
    <div className="space-y-8 animate-enter">
      {/* Level Switcher (Quiet inline tabs) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-paper-card border border-hairline">
          {EDUCATION_LEVELS.map((lv) => {
            const active = selectedLevel === lv.id;
            return (
              <button
                key={lv.id}
                type="button"
                onClick={() => setSelectedLevel(lv.id)}
                className={`h-8 px-3.5 rounded-lg text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {lv.label}
                {!lv.isLive && <span className="ml-1 opacity-60">(Sắp mở)</span>}
              </button>
            );
          })}
        </div>

        {hasExamBank && (
          <button
            type="button"
            onClick={onOpenBank}
            className="text-xs font-medium text-ink-secondary hover:text-accent inline-flex items-center gap-1 transition-colors"
          >
            <span>Xem toàn bộ {totalQuestionsInBank} câu trong 11 kho</span>
            <ArrowRight size={14} strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Coming Soon Preview if THPT level is selected */}
      {!activeLevelMeta.isLive ? (
        <section className="bg-paper-card rounded-2xl border border-hairline p-10 text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-xl bg-paper-raised text-ink-secondary flex items-center justify-center mx-auto">
            <GraduationCap size={24} strokeWidth={1.65} />
          </div>
          <h2 className="font-display text-xl font-bold text-ink">
            Chương trình Tiếng Anh {activeLevelMeta.label} đang chuẩn hóa
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            {activeLevelMeta.shortDesc}. {activeLevelMeta.curriculumNote}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSelectedLevel('thcs')}
              className="h-10 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Quay lại THCS &amp; Vào 10</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Clean, Open Header (No heavy card wrapper) */}
          <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pt-1">
            <div className="space-y-2 max-w-xl">
              <div className="text-xs font-medium text-ink-muted">
                Kho đề luyện thi vào 10 · {sourceCount} đề chuẩn cấu trúc 2025
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
                Góc luyện đề của {user.name}
              </h1>
              <div className="pt-1 max-w-sm space-y-1.5">
                <div className="flex items-center justify-between text-xs text-ink-secondary">
                  <span>Mục tiêu {user.target_score.toFixed(1)} điểm</span>
                  <span className="font-mono tabular-nums text-ink font-medium">
                    {submitted.length > 0 ? `${avgScore} / ${user.target_score.toFixed(1)}` : 'Chưa có điểm'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-paper-raised overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${Math.max(goalPct, submitted.length > 0 ? 6 : 0)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              {examFreeLimitReached ? (
                <Link
                  to="/goi-hoc?pkg=exam_bank"
                  className="h-11 px-5 rounded-xl bg-pop hover:opacity-95 text-white text-sm font-semibold inline-flex items-center gap-2 transition-opacity"
                >
                  <Crown size={16} strokeWidth={1.75} />
                  <span>Mở khóa Kho đề không giới hạn</span>
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => onStartRandomExam(shuffleOptions)}
                  className="h-11 px-6 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2 shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
                >
                  <Zap size={16} strokeWidth={1.85} />
                  <span>
                    {generating
                      ? 'Đang lắp đề...'
                      : !hasExamBank
                        ? 'Thi thử 1 đề miễn phí'
                        : 'Bắt đầu làm đề mới'}
                  </span>
                </button>
              )}

              {examFreeLimitReached ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                  <Lock size={13} strokeWidth={1.75} />
                  <span>Đã hết 1 đề thi thử miễn phí — nâng cấp hoặc nhập mã lớp IEC</span>
                </span>
              ) : (
                <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="rounded border-hairline-strong accent-accent"
                  />
                  <span>Xáo trộn đáp án A–D</span>
                </label>
              )}
            </div>
          </header>

          {/* Calm Single-Strip Key Numbers (Replaces 4 noisy rainbow KPI cards) */}
          <section className="bg-paper-card rounded-2xl border border-hairline grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-hairline">
            {[
              {
                label: 'Điểm trung bình',
                value: avgScore,
                meta: bestScore ? `Cao nhất ${bestScore}` : `Mục tiêu ${user.target_score.toFixed(1)}`,
              },
              {
                label: 'Chuỗi ngày học',
                value: `${user.current_streak} ngày`,
                meta: `Kỷ lục ${user.longest_streak} ngày`,
              },
              {
                label: 'Đề đã nộp',
                value: String(submitted.length),
                meta: `${fullSubmitted.length} đề chuẩn 40 câu`,
              },
              {
                label: 'Câu hỏi sẵn sàng',
                value: String(totalQuestionsInBank),
                meta: `Từ ${sourceCount} bộ đề chuẩn`,
              },
            ].map((stat) => (
              <div key={stat.label} className="px-6 py-5 space-y-1">
                <div className="text-xs text-ink-muted">{stat.label}</div>
                <div className="font-mono text-2xl font-semibold text-ink tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs text-ink-secondary">{stat.meta}</div>
              </div>
            ))}
          </section>

          {/* Resume In-Progress Exam Strip (Only when active) */}
          {latestInProgress && (
            <section className="bg-paper-card rounded-2xl border border-hairline-strong px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-pop">
                    <Clock size={14} strokeWidth={1.75} />
                    Đang làm dở · Còn{' '}
                    {formatClock(
                      latestInProgress.duration_minutes * 60 -
                        (latestInProgress.time_spent_seconds || 0)
                    )}
                  </span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {inProgressAnswered}/{latestInProgress.total_questions} câu ({inProgressPct}%)
                  </span>
                </div>
                <div className="text-sm font-semibold text-ink truncate">
                  {latestInProgress.title}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenAttempt(latestInProgress.id)}
                className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                <span>Làm tiếp</span>
                <ArrowRight size={14} />
              </button>
            </section>
          )}

          {/* Focused 3-Tab Switcher (Eliminates vertical wall of 30+ widgets) */}
          <div className="border-b border-hairline flex items-center gap-6 overflow-x-auto">
            {(
              [
                { key: 'practice' as WorkspaceTab, label: 'Luyện đề & Kỹ năng' },
                {
                  key: 'history' as WorkspaceTab,
                  label: 'Lịch sử & Ôn câu sai',
                  count: wrongGroupCount > 0 ? `${wrongGroupCount} câu sai` : attempts.length > 0 ? String(attempts.length) : undefined,
                },
                {
                  key: 'profile' as WorkspaceTab,
                  label: 'Thành tích & Lớp học',
                  count: `${unlockedCount}/${badges.length}`,
                },
              ]
            ).map((tab) => {
              const active = workspaceTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.key)}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                    active
                      ? 'border-accent text-ink font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ================================================================== */}
          {/* TAB 1: PRACTICE & 11-PART SKILL MAP                                */}
          {/* ================================================================== */}
          {workspaceTab === 'practice' && (
            <div className="space-y-8">
              {/* 4 Quiet Study Tracks */}
              <section className="space-y-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Chọn phân khu luyện nhanh
                  </h2>
                  <span className="text-xs text-ink-muted">
                    Luyện tập trung theo nhóm kỹ năng hoặc thi thử đủ 40 câu
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {STUDY_TRACKS_IEC.map((track) => {
                    const Icon = TRACK_ICONS[track.id];
                    const qCount =
                      track.id === 'mock_exam'
                        ? totalQuestionsInBank
                        : pools
                            .filter((p) => track.sections.includes(p.section_type))
                            .reduce((s, p) => s + p.question_count, 0);

                    let trackCorrect = 0;
                    let trackTotal = 0;
                    for (const sec of track.sections) {
                      const m = mastery[sec];
                      if (m) {
                        trackCorrect += m.correct;
                        trackTotal += m.total;
                      }
                    }
                    const trackPct =
                      trackTotal > 0 ? Math.round((trackCorrect / trackTotal) * 100) : null;

                    return (
                      <div
                        key={track.id}
                        className="bg-paper-card rounded-2xl border border-hairline hover:border-hairline-strong p-5 flex flex-col justify-between gap-5 transition-colors duration-150"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-ink-muted">
                            <Icon size={18} strokeWidth={1.65} />
                            <span className="font-mono text-xs tabular-nums">{qCount} câu</span>
                          </div>
                          <div>
                            <h3 className="font-display text-base font-semibold text-ink">
                              {track.title}
                            </h3>
                            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                              {track.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-ink-muted">
                              <span>Độ vững</span>
                              <span className="font-mono tabular-nums text-ink-secondary">
                                {trackPct !== null ? `${trackPct}%` : 'Chưa luyện'}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-paper-raised overflow-hidden">
                              <div
                                className="h-full rounded-full bg-accent"
                                style={{ width: `${trackPct ?? 0}%` }}
                              />
                            </div>
                          </div>

                          {examFreeLimitReached ? (
                            <Link
                              to="/goi-hoc?pkg=exam_bank"
                              className="w-full h-9 px-3 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink-secondary text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Lock size={13} strokeWidth={1.75} />
                              <span>Mở gói Kho đề</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              disabled={generating}
                              onClick={() =>
                                track.id === 'mock_exam'
                                  ? onStartRandomExam(shuffleOptions)
                                  : onStartTrackPractice(track.id)
                              }
                              className="w-full h-9 px-3 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 disabled:opacity-60"
                            >
                              <span>{track.cta}</span>
                              <ArrowRight size={14} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Hero Visual Moment: 11-Section Skill Chart + Clean Breakdown */}
              <section className="bg-paper-card rounded-2xl border border-hairline p-6 sm:p-7 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-ink">
                      {hasMasteryData
                        ? 'Bản đồ kỹ năng 11 dạng bài'
                        : 'Cấu trúc 40 câu theo 11 dạng bài'}
                    </h2>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {hasMasteryData
                        ? `Nên ưu tiên ôn: ${focusSection.slot.title_vi} (${focusSection.pct}%)`
                        : 'Hoàn thành đề đầu tiên để xem tỷ lệ làm đúng từng dạng bài'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => onStartSectionPractice(focusSection.slot.section_type)}
                    className="h-9 px-4 rounded-xl bg-accent-soft hover:bg-accent hover:text-accent-fg text-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto"
                  >
                    <span>Luyện {focusSection.slot.short_label}</span>
                    <ArrowRight size={14} strokeWidth={1.75} />
                  </button>
                </div>

                {/* Single-Accent Calm Column Chart */}
                <div className="relative pt-4 pb-2">
                  <div className="absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between pointer-events-none">
                    {[100, 50, 0].map((tick) => (
                      <div key={tick} className="flex items-center gap-3">
                        <span className="w-8 font-mono text-[11px] text-ink-muted text-right tabular-nums">
                          {hasMasteryData ? `${tick}%` : tick === 100 ? '8c' : tick === 50 ? '4c' : '0'}
                        </span>
                        <div className="flex-1 border-t border-dashed border-hairline" />
                      </div>
                    ))}
                  </div>

                  <div className="pl-11 grid grid-cols-11 gap-2.5 items-end h-44 relative z-10">
                    {sectionData.map(({ slot, pct }) => {
                      const isFocus = slot.section_type === focusSection.slot.section_type;
                      const heightPct = hasMasteryData
                        ? pct !== null
                          ? Math.max(pct, 8)
                          : 5
                        : Math.round((slot.blueprint_questions / 8) * 100);

                      const barColor = isFocus
                        ? 'bg-pop'
                        : hasMasteryData && pct === null
                          ? 'bg-paper-raised border border-hairline'
                          : 'bg-accent/75 group-hover:bg-accent';

                      return (
                        <button
                          key={slot.section_type}
                          type="button"
                          onClick={() => onStartSectionPractice(slot.section_type)}
                          title={`${slot.title_vi} — ${
                            pct !== null ? `${pct}% chính xác` : `${slot.blueprint_questions} câu / đề`
                          }`}
                          className="group h-full flex flex-col items-center justify-end gap-2 focus:outline-none"
                        >
                          <span className="font-mono text-[11px] text-ink-muted group-hover:text-ink tabular-nums">
                            {hasMasteryData
                              ? pct !== null
                                ? `${pct}`
                                : '·'
                              : slot.blueprint_questions}
                          </span>
                          <div className="w-full max-w-[28px] flex-1 flex items-end">
                            <div
                              className={`w-full rounded-t-lg transition-colors duration-150 ${barColor}`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              isFocus ? 'text-pop font-semibold' : 'text-ink-muted'
                            }`}
                          >
                            P{slot.part_number}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Clean 11-Row Section Table */}
                <div className="border-t border-hairline pt-3 divide-y divide-hairline">
                  {sectionData.map(({ slot, correct, total, pct }) => (
                    <div
                      key={slot.section_type}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-6 font-mono text-xs text-ink-muted tabular-nums shrink-0">
                          {String(slot.part_number).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-medium text-ink truncate">
                          {slot.title_vi}
                        </span>
                        <span className="font-mono text-xs text-ink-muted shrink-0 hidden md:inline">
                          {slot.question_range_label}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <span className="font-mono text-xs text-ink-secondary tabular-nums w-24 sm:text-right">
                          {pct === null ? 'Chưa luyện' : `${pct}% (${correct}/${total})`}
                        </span>
                        {examFreeLimitReached ? (
                          <Link
                            to="/goi-hoc?pkg=exam_bank"
                            className="text-xs font-medium text-ink-muted hover:text-accent inline-flex items-center gap-1"
                          >
                            <Lock size={12} /> Mở gói
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={generating}
                            onClick={() => onStartSectionPractice(slot.section_type)}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            Luyện lẻ
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ================================================================== */}
          {/* TAB 2: HISTORY, WRONG QUESTIONS & 14-DAY STREAK                    */}
          {/* ================================================================== */}
          {workspaceTab === 'history' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 cols: Attempts History */}
              <section className="lg:col-span-7 bg-paper-card rounded-2xl border border-hairline p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-hairline">
                  <h2 className="font-display text-base font-semibold text-ink">Lịch sử làm đề</h2>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {attempts.length} lượt
                  </span>
                </div>

                {attempts.length === 0 ? (
                  <div className="py-12 text-center space-y-1">
                    <p className="text-sm font-medium text-ink-secondary">Chưa có bài làm nào</p>
                    <p className="text-xs text-ink-muted">
                      Bắt đầu đề đầu tiên để theo dõi điểm số và xem lại đáp án chi tiết.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-hairline">
                    {attempts.map((att) => {
                      const isDone = att.status === 'submitted';
                      const dateStr = new Date(att.started_at).toLocaleDateString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                      });
                      return (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => onOpenAttempt(att.id)}
                          className="w-full py-3.5 px-2 hover:bg-paper-raised/60 rounded-xl flex items-center justify-between gap-3 text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-ink truncate">{att.title}</div>
                            <div className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
                              {dateStr} ·{' '}
                              {isDone
                                ? `${att.correct_count}/${att.total_questions} câu đúng · ${formatDuration(
                                    att.time_spent_seconds
                                  )}`
                                : `Đang làm dở (${Object.keys(att.answers || {}).length}/${
                                    att.total_questions
                                  } câu)`}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                              isDone
                                ? att.score_10 >= 8
                                  ? 'text-semantic-correct'
                                  : 'text-ink'
                                : 'text-pop'
                            }`}
                          >
                            {isDone ? att.score_10.toFixed(2) : 'Tiếp tục →'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right 5 cols: Wrong Questions + 14-day Streak */}
              <div className="lg:col-span-5 space-y-6">
                <section className="bg-paper-card rounded-2xl border border-hairline p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-ink">
                      Kho câu hay sai
                    </h2>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {wrongGroupCount} nhóm
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {wrongGroupCount > 0
                      ? 'Gom các câu bạn từng làm sai thành một bài luyện ngắn để xử lý dứt điểm lỗi cũ.'
                      : 'Hiện chưa có câu sai nào tồn đọng.'}
                  </p>
                  <button
                    type="button"
                    disabled={generating || wrongGroupCount === 0}
                    onClick={onStartWrongReview}
                    className="w-full h-10 px-4 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45"
                  >
                    <RotateCcw size={15} strokeWidth={1.75} />
                    <span>Ôn lại các câu hay sai</span>
                  </button>
                </section>

                <section className="bg-paper-card rounded-2xl border border-hairline p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-ink">
                      Chuỗi 14 ngày gần nhất
                    </h2>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {activeDaysLast14}/14 ngày
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {last14.map((d) => {
                      const done = practicedSet.has(d.iso);
                      return (
                        <div
                          key={d.iso}
                          title={`${d.iso}${done ? ' — Đã luyện tập' : ''}`}
                          className={`h-9 rounded-lg font-mono text-xs font-medium flex items-center justify-center tabular-nums border ${
                            done
                              ? 'bg-accent text-accent-fg border-accent'
                              : d.isToday
                                ? 'bg-accent-soft border-accent/40 text-accent'
                                : 'bg-paper border-hairline text-ink-muted'
                          }`}
                        >
                          {d.dayNum}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ================================================================== */}
          {/* TAB 3: ACHIEVEMENTS & CLASSROOMS                                   */}
          {/* ================================================================== */}
          {workspaceTab === 'profile' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 cols: Badges */}
              <section className="lg:col-span-7 bg-paper-card rounded-2xl border border-hairline p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award size={18} strokeWidth={1.65} className="text-ink-muted" />
                    <h2 className="font-display text-base font-semibold text-ink">
                      Huy hiệu thành tích
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    Đã mở {unlockedCount}/{badges.length}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {badges.map((b) => (
                    <div
                      key={b.id}
                      className={`p-4 rounded-xl border flex items-start gap-3 ${
                        b.unlocked
                          ? 'bg-accent-soft/45 border-accent/25'
                          : 'bg-paper border-hairline opacity-60'
                      }`}
                    >
                      <b.icon
                        size={18}
                        strokeWidth={1.65}
                        className={b.unlocked ? 'text-accent shrink-0 mt-0.5' : 'text-ink-muted shrink-0 mt-0.5'}
                      />
                      <div>
                        <div className="text-sm font-semibold text-ink">{b.label}</div>
                        <div className="text-xs text-ink-secondary mt-0.5">{b.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right 5 cols: Join IEC Classroom */}
              <section className="lg:col-span-5 bg-paper-card rounded-2xl border border-hairline p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users size={18} strokeWidth={1.65} className="text-ink-muted" />
                    <h2 className="font-display text-base font-semibold text-ink">
                      Lớp học IEC của bạn
                    </h2>
                  </div>
                  {myClasses.length > 0 && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {myClasses.length} lớp
                    </span>
                  )}
                </div>

                <p className="text-xs text-ink-secondary leading-relaxed">
                  Nhập mã lớp do giáo viên Trung tâm IEC cung cấp để đồng bộ kết quả và tự động mở gói học theo lớp.
                </p>

                {myClasses.length > 0 && (
                  <div className="space-y-2">
                    {myClasses.map((cls) => (
                      <div
                        key={cls.id}
                        className="p-3.5 rounded-xl bg-paper border border-hairline flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink truncate">{cls.name}</div>
                          <div className="font-mono text-xs text-ink-muted">
                            Mã lớp: {cls.join_code}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onLeaveClass(cls.id)}
                          className="text-xs text-ink-muted hover:text-semantic-wrong shrink-0"
                        >
                          Rời lớp
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleJoinSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã lớp (VD: IEC9A1)"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-paper border border-hairline-strong font-mono text-xs text-ink uppercase placeholder:normal-case placeholder:font-sans focus:border-accent"
                  />
                  <button
                    type="submit"
                    disabled={joiningClass || !joinCodeInput.trim()}
                    className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold shrink-0 disabled:opacity-50 transition-colors"
                  >
                    {joiningClass ? '...' : 'Vào lớp'}
                  </button>
                </form>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
};
