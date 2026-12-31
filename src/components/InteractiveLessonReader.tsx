import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  InteractiveLesson,
  LessonProgressRecord,
  OptionKey,
} from '../types/exam';

interface InteractiveLessonReaderProps {
  lesson: InteractiveLesson;
  initialProgress?: LessonProgressRecord;
  isGuest?: boolean;
  onSaveProgress: (record: Omit<LessonProgressRecord, 'updated_at'>) => Promise<void>;
  onBack: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export const InteractiveLessonReader: React.FC<InteractiveLessonReaderProps> = ({
  lesson,
  initialProgress,
  isGuest = false,
  onSaveProgress,
  onBack,
}) => {
  const [checkedAnswers, setCheckedAnswers] = useState<Record<string, OptionKey>>(
    initialProgress?.checked_answers || {}
  );
  const [completed, setCompleted] = useState<boolean>(Boolean(initialProgress?.completed));
  const [saving, setSaving] = useState(false);

  const quickChecks = useMemo(
    () => lesson.blocks.filter((b) => b.type === 'quick_check'),
    [lesson.blocks]
  );

  const computeStats = (ans: Record<string, OptionKey>) => {
    let correct = 0;
    for (const qc of quickChecks) {
      if (qc.type === 'quick_check' && ans[qc.id] === qc.correct_answer) {
        correct += 1;
      }
    }
    return { correct, total: quickChecks.length };
  };

  const persist = async (nextAnswers: Record<string, OptionKey>, nextCompleted: boolean) => {
    const { correct, total } = computeStats(nextAnswers);
    setSaving(true);
    try {
      await onSaveProgress({
        lesson_id: lesson.id,
        category: lesson.category,
        completed: nextCompleted,
        checked_answers: nextAnswers,
        correct_checks: correct,
        total_checks: total,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSelectQuickCheck = async (qcId: string, option: OptionKey) => {
    const nextAnswers = { ...checkedAnswers, [qcId]: option };
    setCheckedAnswers(nextAnswers);
    const allAnswered = quickChecks.every((b) => b.type === 'quick_check' && Boolean(nextAnswers[b.id]));
    const nextCompleted = completed || allAnswered;
    if (nextCompleted !== completed) setCompleted(nextCompleted);
    await persist(nextAnswers, nextCompleted);
  };

  const handleToggleCompleted = async () => {
    const next = !completed;
    setCompleted(next);
    await persist(checkedAnswers, next);
  };

  const stats = computeStats(checkedAnswers);
  const answeredChecks = Object.keys(checkedAnswers).length;

  return (
    <div className="space-y-6 animate-enter max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-4 rounded-xl bg-paper-card border border-hairline text-sm font-semibold text-ink-secondary hover:text-ink hover:bg-paper-raised inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Quay lại danh sách bài</span>
        </button>

        <div className="flex items-center gap-2">
          {saving && <span className="text-xs text-ink-muted">Đang lưu tiến độ...</span>}
          <button
            type="button"
            onClick={handleToggleCompleted}
            className={`h-10 px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              completed
                ? 'bg-semantic-correct text-white'
                : 'bg-paper-card border border-hairline text-ink hover:border-semantic-correct hover:text-semantic-correct'
            }`}
          >
            <CheckCircle2 size={16} />
            <span>{completed ? 'Đã hoàn thành bài' : 'Đánh dấu hoàn thành'}</span>
          </button>
        </div>
      </div>

      {/* Article Header */}
      <div className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-8 shadow-paper space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft text-accent font-bold">
            <BookOpen size={13} />
            {lesson.category === 'grammar' ? 'Ngữ pháp tương tác' : 'Chiến thuật Đọc hiểu'}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-paper-raised text-ink-secondary font-medium">
            <Clock size={13} />
            Khoảng {lesson.estimated_minutes} phút
          </span>
          {stats.total > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pop-soft text-pop font-bold font-mono">
              <Sparkles size={13} />
              Tương tác: {stats.correct}/{stats.total} câu đúng
            </span>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink leading-snug">
          {lesson.title}
        </h1>
        {lesson.subtitle && (
          <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">{lesson.subtitle}</p>
        )}
        {isGuest && (
          <div className="text-xs text-ink-muted bg-paper-raised px-3.5 py-2 rounded-xl">
            Bạn đang xem thử ở chế độ khách — hãy đăng nhập để hệ thống lưu lại kết quả tương tác và tiến độ hoàn thành bài học nhé!
          </div>
        )}
      </div>

      {/* Blocks Stream */}
      <div className="space-y-5">
        {lesson.blocks.map((block, idx) => {
          if (block.type === 'theory') {
            return (
              <section
                key={idx}
                className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-7 shadow-paper space-y-3"
              >
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink">
                  {block.heading}
                </h2>
                <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed whitespace-pre-line">
                  {block.body}
                </p>
                {block.bullets && block.bullets.length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {block.bullets.map((b, bIdx) => (
                      <li
                        key={bIdx}
                        className="flex items-start gap-2.5 text-sm sm:text-[15px] text-ink"
                      >
                        <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-2" />
                        <span className="leading-relaxed">{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          }

          if (block.type === 'formula') {
            return (
              <section
                key={idx}
                className="rounded-3xl bg-accent-soft/60 border border-accent/25 p-6 sm:p-7 space-y-4"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-accent">
                  Công thức trọng tâm · {block.title}
                </div>
                <div className="p-4 rounded-2xl bg-paper-card border border-accent/20 font-mono text-sm sm:text-base font-bold text-ink overflow-x-auto whitespace-pre-line leading-relaxed">
                  {block.formula}
                </div>
                {block.note && (
                  <div className="text-xs sm:text-sm font-medium text-ink-secondary">
                    <strong className="text-pop">Lưu ý:</strong> {block.note}
                  </div>
                )}
                {block.examples && block.examples.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {block.examples.map((ex, eIdx) => (
                      <div
                        key={eIdx}
                        className="p-3.5 rounded-2xl bg-paper-card/90 border border-hairline text-sm"
                      >
                        <div className="font-semibold text-ink">{ex.en}</div>
                        <div className="text-xs text-ink-secondary mt-0.5">→ {ex.vi}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          }

          if (block.type === 'comparison') {
            return (
              <section
                key={idx}
                className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-7 shadow-paper space-y-4"
              >
                <h2 className="font-display text-lg font-extrabold text-ink">{block.title}</h2>
                <div className="overflow-x-auto rounded-2xl border border-hairline">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-paper-raised">
                      <tr>
                        <th className="p-3.5 font-bold text-ink border-r border-hairline w-1/2">
                          {block.columns[0]}
                        </th>
                        <th className="p-3.5 font-bold text-ink w-1/2">{block.columns[1]}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {block.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="align-top">
                          <td className="p-3.5 text-ink-secondary border-r border-hairline leading-relaxed whitespace-pre-line">
                            {row[0]}
                          </td>
                          <td className="p-3.5 text-ink-secondary leading-relaxed whitespace-pre-line">
                            {row[1]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          }

          if (block.type === 'tip') {
            return (
              <section
                key={idx}
                className="rounded-3xl bg-semantic-flag-soft border border-semantic-flag/30 p-5 sm:p-6 flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-2xl bg-semantic-flag/15 text-semantic-flag flex items-center justify-center shrink-0">
                  <Lightbulb size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-extrabold text-ink">{block.title}</h3>
                  <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                    {block.content}
                  </p>
                </div>
              </section>
            );
          }

          if (block.type === 'quick_check') {
            const picked = checkedAnswers[block.id];
            const isAnswered = Boolean(picked);
            const isRight = picked === block.correct_answer;

            return (
              <section
                key={block.id || idx}
                className="rounded-3xl bg-paper-card border-2 border-accent/25 p-6 sm:p-7 shadow-paper space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent">
                    <HelpCircle size={15} />
                    CÂU HỎI TƯƠNG TÁC NHANH
                  </span>
                  {isAnswered && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        isRight
                          ? 'bg-semantic-correct-soft text-semantic-correct'
                          : 'bg-semantic-wrong-soft text-semantic-wrong'
                      }`}
                    >
                      {isRight ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                      {isRight ? 'Chính xác!' : `Đáp án đúng: ${block.correct_answer}`}
                    </span>
                  )}
                </div>

                <p className="text-base font-bold text-ink leading-relaxed">{block.question}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {OPTION_KEYS.map((key) => {
                    const text = block.options[key];
                    const selected = picked === key;
                    const correctOpt = key === block.correct_answer;

                    let style =
                      'bg-paper-raised border-hairline text-ink hover:border-accent hover:bg-accent-soft/40';
                    if (isAnswered) {
                      if (correctOpt) {
                        style =
                          'bg-semantic-correct-soft border-semantic-correct text-semantic-correct font-semibold';
                      } else if (selected && !correctOpt) {
                        style =
                          'bg-semantic-wrong-soft border-semantic-wrong text-semantic-wrong';
                      } else {
                        style = 'bg-paper-raised/50 border-hairline text-ink-muted opacity-75';
                      }
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelectQuickCheck(block.id, key)}
                        className={`p-3.5 rounded-2xl border text-left text-sm flex items-start gap-2.5 transition-all ${style}`}
                      >
                        <span className="w-6 h-6 rounded-lg bg-paper-card/80 border border-hairline font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {key}
                        </span>
                        <span className="leading-snug">{text}</span>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="p-4 rounded-2xl bg-paper-raised border border-hairline text-sm text-ink-secondary leading-relaxed">
                    <strong className="text-ink">Giải thích:</strong> {block.explanation}
                  </div>
                )}
              </section>
            );
          }

          return null;
        })}
      </div>

      {/* Completion Footer */}
      <div className="rounded-3xl bg-paper-card border border-hairline p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-paper">
        <div>
          <div className="text-sm font-bold text-ink">
            {completed
              ? 'Tuyệt vời! Bạn đã hoàn thành chuyên đề này.'
              : `Bạn đã trả lời ${answeredChecks}/${stats.total} câu tương tác trong bài.`}
          </div>
          <div className="text-xs text-ink-secondary mt-0.5">
            Kết quả được tự động ghi nhận vào bảng tiến độ học tập của bạn.
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleCompleted}
            className={`h-11 px-5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 ${
              completed
                ? 'bg-semantic-correct-soft text-semantic-correct'
                : 'bg-accent hover:bg-accent-hover text-accent-fg'
            }`}
          >
            <CheckCircle2 size={16} />
            <span>{completed ? 'Đã hoàn thành' : 'Hoàn thành bài học'}</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="h-11 px-4 rounded-2xl bg-paper-raised hover:bg-paper-hover text-ink text-sm font-semibold"
          >
            Về danh sách
          </button>
        </div>
      </div>
    </div>
  );
};
