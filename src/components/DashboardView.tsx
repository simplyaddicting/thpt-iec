import React, { useState } from 'react';
import { ArrowRight, RotateCcw, Shuffle } from 'lucide-react';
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
  const avgScore =
    submitted.length > 0
      ? (submitted.reduce((s, a) => s + a.score_10, 0) / submitted.length).toFixed(2)
      : '—';
  const bestScore =
    submitted.length > 0 ? Math.max(...submitted.map((a) => a.score_10)).toFixed(2) : null;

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
    : sectionData[2]; // Language Focus (8 câu — trọng số lớn nhất khi chưa làm bài nào)

  return (
    <div className="space-y-8 animate-enter">
      {/* Quiet Page Header (No greeting, no gradient banner) */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs text-ink-muted">
            Kỳ thi tuyển sinh lớp 10 · Cấu trúc 40 câu / 60 phút
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] text-ink leading-[1.15]">
            Bàn luyện đề hằng ngày
          </h1>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenBank}
              className="h-10 px-4 rounded-lg bg-paper-card hover:bg-paper-raised border border-hairline-strong text-ink text-sm font-medium transition-colors duration-150"
            >
              Xem 11 kho dạng bài
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => onStartRandomExam(shuffleOptions)}
              className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium inline-flex items-center gap-2 shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
            >
              <Shuffle size={16} strokeWidth={1.5} />
              <span>{generating ? 'Đang lắp đề' : 'Tạo đề ngẫu nhiên'}</span>
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="rounded border-hairline-strong accent-accent"
            />
            <span>Xáo trộn đáp án A–D và đồng bộ câu 37–40</span>
          </label>
        </div>
      </header>

      {/* Resume In-Progress Exam Strip (persisted answers + exact remaining time) */}
      {latestInProgress && (
        <section className="bg-paper-card rounded-xl border border-semantic-flag/35 p-4 sm:p-5 shadow-paper flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-block w-2 h-2 rounded-full bg-semantic-flag" />
              <span className="font-medium text-semantic-flag">Bài đang làm dở</span>
              <span className="text-ink-muted">·</span>
              <span className="font-mono text-ink-secondary tabular-nums">
                Đã chọn {Object.keys(latestInProgress.answers || {}).length}/{latestInProgress.total_questions} câu
              </span>
              <span className="text-ink-muted">·</span>
              <span className="font-mono text-ink tabular-nums">
                Còn {formatClock(latestInProgress.duration_minutes * 60 - (latestInProgress.time_spent_seconds || 0))}
              </span>
            </div>
            <h2 className="mt-1 text-base font-medium text-ink truncate">
              {latestInProgress.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenAttempt(latestInProgress.id)}
            className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 active:scale-[0.98]"
          >
            <span>Tiếp tục làm bài</span>
            <ArrowRight size={15} strokeWidth={1.5} />
          </button>
        </section>
      )}

      {/* 4 Compact Stat Cards — Numbers Only, Equal Height & Padding */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Điểm trung bình',
            value: avgScore,
            sub: bestScore
              ? `Cao nhất ${bestScore} · Mục tiêu ${user.target_score.toFixed(2)}`
              : `Mục tiêu vào 10: ${user.target_score.toFixed(2)}`,
            accent: false,
          },
          {
            label: 'Chuỗi ngày luyện',
            value: `${user.current_streak} ngày`,
            sub: `Kỷ lục ${user.longest_streak} ngày liên tiếp`,
            accent: true,
          },
          {
            label: 'Đề đã nộp',
            value: String(submitted.length),
            sub: `${fullSubmitted.length} đề chuẩn 40 câu`,
            accent: false,
          },
          {
            label: 'Kho câu hỏi chuẩn hóa',
            value: String(totalQuestionsInBank),
            sub: `Từ ${sourceCount} đề gốc · 11 dạng bài`,
            accent: false,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-paper-card rounded-xl border border-hairline p-5 shadow-paper flex flex-col justify-between"
          >
            <span className="text-xs text-ink-muted">{stat.label}</span>
            <div
              className={`mt-3 font-mono text-[28px] leading-none font-medium tabular-nums ${
                stat.accent ? 'text-accent' : 'text-ink'
              }`}
            >
              {stat.value}
            </div>
            <span className="mt-2.5 text-xs text-ink-secondary">{stat.sub}</span>
          </div>
        ))}
      </section>

      {/* Asymmetric Main Area: 8 cols (11-Part Chart + Matrix) + 4 cols (Punch-Card + History) */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols — THE MOMENT: 11-Section Blueprint Accuracy Chart */}
        <section className="lg:col-span-8 bg-paper-card rounded-2xl border border-hairline p-6 shadow-paper space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-medium text-ink">
                {hasMasteryData
                  ? 'Tỷ lệ chính xác theo 11 dạng bài'
                  : 'Phân bổ trọng số 40 câu trong khung đề 2025'}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                {hasMasteryData
                  ? `Dạng cần ưu tiên ôn lại: ${focusSection.slot.title_vi} (${focusSection.pct}%)`
                  : 'Làm đề đầu tiên để chuyển biểu đồ sang tỷ lệ đúng thực tế của từng dạng'}
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={() => onStartSectionPractice(focusSection.slot.section_type)}
              className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <span>Luyện {focusSection.slot.short_label}</span>
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
          </div>

          {/* Structured Column Chart on Muted Hairline Grid — One Accent Highlight */}
          <div className="relative pt-4 pb-2">
            {/* Horizontal grid lines */}
            <div className="absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between pointer-events-none">
              {[100, 50, 0].map((tick) => (
                <div key={tick} className="flex items-center gap-3">
                  <span className="w-8 font-mono text-[11px] text-ink-muted text-right tabular-nums">
                    {hasMasteryData ? `${tick}%` : tick === 100 ? '8c' : tick === 50 ? '4c' : '0'}
                  </span>
                  <div className="flex-1 border-t border-hairline" />
                </div>
              ))}
            </div>

            {/* 11 Bars */}
            <div className="pl-11 grid grid-cols-11 gap-2 items-end h-52 relative z-10">
              {sectionData.map(({ slot, pct }) => {
                const isFocus = slot.section_type === focusSection.slot.section_type;
                const heightPct = hasMasteryData
                  ? pct !== null
                    ? Math.max(pct, 6)
                    : 4
                  : Math.round((slot.blueprint_questions / 8) * 100);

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
                    <span className="font-mono text-[11px] text-ink-muted group-hover:text-ink tabular-nums transition-colors duration-150">
                      {hasMasteryData
                        ? pct !== null
                          ? `${pct}`
                          : '·'
                        : slot.blueprint_questions}
                    </span>
                    <div className="w-full max-w-[28px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-[4px] transition-colors duration-150 ${
                          isFocus
                            ? 'bg-accent'
                            : hasMasteryData && pct === null
                            ? 'bg-paper-raised border border-hairline'
                            : 'bg-ink/30 group-hover:bg-ink/45'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isFocus ? 'text-accent font-medium' : 'text-ink-muted'
                      }`}
                    >
                      P{slot.part_number}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aligned 11-Row Section Table */}
          <div className="border-t border-hairline pt-2">
            <div className="grid grid-cols-12 px-2 py-2 text-xs text-ink-muted border-b border-hairline">
              <div className="col-span-6">Dạng bài</div>
              <div className="col-span-2 font-mono">Vị trí</div>
              <div className="col-span-2 text-right font-mono">Kết quả</div>
              <div className="col-span-2 text-right">Luyện tập</div>
            </div>
            <div className="divide-y divide-hairline">
              {sectionData.map(({ slot, correct, total, pct }) => (
                <div
                  key={slot.section_type}
                  className="grid grid-cols-12 items-center px-2 h-11 text-sm hover:bg-paper-raised/50 transition-colors duration-150"
                >
                  <div className="col-span-6 flex items-center gap-2.5 min-w-0 pr-2">
                    <span className="font-mono text-xs text-ink-muted w-5 shrink-0 tabular-nums">
                      {String(slot.part_number).padStart(2, '0')}
                    </span>
                    <span className="text-ink truncate">{slot.title_vi}</span>
                  </div>
                  <div className="col-span-2 font-mono text-xs text-ink-secondary tabular-nums">
                    {slot.question_range_label.replace('Câu ', '')}
                  </div>
                  <div className="col-span-2 text-right font-mono text-xs tabular-nums">
                    {pct === null ? (
                      <span className="text-ink-muted">—</span>
                    ) : (
                      <span
                        className={
                          pct >= 80
                            ? 'text-semantic-correct'
                            : pct >= 55
                            ? 'text-ink'
                            : 'text-semantic-wrong'
                        }
                      >
                        {pct}% ({correct}/{total})
                      </span>
                    )}
                  </div>
                  <div className="col-span-2 text-right">
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => onStartSectionPractice(slot.section_type)}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      Luyện
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right 4 cols: 14-Day Study Punch-Card + Recent Attempts */}
        <div className="lg:col-span-4 space-y-6">
          {/* 14-Day Study Punch-Card */}
          <section className="bg-paper-card rounded-2xl border border-hairline p-5 shadow-paper">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-ink">Nhịp học 14 ngày gần nhất</h2>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {activeDaysLast14}/14 ngày
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {last14.map((d) => {
                const done = practicedSet.has(d.iso);
                return (
                  <div
                    key={d.iso}
                    title={`${d.iso}${done ? ' — Đã luyện tập' : ''}`}
                    className={`h-9 rounded-md font-mono text-xs flex items-center justify-center tabular-nums border ${
                      done
                        ? 'bg-accent text-accent-fg border-accent'
                        : d.isToday
                        ? 'bg-paper border-accent/60 text-accent'
                        : 'bg-paper border-hairline text-ink-muted'
                    }`}
                  >
                    {d.dayNum}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-ink-muted">
              Hoàn thành ít nhất 1 đề hoặc 1 dạng mỗi ngày để giữ chuỗi ổn định
            </p>
          </section>

          {/* Wrong Questions Drill Card */}
          <section className="bg-paper-card rounded-2xl border border-hairline p-5 shadow-paper">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-ink">Kho câu từng làm sai</h2>
              <span
                className={`font-mono text-xs tabular-nums ${
                  wrongGroupCount > 0 ? 'text-semantic-wrong font-medium' : 'text-ink-muted'
                }`}
              >
                {wrongGroupCount} nhóm
              </span>
            </div>
            <p className="mt-1.5 text-xs text-ink-muted leading-relaxed">
              {wrongGroupCount > 0
                ? 'Gom các câu bạn làm sai gần đây thành một bài ôn tập ngắn để sửa triệt để lỗ hổng'
                : 'Chưa có câu làm sai nào. Các câu trả lời sai sau mỗi lần nộp đề sẽ tự động xuất hiện ở đây'}
            </p>
            <button
              type="button"
              disabled={generating || wrongGroupCount === 0}
              onClick={onStartWrongReview}
              className="mt-3.5 w-full h-9 px-3 rounded-lg border border-hairline-strong bg-paper hover:bg-paper-raised text-ink text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50"
            >
              <RotateCcw size={14} strokeWidth={1.5} className="text-ink-muted" />
              <span>Ôn lại câu từng sai</span>
            </button>
          </section>

          {/* Recent Attempts History */}
          <section className="bg-paper-card rounded-2xl border border-hairline p-5 shadow-paper">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-hairline">
              <h2 className="text-sm font-medium text-ink">Lịch sử làm đề</h2>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {attempts.length} lượt
              </span>
            </div>

            {attempts.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-ink-secondary">Chưa có bài làm nào</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Bấm Tạo đề ngẫu nhiên để lưu đề thi thử đầu tiên
                </p>
              </div>
            ) : (
              <div className="divide-y divide-hairline max-h-[420px] overflow-y-auto">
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
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-paper-raised/40 -mx-2 px-2 rounded-lg transition-colors duration-150"
                    >
                      <div className="min-w-0">
                        <div className="text-sm text-ink font-medium truncate">{att.title}</div>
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
                        className={`font-mono text-sm font-medium tabular-nums shrink-0 ${
                          !isDone
                            ? 'text-semantic-flag'
                            : att.score_10 >= 8
                            ? 'text-semantic-correct'
                            : att.score_10 >= 6
                            ? 'text-ink'
                            : 'text-semantic-wrong'
                        }`}
                      >
                        {isDone ? att.score_10.toFixed(2) : 'Tiếp'}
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
