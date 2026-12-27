import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  RotateCcw,
  ShieldCheck,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { EXAM_BLUEPRINT_2025 } from '../config/blueprint';
import type { ExamAttempt, SectionType, UserProfile } from '../types/exam';

interface DashboardViewProps {
  user: UserProfile;
  attempts: ExamAttempt[];
  mastery: Record<string, { correct: number; total: number }>;
  wrongGroupCount: number;
  totalQuestionsInBank: number;
  sourceCount: number;
  generating: boolean;
  onStartRandomExam: (shuffleOptions: boolean) => void;
  onStartSectionPractice: (sectionType: SectionType) => void;
  onStartWrongReview: () => void;
  onOpenAttempt: (attemptId: string) => void;
  onOpenBank: () => void;
}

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
  attempts,
  mastery,
  wrongGroupCount,
  totalQuestionsInBank,
  sourceCount,
  generating,
  onStartRandomExam,
  onStartSectionPractice,
  onStartWrongReview,
  onOpenAttempt,
  onOpenBank,
}) => {
  const [shuffleOptions, setShuffleOptions] = useState(true);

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

  // Real achievement badges derived from actual student progress
  const badges = [
    {
      id: 'first-exam',
      label: 'Khởi hành',
      desc: 'Nộp bài luyện đầu tiên',
      unlocked: submitted.length >= 1,
      icon: Play,
      tone: 'bg-accent-soft text-accent border-accent/25',
    },
    {
      id: 'full-40',
      label: 'Chinh phục 40 câu',
      desc: 'Hoàn thành 1 đề đủ 40 câu',
      unlocked: fullSubmitted.length >= 1,
      icon: CheckCircle2,
      tone: 'bg-semantic-correct-soft text-semantic-correct border-semantic-correct/25',
    },
    {
      id: 'streak-3',
      label: 'Chăm chỉ 3 ngày',
      desc: 'Đạt chuỗi từ 3 ngày liên tiếp',
      unlocked: user.longest_streak >= 3,
      icon: Flame,
      tone: 'bg-pop-soft text-pop border-pop/25',
    },
    {
      id: 'score-8',
      label: 'Bứt phá 8+',
      desc: 'Đạt từ 8.0 điểm trở lên',
      unlocked: bestNum >= 8.0,
      icon: Trophy,
      tone: 'bg-semantic-flag-soft text-semantic-flag border-semantic-flag/30',
    },
    {
      id: 'zero-wrong',
      label: 'Sạch câu sai',
      desc: 'Không còn câu sai tồn đọng',
      unlocked: submitted.length >= 1 && wrongGroupCount === 0,
      icon: ShieldCheck,
      tone: 'bg-semantic-correct-soft text-semantic-correct border-semantic-correct/25',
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
    <div className="space-y-6 animate-enter">
      {/* Bright Friendly Student Hero Banner */}
      <header className="bg-paper-card rounded-3xl border border-hairline p-6 sm:p-7 shadow-paper">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent text-xs font-bold">
                <Target size={13} strokeWidth={2.2} />
                Ôn thi vào 10 Tiếng Anh
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pop-soft text-pop text-xs font-bold">
                <Flame size={13} strokeWidth={2.2} />
                Chuỗi {user.current_streak} ngày
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink leading-snug">
              Góc ôn luyện của {user.name}
            </h1>
            <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
              Mỗi ngày làm 1 đề 40 câu hoặc luyện nhanh 1 dạng bài yếu để giữ phong độ vào lớp 10.
            </p>

            {/* Goal Progress Bar */}
            <div className="pt-2 max-w-md">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span className="text-ink-secondary">
                  Tiến độ tới mục tiêu {user.target_score.toFixed(1)} điểm
                </span>
                <span className="font-mono text-accent font-bold tabular-nums">
                  {submitted.length > 0 ? `${avgScore} / ${user.target_score.toFixed(1)} (${goalPct}%)` : 'Bắt đầu ngay'}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-paper-raised overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${Math.max(goalPct, submitted.length > 0 ? 8 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={generating}
                onClick={() => onStartRandomExam(shuffleOptions)}
                className="h-12 px-6 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center gap-2 shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                <Zap size={18} strokeWidth={2.1} />
                <span>{generating ? 'Đang lắp đề...' : 'Bắt đầu làm đề mới'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenBank}
                className="h-12 px-5 rounded-2xl bg-paper hover:bg-paper-raised border border-hairline-strong text-ink text-sm font-semibold transition-colors duration-150"
              >
                Khám phá 11 kho đề
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="rounded border-hairline-strong accent-accent"
              />
              <span>Xáo trộn thứ tự đáp án A–D thông minh</span>
            </label>
          </div>
        </div>
      </header>

      {/* Resume In-Progress Exam Banner with Progress Bar */}
      {latestInProgress && (
        <section className="bg-semantic-flag-soft/65 rounded-3xl border border-semantic-flag/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-paper-card text-semantic-flag border border-semantic-flag/25">
                <Clock size={13} strokeWidth={2.2} />
                Đang làm dở · Còn{' '}
                {formatClock(
                  latestInProgress.duration_minutes * 60 -
                    (latestInProgress.time_spent_seconds || 0)
                )}
              </span>
              <span className="font-mono text-ink-secondary tabular-nums">
                {inProgressAnswered}/{latestInProgress.total_questions} câu ({inProgressPct}%)
              </span>
            </div>
            <h2 className="font-display text-base font-bold text-ink truncate">
              {latestInProgress.title}
            </h2>
            <div className="h-2 rounded-full bg-paper-card/90 overflow-hidden max-w-md">
              <div
                className="h-full rounded-full bg-semantic-flag"
                style={{ width: `${Math.max(inProgressPct, 4)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenAttempt(latestInProgress.id)}
            className="h-11 px-5 rounded-2xl bg-pop hover:opacity-95 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 shadow-paper transition-opacity duration-150 active:scale-[0.98]"
          >
            <span>Làm tiếp ngay</span>
            <ArrowRight size={16} strokeWidth={2.1} />
          </button>
        </section>
      )}

      {/* 4 Vibrant Rounded KPI Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Điểm trung bình',
            value: avgScore,
            sub: bestScore ? `Điểm cao nhất: ${bestScore}` : `Mục tiêu: ${user.target_score.toFixed(1)} điểm`,
            icon: Trophy,
            iconCls: 'bg-semantic-correct-soft text-semantic-correct',
          },
          {
            label: 'Chuỗi ngày học',
            value: `${user.current_streak} ngày`,
            sub: `Kỷ lục cá nhân: ${user.longest_streak} ngày`,
            icon: Flame,
            iconCls: 'bg-pop-soft text-pop',
          },
          {
            label: 'Đề đã hoàn thành',
            value: String(submitted.length),
            sub: `${fullSubmitted.length} đề chuẩn 40 câu`,
            icon: CheckCircle2,
            iconCls: 'bg-accent-soft text-accent',
          },
          {
            label: 'Kho câu hỏi sẵn có',
            value: `${totalQuestionsInBank}`,
            sub: `Từ ${sourceCount} đề chuẩn 2025`,
            icon: BookOpen,
            iconCls: 'bg-semantic-flag-soft text-semantic-flag',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-paper-card rounded-2xl border border-hairline p-5 shadow-paper flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink-secondary">{stat.label}</span>
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${stat.iconCls}`}
              >
                <stat.icon size={18} strokeWidth={2} />
              </span>
            </div>
            <div className="mt-3 font-mono text-2xl sm:text-[28px] leading-none font-bold text-ink tabular-nums">
              {stat.value}
            </div>
            <span className="mt-2 text-xs text-ink-muted">{stat.sub}</span>
          </div>
        ))}
      </section>

      {/* Achievement Badges Shelf */}
      <section className="bg-paper-card rounded-3xl border border-hairline p-5 sm:p-6 shadow-paper">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-pop-soft text-pop flex items-center justify-center">
              <Award size={17} strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">Huy hiệu thành tích</h2>
              <p className="text-xs text-ink-muted">
                Luyện tập đều mỗi ngày để mở khóa đủ bộ huy hiệu vào 10
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-accent-soft text-accent tabular-nums">
            Đã mở {unlockedCount}/{badges.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-2xl border p-3.5 flex flex-col gap-2 transition-colors duration-150 ${
                b.unlocked
                  ? `${b.tone}`
                  : 'bg-paper border-hairline opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    b.unlocked ? 'bg-paper-card shadow-paper' : 'bg-paper-raised text-ink-muted'
                  }`}
                >
                  <b.icon size={16} strokeWidth={2} />
                </span>
                {b.unlocked && <Star size={14} strokeWidth={2} className="fill-current" />}
              </div>
              <div>
                <div className={`text-xs font-bold ${b.unlocked ? 'text-ink' : 'text-ink-secondary'}`}>
                  {b.label}
                </div>
                <div className="text-[11px] text-ink-muted leading-snug mt-0.5">{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-Column Area: 8 cols (11-Part Chart + Progress Rows) + 4 cols (Streak + Wrong Review + History) */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: 11-Section Mastery & Chart */}
        <section className="lg:col-span-8 bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                {hasMasteryData
                  ? 'Bản đồ kỹ năng 11 dạng bài'
                  : 'Cấu trúc 40 câu theo 11 dạng bài'}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                {hasMasteryData
                  ? `Dạng nên ôn ưu tiên: ${focusSection.slot.title_vi} (${focusSection.pct}%)`
                  : 'Hoàn thành đề đầu tiên để xem tỷ lệ làm đúng từng dạng bài'}
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={() => onStartSectionPractice(focusSection.slot.section_type)}
              className="h-9 px-4 rounded-full bg-accent-soft hover:bg-accent hover:text-accent-fg text-accent text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150 self-start sm:self-auto"
            >
              <span>Luyện {focusSection.slot.short_label} ngay</span>
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          </div>

          {/* Clean Rounded Column Chart */}
          <div className="relative pt-4 pb-2">
            <div className="absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between pointer-events-none">
              {[100, 50, 0].map((tick) => (
                <div key={tick} className="flex items-center gap-3">
                  <span className="w-9 font-mono text-[11px] text-ink-muted text-right tabular-nums">
                    {hasMasteryData ? `${tick}%` : tick === 100 ? '8c' : tick === 50 ? '4c' : '0'}
                  </span>
                  <div className="flex-1 border-t border-dashed border-hairline" />
                </div>
              ))}
            </div>

            <div className="pl-12 grid grid-cols-11 gap-2 items-end h-48 relative z-10">
              {sectionData.map(({ slot, pct }) => {
                const isFocus = slot.section_type === focusSection.slot.section_type;
                const heightPct = hasMasteryData
                  ? pct !== null
                    ? Math.max(pct, 8)
                    : 5
                  : Math.round((slot.blueprint_questions / 8) * 100);

                let barColor = 'bg-accent/70 group-hover:bg-accent';
                if (hasMasteryData) {
                  if (pct === null) barColor = 'bg-paper-raised border border-hairline';
                  else if (isFocus) barColor = 'bg-pop';
                  else if (pct >= 80) barColor = 'bg-semantic-correct';
                  else if (pct >= 55) barColor = 'bg-accent';
                  else barColor = 'bg-semantic-wrong/80';
                } else if (isFocus) {
                  barColor = 'bg-pop';
                }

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
                    <span className="font-mono text-[11px] font-semibold text-ink-muted group-hover:text-ink tabular-nums">
                      {hasMasteryData
                        ? pct !== null
                          ? `${pct}`
                          : '·'
                        : slot.blueprint_questions}
                    </span>
                    <div className="w-full max-w-[30px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-xl transition-colors duration-150 ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums ${
                        isFocus ? 'text-pop' : 'text-ink-muted'
                      }`}
                    >
                      P{slot.part_number}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 11-Row Section Progress Table */}
          <div className="border-t border-hairline pt-2 space-y-1">
            {sectionData.map(({ slot, correct, total, pct }) => (
              <div
                key={slot.section_type}
                className="px-3 py-2.5 rounded-2xl hover:bg-paper-raised/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors duration-150"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-7 h-7 rounded-xl bg-paper-raised font-mono text-xs font-bold text-ink-secondary flex items-center justify-center shrink-0 tabular-nums">
                    {String(slot.part_number).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink truncate">
                        {slot.title_vi}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted shrink-0">
                        {slot.question_range_label}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-paper-raised overflow-hidden max-w-[200px]">
                        <div
                          className={`h-full rounded-full ${
                            pct === null
                              ? 'w-0'
                              : pct >= 80
                              ? 'bg-semantic-correct'
                              : pct >= 55
                              ? 'bg-accent'
                              : 'bg-pop'
                          }`}
                          style={{ width: `${pct ?? 0}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {pct === null ? 'Chưa luyện' : `${pct}% (${correct}/${total})`}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={generating}
                  onClick={() => onStartSectionPractice(slot.section_type)}
                  className="h-8 px-3.5 rounded-full bg-accent-soft hover:bg-accent hover:text-accent-fg text-accent text-xs font-bold transition-colors duration-150 self-start sm:self-center shrink-0"
                >
                  Luyện ngay
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Right 4 cols: 14-Day Streak + Wrong Review + Recent History */}
        <div className="lg:col-span-4 space-y-5">
          {/* 14-Day Flame Streak Card */}
          <section className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-pop-soft text-pop flex items-center justify-center">
                  <Flame size={17} strokeWidth={2} />
                </span>
                <h2 className="font-display text-sm font-bold text-ink">Chuỗi 14 ngày gần nhất</h2>
              </div>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-pop-soft text-pop tabular-nums">
                {activeDaysLast14}/14
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {last14.map((d) => {
                const done = practicedSet.has(d.iso);
                return (
                  <div
                    key={d.iso}
                    title={`${d.iso}${done ? ' — Đã luyện tập' : ''}`}
                    className={`h-9 rounded-xl font-mono text-xs font-bold flex items-center justify-center tabular-nums border ${
                      done
                        ? 'bg-pop text-white border-pop shadow-paper'
                        : d.isToday
                        ? 'bg-pop-soft border-pop/50 text-pop'
                        : 'bg-paper border-hairline text-ink-muted'
                    }`}
                  >
                    {d.dayNum}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-ink-muted leading-relaxed">
              Làm 1 bài ngắn mỗi ngày để thắp sáng đủ 14 ô và giữ phong độ thi vào 10!
            </p>
          </section>

          {/* Wrong Questions Drill Card */}
          <section className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-semantic-wrong-soft text-semantic-wrong flex items-center justify-center">
                  <RotateCcw size={16} strokeWidth={2} />
                </span>
                <h2 className="font-display text-sm font-bold text-ink">Kho câu hay sai</h2>
              </div>
              <span
                className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                  wrongGroupCount > 0
                    ? 'bg-semantic-wrong-soft text-semantic-wrong'
                    : 'bg-paper-raised text-ink-muted'
                }`}
              >
                {wrongGroupCount} nhóm
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-secondary leading-relaxed">
              {wrongGroupCount > 0
                ? 'Gom các câu bạn làm sai thành 1 bài luyện ngắn để xử lý dứt điểm lỗi cũ.'
                : 'Tuyệt vời! Hiện chưa có câu sai nào cần ôn lại.'}
            </p>
            <button
              type="button"
              disabled={generating || wrongGroupCount === 0}
              onClick={onStartWrongReview}
              className="mt-4 w-full h-10 px-4 rounded-xl bg-semantic-wrong-soft hover:bg-semantic-wrong hover:text-white text-semantic-wrong text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-45"
            >
              <RotateCcw size={15} strokeWidth={2} />
              <span>Sửa ngay các câu hay sai</span>
            </button>
          </section>

          {/* Recent Attempts History */}
          <section className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline">
              <h2 className="font-display text-sm font-bold text-ink">Lịch sử làm đề</h2>
              <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
                {attempts.length} lượt
              </span>
            </div>

            {attempts.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-ink-secondary">Chưa có bài làm nào</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Bấm Bắt đầu làm đề mới để thử sức ngay nhé!
                </p>
              </div>
            ) : (
              <div className="mt-2 space-y-1.5 max-h-[400px] overflow-y-auto pr-0.5">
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
                      className="w-full p-3 rounded-2xl bg-paper hover:bg-paper-raised border border-hairline flex items-center justify-between gap-3 text-left transition-colors duration-150"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">{att.title}</div>
                        <div className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
                          {dateStr} ·{' '}
                          {isDone
                            ? `${att.correct_count}/${att.total_questions} · ${formatDuration(
                                att.time_spent_seconds
                              )}`
                            : `${Object.keys(att.answers || {}).length}/${att.total_questions} · còn ${formatClock(
                                att.duration_minutes * 60 - (att.time_spent_seconds || 0)
                              )}`}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-1 rounded-full tabular-nums shrink-0 ${
                          !isDone
                            ? 'bg-semantic-flag-soft text-semantic-flag'
                            : att.score_10 >= 8
                            ? 'bg-semantic-correct-soft text-semantic-correct'
                            : att.score_10 >= 6
                            ? 'bg-accent-soft text-accent'
                            : 'bg-semantic-wrong-soft text-semantic-wrong'
                        }`}
                      >
                        {isDone ? att.score_10.toFixed(2) : 'Làm tiếp'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
