import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  FileText,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { InteractiveLessonReader } from './InteractiveLessonReader';
import type {
  InteractiveLesson,
  LessonProgressRecord,
  PoolSummary,
  QuestionGroup,
  SectionType,
  UserEntitlements,
  UserProfile,
} from '../types/exam';

interface ReadingHubViewProps {
  user: UserProfile | null;
  entitlements: UserEntitlements;
  pools: PoolSummary[];
  generating: boolean;
  onStartGroupPractice: (groupId: string) => void;
  onNotify: (msg: string) => void;
}

const READING_SECTIONS: Array<{
  type: SectionType | 'ALL';
  label: string;
  badge: string;
}> = [
  { type: 'ALL', label: 'Tất cả bài đọc', badge: 'Tổng hợp' },
  { type: 'reading_comp', label: 'Đọc hiểu 6 câu (31–36)', badge: 'Đọc hiểu 6 câu' },
  { type: 'removed_phrases', label: 'Điền 4 cụm từ (37–40)', badge: 'Điền cụm 37–40' },
  { type: 'ordering_pair', label: 'Sắp xếp đoạn văn (17–18)', badge: 'Sắp xếp đoạn' },
  { type: 'sign_notice', label: 'Biển báo & Thông báo (29–30)', badge: 'Biển báo' },
];

function stripHtml(html: string | null): string {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export const ReadingHubView: React.FC<ReadingHubViewProps> = ({
  user,
  entitlements,
  pools,
  generating,
  onStartGroupPractice,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'passages' | 'strategies'>('passages');
  const [sectionFilter, setSectionFilter] = useState<SectionType | 'ALL'>('ALL');
  const [doneFilter, setDoneFilter] = useState<'all' | 'todo' | 'done'>('all');

  const [lessons, setLessons] = useState<InteractiveLesson[]>([]);
  const [lessonProgress, setLessonProgress] = useState<Record<string, LessonProgressRecord>>({});
  const [doneGroupIds, setDoneGroupIds] = useState<Set<string>>(new Set());
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const hasAccess = entitlements.has_reading;

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getInteractiveLessons('reading_strategy', user?.id),
      user ? api.getDoneGroupIds(user.id) : Promise.resolve([]),
    ])
      .then(([lRes, doneIds]) => {
        setLessons(lRes.lessons || []);
        setLessonProgress(lRes.progress || {});
        setDoneGroupIds(new Set(doneIds || []));
      })
      .catch((e) => onNotify(e?.message || 'Không tải được dữ liệu Gói Đọc hiểu'))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const allReadingGroups = useMemo(() => {
    const allowed = new Set<SectionType>([
      'reading_comp',
      'removed_phrases',
      'ordering_pair',
      'sign_notice',
    ]);
    const list: QuestionGroup[] = [];
    for (const p of pools) {
      if (!allowed.has(p.section_type)) continue;
      for (const g of p.groups || []) {
        if (g.scope === 'exam_only') continue;
        list.push(g);
      }
    }
    return list;
  }, [pools]);

  const filteredGroups = useMemo(() => {
    return allReadingGroups.filter((g) => {
      if (sectionFilter !== 'ALL' && g.section_type !== sectionFilter) return false;
      const isDone = doneGroupIds.has(g.id);
      if (doneFilter === 'done' && !isDone) return false;
      if (doneFilter === 'todo' && isDone) return false;
      return true;
    });
  }, [allReadingGroups, sectionFilter, doneFilter, doneGroupIds]);

  const doneCount = useMemo(
    () => allReadingGroups.filter((g) => doneGroupIds.has(g.id)).length,
    [allReadingGroups, doneGroupIds]
  );

  const completedStrategies = useMemo(
    () => lessons.filter((l) => lessonProgress[l.id]?.completed).length,
    [lessons, lessonProgress]
  );

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || null,
    [lessons, activeLessonId]
  );

  const handleSaveLessonProgress = async (record: Omit<LessonProgressRecord, 'updated_at'>) => {
    const full: LessonProgressRecord = { ...record, updated_at: new Date().toISOString() };
    setLessonProgress((prev) => ({ ...prev, [record.lesson_id]: full }));
    if (user) {
      await api.saveLessonProgress(user.id, record);
    }
  };

  if (activeLesson) {
    return (
      <InteractiveLessonReader
        lesson={activeLesson}
        initialProgress={lessonProgress[activeLesson.id]}
        isGuest={!user}
        onSaveProgress={handleSaveLessonProgress}
        onBack={() => setActiveLessonId(null)}
      />
    );
  }

  return (
    <div className="space-y-6 animate-enter">
      {/* Header & Progress Banner */}
      <div className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-7 shadow-paper space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-semantic-correct">
              <Compass size={15} />
              <span>GÓI ĐỌC HIỂU CHUYÊN SÂU · /doc-hieu</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink mt-1">
              Chiến thuật Đọc hiểu &amp; Kho bài đọc thực hành
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Nắm chắc phương pháp đọc nhanh không cần dịch hết từng từ và luyện trực tiếp từng bài đọc chuẩn cấu trúc vào 10.
            </p>
          </div>

          {!hasAccess ? (
            <Link
              to="/goi-hoc?pkg=reading"
              className="h-11 px-5 rounded-2xl bg-pop hover:opacity-95 text-white text-sm font-bold inline-flex items-center gap-2 shrink-0 self-start"
            >
              <Crown size={16} />
              <span>Mở khóa trọn bộ Đọc hiểu</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-semantic-correct-soft text-semantic-correct text-xs font-bold self-start">
              <CheckCircle2 size={15} />
              Đã mở khóa toàn bộ gói Đọc hiểu
            </span>
          )}
        </div>

        {/* Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-paper-raised border border-hairline space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-ink">Tiến độ bài Đọc hiểu đã luyện</span>
              <span className="font-mono text-semantic-correct">
                {doneCount} / {allReadingGroups.length} bài
              </span>
            </div>
            <div className="h-2 rounded-full bg-paper-card overflow-hidden">
              <div
                className="h-full bg-semantic-correct rounded-full transition-all"
                style={{
                  width: `${
                    allReadingGroups.length
                      ? Math.round((doneCount / allReadingGroups.length) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-paper-raised border border-hairline space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-ink">Bài học Chiến thuật Đọc hiểu</span>
              <span className="font-mono text-accent">
                {completedStrategies} / {lessons.length} bài hoàn thành
              </span>
            </div>
            <div className="h-2 rounded-full bg-paper-card overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all"
                style={{
                  width: `${
                    lessons.length ? Math.round((completedStrategies / lessons.length) * 100) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('passages')}
          className={`h-11 px-4 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
            subTab === 'passages'
              ? 'bg-accent text-accent-fg shadow-paper'
              : 'bg-paper-card border border-hairline text-ink-secondary hover:text-ink'
          }`}
        >
          <FileText size={16} />
          <span>Kho bài đọc thực hành ({allReadingGroups.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('strategies')}
          className={`h-11 px-4 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
            subTab === 'strategies'
              ? 'bg-semantic-correct text-white shadow-paper'
              : 'bg-paper-card border border-hairline text-ink-secondary hover:text-ink'
          }`}
        >
          <Sparkles size={16} />
          <span>Lý thuyết &amp; Chiến thuật làm bài ({lessons.length})</span>
        </button>
      </div>

      {/* TAB 1: READING STRATEGY LESSONS */}
      {subTab === 'strategies' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="col-span-full p-8 text-center text-sm text-ink-muted">
              Đang tải bài học chiến thuật...
            </div>
          ) : lessons.length === 0 ? (
            <div className="col-span-full p-8 rounded-3xl bg-paper-card border border-hairline text-center text-sm text-ink-muted">
              Chưa có bài chiến thuật đọc hiểu nào.
            </div>
          ) : (
            lessons.map((les) => {
              const unlocked = hasAccess || les.is_free_preview;
              const prog = lessonProgress[les.id];
              const qcCount = les.blocks.filter((b) => b.type === 'quick_check').length;

              return (
                <div
                  key={les.id}
                  className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-paper-raised text-ink-secondary text-xs font-semibold">
                        <Clock size={12} /> {les.estimated_minutes} phút · {qcCount} câu tương tác
                      </span>
                      {prog?.completed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-xs font-bold">
                          <CheckCircle2 size={13} /> Đã hoàn thành
                        </span>
                      ) : unlocked && les.is_free_preview && !hasAccess ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-[11px] font-bold">
                          Học thử miễn phí
                        </span>
                      ) : !unlocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-paper-raised text-ink-muted text-xs font-semibold">
                          <Lock size={12} /> Cần mở gói
                        </span>
                      ) : null}
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-ink">{les.title}</h3>
                    <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                      {les.subtitle}
                    </p>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => setActiveLessonId(les.id)}
                      className="w-full h-11 rounded-2xl bg-semantic-correct hover:opacity-95 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                    >
                      <BookOpen size={15} />
                      <span>{prog?.completed ? 'Xem lại chiến thuật' : 'Đọc bài chiến thuật'}</span>
                    </button>
                  ) : (
                    <Link
                      to="/goi-hoc?pkg=reading"
                      className="w-full h-11 rounded-2xl bg-pop-soft text-pop text-sm font-bold inline-flex items-center justify-center gap-2 border border-pop/25"
                    >
                      <Lock size={15} />
                      <span>Mở khóa gói Đọc hiểu</span>
                    </Link>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: READING PASSAGES FROM BANK */}
      {subTab === 'passages' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {READING_SECTIONS.map((sec) => {
                const active = sectionFilter === sec.type;
                return (
                  <button
                    key={sec.type}
                    type="button"
                    onClick={() => setSectionFilter(sec.type)}
                    className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                      active
                        ? 'bg-ink text-paper-card'
                        : 'bg-paper-card border border-hairline text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex p-1 rounded-xl bg-paper-card border border-hairline self-start">
              {(
                [
                  { k: 'all', l: 'Tất cả' },
                  { k: 'todo', l: 'Chưa làm' },
                  { k: 'done', l: 'Đã làm' },
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setDoneFilter(f.k)}
                  className={`h-7 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    doneFilter === f.k
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </div>

          {/* Passage Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredGroups.map((g) => {
              const unlocked = hasAccess || Boolean(g.is_free_preview);
              const isDone = doneGroupIds.has(g.id);
              const secInfo = READING_SECTIONS.find((s) => s.type === g.section_type);
              const title =
                g.passage_title ||
                g.notice_box?.title ||
                (g.section_type === 'sign_notice'
                  ? `Biển báo / Thông báo — ${g.source_exam}`
                  : `${secInfo?.badge || 'Bài đọc'} — ${g.source_exam}`);
              const snippet = stripHtml(
                g.passage_html || g.notice_box?.body || g.questions[0]?.prompt || ''
              ).slice(0, 140);

              return (
                <div
                  key={g.id}
                  className="rounded-3xl bg-paper-card border border-hairline p-5 shadow-paper flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-[11px] font-bold">
                        {secInfo?.badge} · {g.questions.length} câu
                      </span>

                      <div className="flex items-center gap-1.5">
                        {isDone && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-[11px] font-bold">
                            <CheckCircle2 size={12} /> Đã làm
                          </span>
                        )}
                        {!hasAccess && g.is_free_preview && (
                          <span className="px-2 py-0.5 rounded-full bg-pop-soft text-pop text-[11px] font-bold">
                            Miễn phí
                          </span>
                        )}
                        {!unlocked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-paper-raised text-ink-muted text-[11px] font-semibold">
                            <Lock size={11} /> Khóa
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="font-display text-base font-extrabold text-ink leading-snug">
                      {title}
                    </h3>
                    <div className="text-[11px] font-mono text-ink-muted">{g.source_exam}</div>
                    {snippet && (
                      <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                        {snippet}...
                      </p>
                    )}
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => onStartGroupPractice(g.id)}
                      className="w-full h-10 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Play size={14} />
                      <span>{isDone ? 'Làm lại bài đọc này' : 'Làm bài đọc ngay'}</span>
                      <ArrowRight size={14} />
                    </button>
                  ) : (
                    <Link
                      to="/goi-hoc?pkg=reading"
                      className="w-full h-10 rounded-2xl bg-paper-raised hover:bg-pop-soft text-ink-secondary hover:text-pop text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Lock size={13} />
                      <span>Mở khóa gói Đọc hiểu để làm bài này</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
