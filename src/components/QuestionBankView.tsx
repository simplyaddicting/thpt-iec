import React, { useState } from 'react';
import { Play, Trash2, Upload } from 'lucide-react';
import type { OptionKey, PoolSummary, SectionType } from '../types/exam';

interface QuestionBankViewProps {
  pools: PoolSummary[];
  totalGroups: number;
  totalQuestions: number;
  sources: string[];
  isAdmin: boolean;
  onPracticeSection: (sectionType: SectionType) => void;
  onDeleteGroup: (groupId: string) => void;
  onGoUpload: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  pools,
  totalGroups,
  totalQuestions,
  sources,
  isAdmin,
  onPracticeSection,
  onDeleteGroup,
  onGoUpload,
}) => {
  const [selectedSection, setSelectedSection] = useState<SectionType>('pronunciation');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState<number>(40);

  const activePool = pools.find((p) => p.section_type === selectedSection) || pools[0];
  const filteredGroups = activePool
    ? activePool.groups.filter((g) => sourceFilter === 'ALL' || g.source_exam === sourceFilter)
    : [];
  const visibleGroups = filteredGroups.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredGroups.length - visibleGroups.length);

  return (
    <div className="space-y-6 animate-enter">
      {/* Clean Open Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <div className="font-mono text-xs text-ink-muted tabular-nums">
            {totalGroups} nhóm · {totalQuestions} câu hỏi · {sources.length} đề gốc
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Kho 11 dạng bài chuẩn hóa
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Tra cứu câu hỏi, đáp án và lời giải theo từng dạng hoặc bấm luyện riêng.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onGoUpload}
            className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center gap-2 shadow-paper transition-colors duration-150 self-start sm:self-center shrink-0"
          >
            <Upload size={15} strokeWidth={1.85} />
            <span>Nhập đề mới</span>
          </button>
        )}
      </header>

      {/* Two-Column Archive Browser */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: 11 Pool Index */}
        <div className="lg:col-span-4 bg-paper-card rounded-2xl border border-hairline p-3">
          <div className="px-3 py-2 text-xs font-medium text-ink-muted border-b border-hairline">
            Chọn dạng bài
          </div>
          <div className="pt-2 space-y-1">
            {pools.map((pool) => {
              const isActive = pool.section_type === activePool?.section_type;
              return (
                <button
                  key={pool.section_type}
                  type="button"
                  onClick={() => {
                    setSelectedSection(pool.section_type);
                    setVisibleCount(40);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors duration-150 ${
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-secondary hover:bg-paper-raised/70 hover:text-ink'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs text-ink-muted tabular-nums w-5 shrink-0">
                        {String(pool.part_number).padStart(2, '0')}
                      </span>
                      <span className={`text-sm truncate ${isActive ? 'font-semibold text-ink' : 'font-medium'}`}>
                        {pool.title_vi}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                      {pool.question_count}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Pool Inspector */}
        {activePool && (
          <section className="lg:col-span-8 bg-paper-card rounded-2xl border border-hairline p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-hairline">
              <div>
                <div className="font-mono text-xs font-semibold text-accent tabular-nums">
                  Kho {String(activePool.part_number).padStart(2, '0')} · Bốc{' '}
                  {activePool.blueprint_groups} nhóm ({activePool.blueprint_questions} câu) mỗi đề
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-ink">{activePool.title_vi}</h2>
                {Object.keys(activePool.sub_counts).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs text-ink-secondary">
                    {Object.entries(activePool.sub_counts).map(([sub, cnt]) => (
                      <span
                        key={sub}
                        className="px-2.5 py-0.5 rounded-full bg-paper-raised border border-hairline"
                      >
                        {sub}: {cnt}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={sourceFilter}
                  onChange={(e) => {
                    setSourceFilter(e.target.value);
                    setVisibleCount(40);
                  }}
                  className="h-10 px-3.5 rounded-xl border border-hairline-strong text-xs font-semibold text-ink bg-paper"
                >
                  <option value="ALL">Tất cả nguồn ({activePool.group_count})</option>
                  {sources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onPracticeSection(activePool.section_type)}
                  className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center gap-1.5 shadow-paper transition-colors duration-150"
                >
                  <Play size={14} strokeWidth={2} />
                  <span>Luyện ngay dạng này</span>
                </button>
              </div>
            </div>

            {/* Groups List */}
            <div className="space-y-4">
              {filteredGroups.length === 0 && (
                <div className="py-10 text-center rounded-xl border border-dashed border-hairline-strong space-y-2">
                  <p className="text-sm text-ink-secondary">
                    Không có câu hỏi nào thuộc nguồn "{sourceFilter}" trong dạng bài này.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSourceFilter('ALL')}
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Hiển thị tất cả nguồn
                  </button>
                </div>
              )}
              {visibleGroups.map((g) => (
                <article
                  key={g.id}
                  className="rounded-xl border border-hairline bg-paper p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="font-mono text-ink font-medium">{g.id}</span>
                      <span className="text-ink-muted">·</span>
                      <span className="text-ink-secondary">{g.source_exam}</span>
                      {g.sub_type && (
                        <>
                          <span className="text-ink-muted">·</span>
                          <span className="font-mono text-accent">{g.sub_type}</span>
                        </>
                      )}
                      <span className="text-ink-muted">·</span>
                      <span className="font-mono text-ink-muted tabular-nums">
                        {g.questions.length} câu
                      </span>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteGroup(g.id)}
                        title="Xóa nhóm khỏi kho"
                        className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft transition-colors duration-150"
                      >
                        <Trash2 size={16} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>

                  {g.media_url && (
                    <img
                      src={g.media_url}
                      alt={g.id}
                      className="h-28 w-auto object-contain rounded-lg border border-hairline-strong bg-white p-2"
                    />
                  )}

                  {g.notice_box && (
                    <div className="max-w-xs rounded-lg border border-ink/70 bg-paper-card p-3 text-center">
                      <div className="font-mono text-xs text-ink-muted">{g.notice_box.title}</div>
                      <div className="text-xs font-medium text-ink whitespace-pre-line mt-1">
                        {g.notice_box.body}
                      </div>
                    </div>
                  )}

                  {g.passage_html && (
                    <div className="p-3.5 rounded-lg bg-paper-card border border-hairline text-xs text-ink leading-relaxed max-h-48 overflow-y-auto">
                      {g.passage_title && (
                        <div className="font-medium text-ink mb-1.5">{g.passage_title}</div>
                      )}
                      <div
                        className="rich-exam-text exam-passage"
                        dangerouslySetInnerHTML={{ __html: g.passage_html }}
                      />
                    </div>
                  )}

                  {g.shared_options && (
                    <div className="grid sm:grid-cols-2 gap-1.5 text-xs bg-paper-card p-3 rounded-lg border border-hairline">
                      {OPTION_KEYS.map((k) => (
                        <div key={k} className="text-ink-secondary">
                          <span className="font-mono font-medium text-accent">{k}.</span>{' '}
                          {g.shared_options![k]}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    {g.questions.map((q) => (
                      <div
                        key={q.id}
                        className="bg-paper-card rounded-lg border border-hairline p-3 text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className="rich-exam-text font-medium text-ink whitespace-pre-line leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: q.prompt }}
                          />
                          <span className="font-mono text-semantic-correct font-medium shrink-0">
                            Đáp án {q.correct_answer}
                          </span>
                        </div>
                        {q.options && (
                          <div className="grid sm:grid-cols-2 gap-1 text-ink-secondary">
                            {OPTION_KEYS.map((k) => (
                              <div
                                key={k}
                                className={`rich-exam-text ${
                                  k === q.correct_answer ? 'text-semantic-correct font-medium' : ''
                                }`}
                              >
                                <span className="font-mono">{k}.</span>{' '}
                                <span dangerouslySetInnerHTML={{ __html: q.options![k] }} />
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="text-ink-muted pt-1.5 border-t border-hairline leading-relaxed">
                          {q.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              ))}

              {remainingCount > 0 && (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 60)}
                    className="h-10 px-5 rounded-xl bg-paper-raised hover:bg-paper-hover border border-hairline-strong text-xs font-semibold text-ink transition-colors"
                  >
                    Xem thêm {Math.min(60, remainingCount)} nhóm (đang hiện {visibleGroups.length}/{filteredGroups.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredGroups.length)}
                    className="h-10 px-4 rounded-xl text-xs font-semibold text-accent hover:underline"
                  >
                    Hiện tất cả ({filteredGroups.length})
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
