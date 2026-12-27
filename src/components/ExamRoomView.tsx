import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Flag,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { SECTION_MAP } from '../config/blueprint';
import type { ThemeMode } from '../lib/theme';
import type { ExamAttempt, OptionKey, RenderedQuestion } from '../types/exam';

interface ExamRoomViewProps {
  attempt: ExamAttempt;
  submitting: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAutoSave: (answers: Record<string, OptionKey>, timeSpentSeconds: number) => Promise<void>;
  onSubmit: (answers: Record<string, OptionKey>, timeSpentSeconds: number) => void;
  onExit: (answers: Record<string, OptionKey>, timeSpentSeconds: number) => Promise<void>;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

const GENRE_LABELS: Record<string, string> = {
  instructions: 'Hướng dẫn',
  letter: 'Thư trao đổi',
  suggestion: 'Đề xuất',
  announcement: 'Thông báo',
  notice: 'Bảng lưu ý',
  advertisement: 'Quảng cáo',
};

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const ExamRoomView: React.FC<ExamRoomViewProps> = ({
  attempt,
  submitting,
  theme,
  onToggleTheme,
  onAutoSave,
  onSubmit,
  onExit,
}) => {
  const isSubmitted = attempt.status === 'submitted';
  const [answers, setAnswers] = useState<Record<string, OptionKey>>(attempt.answers || {});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [elapsed, setElapsed] = useState<number>(attempt.time_spent_seconds || 0);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [saveLabel, setSaveLabel] = useState<string>('');
  const hasInteractedRef = React.useRef(false);
  const onAutoSaveRef = React.useRef(onAutoSave);
  onAutoSaveRef.current = onAutoSave;
  const latestRef = React.useRef({
    answers: attempt.answers || {},
    elapsed: attempt.time_spent_seconds || 0,
  });
  latestRef.current = { answers, elapsed };

  const totalSeconds = attempt.duration_minutes * 60;
  const remaining = Math.max(0, totalSeconds - elapsed);

  // Sync only when switching to a different attempt or after submitting
  useEffect(() => {
    setAnswers(attempt.answers || {});
    setElapsed(attempt.time_spent_seconds || 0);
    setFlagged({});
    setShowConfirmModal(false);
    setShowExitModal(false);
    setExiting(false);
    setSaveLabel('');
    hasInteractedRef.current = false;
  }, [attempt.id, attempt.status]);

  // Countdown timer (paused while confirmation/exit modals are open)
  useEffect(() => {
    if (isSubmitted || showExitModal || showConfirmModal || exiting) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => Math.min(totalSeconds, prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSubmitted, showExitModal, showConfirmModal, exiting, attempt.id, totalSeconds]);

  // Debounced auto-save when student selects an option
  useEffect(() => {
    if (isSubmitted || !hasInteractedRef.current) return;
    const timer = window.setTimeout(() => {
      onAutoSaveRef
        .current(latestRef.current.answers, latestRef.current.elapsed)
        .then(() => {
          const now = new Date();
          setSaveLabel(
            `Đã lưu ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
          );
        })
        .catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [answers, isSubmitted, attempt.id]);

  // Periodic time auto-save every 10 seconds so remaining time stays fresh even on reload
  useEffect(() => {
    if (isSubmitted || showExitModal || showConfirmModal) return;
    const id = window.setInterval(() => {
      onAutoSaveRef.current(latestRef.current.answers, latestRef.current.elapsed).catch(() => {});
    }, 10000);
    return () => window.clearInterval(id);
  }, [isSubmitted, showExitModal, showConfirmModal, attempt.id]);

  // Warn before accidentally closing/reloading tab mid-exam
  useEffect(() => {
    if (isSubmitted) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      onAutoSaveRef.current(latestRef.current.answers, latestRef.current.elapsed).catch(() => {});
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isSubmitted]);

  const allQuestions = useMemo(() => {
    const list: RenderedQuestion[] = [];
    for (const sec of attempt.sections) {
      for (const g of sec.groups) {
        for (const q of g.questions) {
          list.push(q);
        }
      }
    }
    return list;
  }, [attempt.sections]);

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = attempt.total_questions - answeredCount;
  const progressPct = Math.round((answeredCount / Math.max(1, attempt.total_questions)) * 100);

  const selectOption = (qNum: number, opt: OptionKey) => {
    if (isSubmitted) return;
    hasInteractedRef.current = true;
    setAnswers((prev) => ({ ...prev, [String(qNum)]: opt }));
  };

  const toggleFlag = (qNum: number) => {
    setFlagged((prev) => ({ ...prev, [qNum]: !prev[qNum] }));
  };

  const scrollToQuestion = (qNum: number) => {
    const el = document.getElementById(`exam-q-${qNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Lock scroll & support Escape key when any modal is open
  useEffect(() => {
    if (!showConfirmModal && !showExitModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exiting) {
        setShowConfirmModal(false);
        setShowExitModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showConfirmModal, showExitModal, exiting]);

  const handleRequestExit = () => {
    if (isSubmitted) {
      onExit(answers, elapsed);
      return;
    }
    setShowExitModal(true);
  };

  const handleConfirmExit = async () => {
    setExiting(true);
    try {
      await onExit(latestRef.current.answers, latestRef.current.elapsed);
    } finally {
      setExiting(false);
      setShowExitModal(false);
    }
  };

  const handleConfirmSubmit = () => {
    setShowConfirmModal(false);
    onSubmit(answers, elapsed);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Sticky Exam Focus Header with Live Progress Bar */}
      <header className="sticky top-4 z-30 bg-paper-card/95 backdrop-blur-md border border-hairline-strong rounded-2xl shadow-paper overflow-hidden">
        <div className="px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleRequestExit}
              className="h-9 px-3 rounded-xl text-sm font-semibold text-ink-secondary hover:text-ink hover:bg-paper-raised inline-flex items-center gap-1.5 transition-colors duration-150 shrink-0"
            >
              <ArrowLeft size={16} strokeWidth={2} />
              <span className="hidden sm:inline">{isSubmitted ? 'Về góc học tập' : 'Thoát'}</span>
            </button>
            <div className="h-5 w-px bg-ink/10 hidden sm:block" />
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold text-ink truncate">
                {attempt.title}
              </h1>
              <p className="font-mono text-xs text-ink-muted tabular-nums">
                {isSubmitted
                  ? `${attempt.score_10.toFixed(2)} / 10.00 · ${attempt.correct_count}/${attempt.total_questions} câu đúng`
                  : `Đã làm ${answeredCount}/${attempt.total_questions} câu (${progressPct}%)${
                      saveLabel ? ` · ${saveLabel}` : ''
                    }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
              className="w-9 h-9 rounded-xl border border-hairline bg-paper hover:bg-paper-raised text-ink-secondary hover:text-ink flex items-center justify-center transition-colors duration-150"
            >
              {theme === 'dark' ? (
                <Sun size={16} strokeWidth={1.85} className="text-pop" />
              ) : (
                <Moon size={16} strokeWidth={1.85} className="text-accent" />
              )}
            </button>

            <div
              className={`h-9 px-3.5 rounded-xl border font-mono text-sm font-bold tabular-nums inline-flex items-center gap-2 ${
                isSubmitted
                  ? 'bg-paper-raised border-hairline text-ink-secondary'
                  : remaining <= 300
                  ? 'bg-semantic-wrong-soft border-semantic-wrong/30 text-semantic-wrong'
                  : 'bg-accent-soft border-accent/25 text-accent'
              }`}
            >
              <Clock size={16} strokeWidth={2} />
              <span>{isSubmitted ? formatTimer(attempt.time_spent_seconds) : formatTimer(remaining)}</span>
            </div>

            {!isSubmitted && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(true)}
                className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                {submitting ? 'Đang chấm...' : 'Nộp bài'}
              </button>
            )}
          </div>
        </div>

        {/* Live Exam Completion Progress Bar */}
        {!isSubmitted && (
          <div className="h-1.5 bg-paper-raised w-full">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* Submitted Result Summary */}
      {isSubmitted && (
        <section className="bg-paper-card rounded-3xl border border-hairline p-6 sm:p-7 shadow-paper space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-hairline">
            <div>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                  attempt.score_10 >= 8
                    ? 'bg-semantic-correct-soft text-semantic-correct'
                    : attempt.score_10 >= 6
                    ? 'bg-accent-soft text-accent'
                    : 'bg-pop-soft text-pop'
                }`}
              >
                {attempt.score_10 >= 8
                  ? 'Xuất sắc! Phong độ rất tốt'
                  : attempt.score_10 >= 6
                  ? 'Khá tốt! Xem lại các câu sai để bứt lên 8+'
                  : 'Cố lên! Đọc kỹ giải thích bên dưới để vá lỗ hổng'}
              </span>
              <div className="mt-3 flex items-baseline gap-4">
                <span className="font-mono text-4xl sm:text-5xl font-bold text-accent tabular-nums">
                  {attempt.score_10.toFixed(2)}
                </span>
                <span className="text-sm font-semibold text-ink-secondary font-mono tabular-nums">
                  / 10.00 điểm · Đúng {attempt.correct_count}/{attempt.total_questions} câu
                </span>
              </div>
            </div>
            <div className="font-mono text-xs font-semibold px-3.5 py-2 rounded-2xl bg-paper-raised text-ink-secondary tabular-nums self-start sm:self-center">
              Thời gian làm bài: {formatTimer(attempt.time_spent_seconds)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {Object.values(attempt.section_stats).map((st) => {
              const meta = SECTION_MAP[st.section_type];
              const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
              return (
                <div
                  key={st.section_type}
                  className="p-3.5 rounded-2xl bg-paper border border-hairline space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-ink truncate">{meta?.short_label || st.section_type}</span>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        pct >= 80
                          ? 'text-semantic-correct'
                          : pct >= 50
                          ? 'text-accent'
                          : 'text-semantic-wrong'
                      }`}
                    >
                      {st.correct}/{st.total}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-paper-raised overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 80
                          ? 'bg-semantic-correct'
                          : pct >= 50
                          ? 'bg-accent'
                          : 'bg-semantic-wrong'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 2-Column Exam Booklet + Sticky OMR Answer Sheet */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Printed Exam Paper */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          {attempt.sections.map((section) => (
            <section
              key={`${section.section_type}-${section.start_q}`}
              className="bg-paper-card rounded-3xl border border-hairline shadow-paper overflow-hidden"
            >
              {/* Section Header */}
              <div className="px-6 py-4 bg-paper-raised/60 border-b border-hairline">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-accent text-accent-fg font-mono text-xs font-bold tabular-nums">
                      Phần {String(section.part_number).padStart(2, '0')}
                    </span>
                    <h2 className="font-display text-base font-bold text-ink">{section.title_vi}</h2>
                  </div>
                  <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-paper-card border border-hairline text-ink-secondary tabular-nums">
                    {section.start_q === section.end_q
                      ? `Câu ${String(section.start_q).padStart(2, '0')}`
                      : `Câu ${String(section.start_q).padStart(2, '0')}–${String(
                          section.end_q
                        ).padStart(2, '0')}`}
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                  {section.instruction_en}
                </p>
              </div>

              {/* Section Body */}
              <div className="p-6 space-y-6">
                {section.groups.map((group) => {
                  const isRemovedPhrases = section.section_type === 'removed_phrases';
                  const usedLettersMap: Record<string, number[]> = {};
                  if (isRemovedPhrases) {
                    for (const q of group.questions) {
                      const picked = answers[String(q.question_number)];
                      if (picked) {
                        usedLettersMap[picked] = [
                          ...(usedLettersMap[picked] || []),
                          q.question_number,
                        ];
                      }
                    }
                  }

                  return (
                    <div key={group.group_id} className="space-y-4">
                      {/* Shared Passage */}
                      {group.passage_html && (
                        <div className="rounded-2xl p-5 bg-paper border border-hairline">
                          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                            <div className="flex items-baseline gap-2.5">
                              {group.passage_genre && (
                                <span className="font-mono text-xs text-accent">
                                  {GENRE_LABELS[group.passage_genre] || group.passage_genre}
                                </span>
                              )}
                              {group.passage_title && (
                                <h3 className="text-sm font-medium text-ink">
                                  {group.passage_title}
                                </h3>
                              )}
                            </div>
                            <span className="font-mono text-xs text-ink-muted">
                              {group.source_exam}
                            </span>
                          </div>

                          <div
                            className="exam-passage rich-exam-text text-[15px] text-ink leading-7"
                            dangerouslySetInnerHTML={{ __html: group.passage_html }}
                          />
                        </div>
                      )}

                      {/* Shared Options A–D for Removed Phrases (37–40) */}
                      {isRemovedPhrases && group.shared_options && (
                        <div className="rounded-xl bg-paper-raised/60 border border-hairline p-4 space-y-2.5">
                          <div className="text-xs text-ink-secondary">
                            Bốn phương án dùng chung cho các chỗ trống (mỗi phương án chọn một lần)
                          </div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {OPTION_KEYS.map((k) => {
                              const usedBy = usedLettersMap[k] || [];
                              return (
                                <div
                                  key={k}
                                  className={`p-3 rounded-lg border text-sm flex items-start gap-2.5 transition-colors duration-150 ${
                                    usedBy.length > 0 && !isSubmitted
                                      ? 'bg-paper border-hairline text-ink-muted'
                                      : 'bg-paper-card border-hairline text-ink'
                                  }`}
                                >
                                  <span className="w-6 h-6 rounded-full border border-hairline-strong font-mono text-xs flex items-center justify-center shrink-0 text-ink-secondary">
                                    {k}
                                  </span>
                                  <div className="flex-1 leading-snug">
                                    <span>{group.shared_options![k]}</span>
                                    {usedBy.length > 0 && !isSubmitted && (
                                      <span className="ml-2 font-mono text-xs text-accent tabular-nums">
                                        (Câu {usedBy.join(', ')})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Questions */}
                      <div className={isRemovedPhrases ? 'grid sm:grid-cols-2 gap-3' : 'space-y-4'}>
                        {group.questions.map((q) => {
                          const selected = answers[String(q.question_number)];
                          const isCorrect = isSubmitted && selected === q.correct_answer;
                          const isWrong = isSubmitted && selected !== q.correct_answer;
                          const isFlagged = Boolean(flagged[q.question_number]);

                          return (
                            <div
                              key={q.question_id}
                              id={`exam-q-${q.question_number}`}
                              className={`rounded-2xl border p-4 sm:p-5 transition-colors duration-150 ${
                                isSubmitted
                                  ? isCorrect
                                    ? 'border-semantic-correct/35 bg-semantic-correct-soft/35'
                                    : 'border-semantic-wrong/35 bg-semantic-wrong-soft/35'
                                  : 'border-hairline bg-paper-card'
                              }`}
                            >
                              {/* Question Header Row */}
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <span
                                    className={`font-mono text-xs tabular-nums pt-0.5 shrink-0 ${
                                      isSubmitted
                                        ? isCorrect
                                          ? 'text-semantic-correct font-medium'
                                          : 'text-semantic-wrong font-medium'
                                        : selected
                                        ? 'text-accent font-medium'
                                        : 'text-ink-muted'
                                    }`}
                                  >
                                    {String(q.question_number).padStart(2, '0')}
                                  </span>

                                  <div className="flex-1 min-w-0">
                                    {q.prompt && (
                                      <p
                                        className="rich-exam-text text-[15px] font-medium text-ink whitespace-pre-line leading-relaxed"
                                        dangerouslySetInnerHTML={{ __html: q.prompt }}
                                      />
                                    )}
                                    {!group.passage_html && (
                                      <span className="inline-block mt-0.5 font-mono text-xs text-ink-muted">
                                        {group.source_exam}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {!isSubmitted ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleFlag(q.question_number)}
                                    title="Đánh dấu xem lại"
                                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors duration-150 shrink-0 ${
                                      isFlagged
                                        ? 'bg-semantic-flag-soft text-semantic-flag'
                                        : 'text-ink-muted hover:text-ink hover:bg-paper-raised'
                                    }`}
                                  >
                                    <Flag size={16} strokeWidth={1.5} />
                                  </button>
                                ) : isCorrect ? (
                                  <Check
                                    size={16}
                                    strokeWidth={1.5}
                                    className="text-semantic-correct shrink-0 mt-0.5"
                                  />
                                ) : (
                                  <X
                                    size={16}
                                    strokeWidth={1.5}
                                    className="text-semantic-wrong shrink-0 mt-0.5"
                                  />
                                )}
                              </div>

                              {/* Real Sign/Notice Image or Text Notice Box (light paper plate keeps scanned signs crisp in Dark mode) */}
                              {group.media_url && (
                                <div className="mt-4 flex justify-center">
                                  <div className="p-3 rounded-lg bg-[#FDFBF7] border border-hairline-strong inline-flex">
                                    <img
                                      src={group.media_url}
                                      alt={`Hình minh họa câu ${q.question_number}`}
                                      className="max-h-40 w-auto object-contain rounded"
                                    />
                                  </div>
                                </div>
                              )}

                              {group.notice_box && (
                                <div className="mt-4 flex justify-center">
                                  <div className="w-full max-w-sm rounded-lg border border-ink/70 bg-paper-card overflow-hidden">
                                    <div className="bg-ink text-paper-card text-center py-1.5 font-mono text-xs">
                                      {group.notice_box.title}
                                    </div>
                                    <div className="p-4 text-center text-sm font-medium text-ink whitespace-pre-line leading-relaxed">
                                      {group.notice_box.body}
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Options */}
                              {isRemovedPhrases ? (
                                <div className="mt-3 flex items-center gap-2">
                                  {OPTION_KEYS.map((opt) => {
                                    const isPicked = selected === opt;
                                    const isRightOpt = isSubmitted && q.correct_answer === opt;
                                    const isWrongPicked = isSubmitted && isPicked && !isRightOpt;
                                    const usedElsewhere =
                                      !isSubmitted &&
                                      (usedLettersMap[opt] || []).some(
                                        (n) => n !== q.question_number
                                      );

                                    let cls =
                                      'border-hairline-strong bg-paper-card text-ink hover:bg-paper-raised';
                                    if (isRightOpt) {
                                      cls =
                                        'border-semantic-correct bg-semantic-correct text-paper-card';
                                    } else if (isWrongPicked) {
                                      cls =
                                        'border-semantic-wrong bg-semantic-wrong text-paper-card';
                                    } else if (isPicked) {
                                      cls = 'border-accent bg-accent text-accent-fg';
                                    } else if (usedElsewhere) {
                                      cls =
                                        'border-dashed border-hairline-strong bg-paper text-ink-muted hover:text-ink';
                                    }

                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        disabled={isSubmitted}
                                        onClick={() => selectOption(q.question_number, opt)}
                                        className={`flex-1 h-9 rounded-lg border font-mono text-sm font-medium transition-colors duration-150 ${cls}`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                q.options && (
                                  <div
                                    className={`mt-3 grid gap-2 ${
                                      section.section_type === 'pronunciation' ||
                                      section.section_type === 'stress' ||
                                      section.section_type === 'short_cloze' ||
                                      section.section_type === 'long_cloze'
                                        ? 'sm:grid-cols-2'
                                        : 'grid-cols-1'
                                    }`}
                                  >
                                    {OPTION_KEYS.map((opt) => {
                                      const isPicked = selected === opt;
                                      const isRightOpt = isSubmitted && q.correct_answer === opt;
                                      const isWrongPicked = isSubmitted && isPicked && !isRightOpt;

                                      let cardCls =
                                        'border-hairline bg-paper hover:bg-paper-raised text-ink';
                                      let bubbleCls =
                                        'border border-hairline-strong text-ink-secondary bg-paper-card';

                                      if (isRightOpt) {
                                        cardCls =
                                          'border-semantic-correct/50 bg-semantic-correct-soft text-ink font-medium';
                                        bubbleCls =
                                          'border-semantic-correct bg-semantic-correct text-paper-card';
                                      } else if (isWrongPicked) {
                                        cardCls =
                                          'border-semantic-wrong/45 bg-semantic-wrong-soft text-ink';
                                        bubbleCls =
                                          'border-semantic-wrong bg-semantic-wrong text-paper-card';
                                      } else if (isPicked) {
                                        cardCls =
                                          'border-accent/50 bg-accent-soft text-ink font-medium';
                                        bubbleCls = 'border-accent bg-accent text-accent-fg';
                                      }

                                      return (
                                        <button
                                          key={opt}
                                          type="button"
                                          disabled={isSubmitted}
                                          onClick={() => selectOption(q.question_number, opt)}
                                          className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-sm transition-colors duration-150 ${cardCls}`}
                                        >
                                          <span
                                            className={`w-6 h-6 rounded-full font-mono text-xs flex items-center justify-center shrink-0 mt-0.5 ${bubbleCls}`}
                                          >
                                            {opt}
                                          </span>
                                          <span
                                            className="rich-exam-text leading-snug pt-0.5"
                                            dangerouslySetInnerHTML={{ __html: q.options![opt] }}
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                )
                              )}

                              {/* Review Explanation */}
                              {isSubmitted && (
                                <div className="mt-3 pt-3 border-t border-hairline text-xs text-ink-secondary leading-relaxed">
                                  <div className="flex flex-wrap items-center gap-3 font-mono mb-1">
                                    <span className="text-ink font-medium">
                                      Đáp án đúng: {q.correct_answer}
                                    </span>
                                    {isWrong && (
                                      <span className="text-semantic-wrong">
                                        Bạn chọn: {selected || 'Bỏ trống'}
                                      </span>
                                    )}
                                  </div>
                                  <p>{q.explanation}</p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Right: Sticky OMR Answer Sheet Palette */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold text-ink">Phiếu tô đáp án</h3>
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums">
              {answeredCount}/{attempt.total_questions}
            </span>
          </div>

          <div className="grid grid-cols-8 lg:grid-cols-5 gap-2">
            {allQuestions.map((q) => {
              const sel = answers[String(q.question_number)];
              const isFlag = Boolean(flagged[q.question_number]);
              let cls = 'bg-paper text-ink-secondary border-hairline hover:border-accent/50';

              if (isSubmitted) {
                cls =
                  sel === q.correct_answer
                    ? 'bg-semantic-correct text-white border-semantic-correct'
                    : 'bg-semantic-wrong text-white border-semantic-wrong';
              } else if (sel) {
                cls = 'bg-accent text-accent-fg border-accent';
              }

              return (
                <button
                  key={q.question_number}
                  type="button"
                  onClick={() => scrollToQuestion(q.question_number)}
                  className={`relative h-9 rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors duration-150 ${cls}`}
                >
                  {String(q.question_number).padStart(2, '0')}
                  {isFlag && !isSubmitted && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-semantic-flag" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-hairline space-y-2 text-xs text-ink-muted">
            {isSubmitted ? (
              <div className="flex items-center justify-between font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-semantic-correct" />
                  Đúng {attempt.correct_count}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-semantic-wrong" />
                  Sai {attempt.total_questions - attempt.correct_count}
                </span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-accent" />
                    Đã chọn {answeredCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-paper border border-hairline-strong" />
                    Còn {unansweredCount}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-semantic-flag" />
                  Xem lại {Object.values(flagged).filter(Boolean).length}
                </div>
              </>
            )}
          </div>

          {!isSubmitted && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirmModal(true)}
              className="mt-4 w-full h-11 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
            >
              Nộp bài & xem điểm ngay
            </button>
          )}
        </aside>
      </div>

      {/* Confirm Exit Modal — rendered via Portal, saves exact answers + remaining timer */}
      {showExitModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget && !exiting) setShowExitModal(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-exit-title"
              className="bg-paper-card rounded-3xl max-w-md w-full p-6 shadow-float border border-hairline-strong"
            >
              <h3 id="confirm-exit-title" className="font-display text-lg font-bold text-ink">
                Tạm dừng và thoát bài làm?
              </h3>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                Bạn đã chọn{' '}
                <span className="font-mono font-bold text-ink tabular-nums">
                  {answeredCount}/{attempt.total_questions}
                </span>{' '}
                câu và còn lại{' '}
                <span className="font-mono font-bold text-accent tabular-nums">
                  {formatTimer(remaining)}
                </span>
                . Toàn bộ đáp án và mốc thời gian hiện tại sẽ được lưu vào mục{' '}
                <span className="font-bold text-ink">Bài đang làm dở</span> để bạn quay lại làm tiếp bất cứ lúc nào.
              </p>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={exiting}
                  onClick={() => setShowExitModal(false)}
                  className="h-10 px-4 rounded-xl border border-hairline-strong bg-paper hover:bg-paper-raised text-ink text-sm font-semibold transition-colors duration-150 disabled:opacity-60"
                >
                  Ở lại làm tiếp
                </button>
                <button
                  type="button"
                  disabled={exiting}
                  onClick={handleConfirmExit}
                  className="h-10 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold transition-colors duration-150 disabled:opacity-60"
                >
                  {exiting ? 'Đang lưu tiến độ...' : 'Lưu & thoát'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Confirm Submit Modal — rendered via Portal directly on document.body so it ALWAYS centers in viewport */}
      {showConfirmModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowConfirmModal(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-submit-title"
              className="bg-paper-card rounded-3xl max-w-md w-full p-6 shadow-float border border-hairline-strong"
            >
              <h3 id="confirm-submit-title" className="font-display text-lg font-bold text-ink">
                Nộp bài và xem điểm ngay?
              </h3>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                Bạn đã chọn đáp án cho{' '}
                <span className="font-mono font-bold text-ink tabular-nums">
                  {answeredCount}/{attempt.total_questions}
                </span>{' '}
                câu hỏi.
                {unansweredCount > 0 && (
                  <span className="text-semantic-flag font-semibold">
                    {' '}
                    Hiện còn {unansweredCount} câu chưa trả lời.
                  </span>
                )}
              </p>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="h-10 px-4 rounded-xl border border-hairline-strong bg-paper hover:bg-paper-raised text-ink text-sm font-semibold transition-colors duration-150"
                >
                  Kiểm tra lại
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmSubmit}
                  className="h-10 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold transition-colors duration-150"
                >
                  {submitting ? 'Đang chấm...' : 'Nộp bài ngay'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
