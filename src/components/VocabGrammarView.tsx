import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dumbbell,
  Layers,
  Lock,
  RotateCw,
  Shuffle,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { InteractiveLessonReader } from './InteractiveLessonReader';
import type {
  InteractiveLesson,
  LessonProgressRecord,
  PoolSummary,
  SectionType,
  StudyTrackId,
  UserEntitlements,
  UserProfile,
  VocabCard,
  VocabDeck,
  VocabMasteryStatus,
} from '../types/exam';

interface VocabGrammarViewProps {
  user: UserProfile | null;
  entitlements: UserEntitlements;
  pools: PoolSummary[];
  generating: boolean;
  onStartTrackPractice: (trackId: StudyTrackId) => void;
  onStartSectionPractice: (sectionType: SectionType) => void;
  onNotify: (msg: string) => void;
}

type SubTab = 'vocab' | 'grammar' | 'practice';

function speakWord(text: string, lang: 'en-GB' | 'en-US') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore browser TTS error
  }
}

export const VocabGrammarView: React.FC<VocabGrammarViewProps> = ({
  user,
  entitlements,
  pools,
  generating,
  onStartTrackPractice,
  onStartSectionPractice,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('vocab');
  const [decks, setDecks] = useState<VocabDeck[]>([]);
  const [vocabProgress, setVocabProgress] = useState<
    Record<string, Record<string, VocabMasteryStatus>>
  >({});
  const [lessons, setLessons] = useState<InteractiveLesson[]>([]);
  const [lessonProgress, setLessonProgress] = useState<Record<string, LessonProgressRecord>>({});
  const [loading, setLoading] = useState(true);

  // Active flashcard deck state
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [deckMode, setDeckMode] = useState<'flashcard' | 'quiz'>('flashcard');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  // Active grammar lesson
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

  const hasAccess = entitlements.has_vocab_grammar;

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getVocabDecks(user?.id),
      api.getInteractiveLessons('grammar', user?.id),
    ])
      .then(([vRes, lRes]) => {
        setDecks(vRes.decks || []);
        setVocabProgress(vRes.progress || {});
        setLessons(lRes.lessons || []);
        setLessonProgress(lRes.progress || {});
      })
      .catch((e) => onNotify(e?.message || 'Không tải được dữ liệu Từ vựng & Ngữ pháp'))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || null,
    [decks, activeDeckId]
  );

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || null,
    [lessons, activeLessonId]
  );

  // Overall progress metrics
  const totalVocabCards = useMemo(
    () => decks.reduce((s, d) => s + d.cards.length, 0),
    [decks]
  );
  const masteredVocabCards = useMemo(() => {
    let count = 0;
    for (const deck of decks) {
      const p = vocabProgress[deck.id] || {};
      for (const c of deck.cards) {
        if (p[c.id] === 'mastered') count += 1;
      }
    }
    return count;
  }, [decks, vocabProgress]);

  const completedGrammarLessons = useMemo(
    () => lessons.filter((l) => lessonProgress[l.id]?.completed).length,
    [lessons, lessonProgress]
  );

  // Quiz options generator for current quiz card
  const quizQuestion = useMemo(() => {
    if (!activeDeck || activeDeck.cards.length === 0) return null;
    const card = activeDeck.cards[quizIndex % activeDeck.cards.length];
    const distractors = activeDeck.cards
      .filter((c) => c.id !== card.id)
      .sort((a, b) => a.id.localeCompare(b.id) * ((quizIndex % 2 === 0 ? 1 : -1)))
      .slice(0, 3);
    const options: VocabCard[] = [card, ...distractors].sort((a, b) =>
      `${quizIndex}-${a.word}`.localeCompare(`${quizIndex}-${b.word}`)
    );
    return { card, options };
  }, [activeDeck, quizIndex]);

  const handleRateCard = async (status: VocabMasteryStatus) => {
    if (!activeDeck) return;
    const card = activeDeck.cards[cardIndex];
    if (!card) return;

    setVocabProgress((prev) => ({
      ...prev,
      [activeDeck.id]: {
        ...(prev[activeDeck.id] || {}),
        [card.id]: status,
      },
    }));

    if (user) {
      api.saveVocabProgress(user.id, activeDeck.id, card.id, status).catch(console.error);
    }

    setFlipped(false);
    if (cardIndex < activeDeck.cards.length - 1) {
      setCardIndex((i) => i + 1);
    } else {
      onNotify('Chúc mừng! Bạn đã đi hết bộ thẻ này.');
    }
  };

  const handleQuizAnswer = (chosenCard: VocabCard) => {
    if (!activeDeck || !quizQuestion || quizPicked) return;
    setQuizPicked(chosenCard.id);
    const correct = chosenCard.id === quizQuestion.card.id;
    if (correct) setQuizScore((s) => s + 1);

    const nextStatus: VocabMasteryStatus = correct ? 'mastered' : 'learning';
    setVocabProgress((prev) => ({
      ...prev,
      [activeDeck.id]: {
        ...(prev[activeDeck.id] || {}),
        [quizQuestion.card.id]: nextStatus,
      },
    }));
    if (user) {
      api
        .saveVocabProgress(user.id, activeDeck.id, quizQuestion.card.id, nextStatus)
        .catch(console.error);
    }
  };

  const handleSaveLessonProgress = async (record: Omit<LessonProgressRecord, 'updated_at'>) => {
    const full: LessonProgressRecord = { ...record, updated_at: new Date().toISOString() };
    setLessonProgress((prev) => ({ ...prev, [record.lesson_id]: full }));
    if (user) {
      await api.saveLessonProgress(user.id, record);
    }
  };

  // Render active grammar interactive lesson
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

  // Render active Flashcard / Quiz studio
  if (activeDeck) {
    const deckProg = vocabProgress[activeDeck.id] || {};
    const masteredInDeck = activeDeck.cards.filter((c) => deckProg[c.id] === 'mastered').length;
    const currentCard = activeDeck.cards[cardIndex];
    const currentStatus = currentCard ? deckProg[currentCard.id] || 'new' : 'new';

    return (
      <div className="space-y-6 animate-enter max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveDeckId(null);
              setFlipped(false);
              setCardIndex(0);
            }}
            className="h-10 px-4 rounded-xl bg-paper-card border border-hairline text-sm font-semibold text-ink-secondary hover:text-ink inline-flex items-center gap-2"
          >
            <ArrowLeft size={16} />
            <span>Tất cả chủ đề từ vựng</span>
          </button>

          <div className="inline-flex p-1 rounded-2xl bg-paper-card border border-hairline">
            <button
              type="button"
              onClick={() => {
                setDeckMode('flashcard');
                setFlipped(false);
              }}
              className={`h-8 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                deckMode === 'flashcard'
                  ? 'bg-accent text-accent-fg'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Thẻ lật Flashcard
            </button>
            <button
              type="button"
              onClick={() => {
                setDeckMode('quiz');
                setQuizIndex(0);
                setQuizPicked(null);
                setQuizScore(0);
              }}
              className={`h-8 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                deckMode === 'quiz'
                  ? 'bg-pop text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Trắc nghiệm 4 đáp án
            </button>
          </div>
        </div>

        {/* Deck Header & Progress */}
        <div className="rounded-3xl bg-paper-card border border-hairline p-5 shadow-paper space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">{activeDeck.title}</h2>
              <p className="text-xs text-ink-secondary mt-0.5">{activeDeck.description}</p>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-semantic-correct-soft text-semantic-correct">
              Đã thuộc {masteredInDeck}/{activeDeck.cards.length} từ
            </span>
          </div>
          <div className="h-2 rounded-full bg-paper-raised overflow-hidden">
            <div
              className="h-full bg-semantic-correct rounded-full transition-all duration-300"
              style={{
                width: `${
                  activeDeck.cards.length
                    ? Math.round((masteredInDeck / activeDeck.cards.length) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* FLASHCARD MODE (3D Perspective Flip) */}
        {deckMode === 'flashcard' && currentCard && (
          <div className="space-y-4">
            <div key={currentCard.id} className="fc-scene fc-swap">
              <div
                onClick={() => setFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                aria-pressed={flipped}
                aria-label={flipped ? 'Lật lại mặt trước thẻ từ vựng' : 'Lật xem nghĩa mặt sau thẻ từ vựng'}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((f) => !f);
                  }
                }}
                data-flipped={flipped ? 'true' : 'false'}
                className="fc-card cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-3xl"
              >
                {/* FRONT FACE */}
                <div
                  className={`fc-face fc-face-front rounded-3xl bg-paper-card border-2 border-hairline hover:border-accent/40 p-7 sm:p-10 shadow-float min-h-[340px] flex flex-col justify-between transition-colors ${
                    flipped ? 'pointer-events-none' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-ink-muted">
                      THẺ {cardIndex + 1} / {activeDeck.cards.length}
                    </span>
                    <div className="flex items-center gap-2">
                      {currentStatus === 'mastered' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-[11px] font-bold">
                          Đã thuộc
                        </span>
                      )}
                      {currentStatus === 'learning' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-semantic-flag-soft text-semantic-flag text-[11px] font-bold">
                          Đang ôn
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                        <RotateCw size={13} />
                        Bấm để lật xem nghĩa
                      </span>
                    </div>
                  </div>

                  <div className="py-8 text-center space-y-4">
                    <span className="inline-block px-3 py-0.5 rounded-full bg-accent-soft text-accent font-mono text-xs font-bold">
                      {currentCard.part_of_speech}
                    </span>
                    <div className="font-display text-4xl sm:text-5xl font-extrabold text-ink tracking-tight">
                      {currentCard.word}
                    </div>
                    {currentCard.phonetic && (
                      <div className="font-mono text-base text-ink-secondary">
                        {currentCard.phonetic}
                      </div>
                    )}

                    {/* UK / US Audio Pronunciation Buttons */}
                    <div
                      className="flex items-center justify-center gap-2.5 pt-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => speakWord(currentCard.word, 'en-GB')}
                        className="h-9 px-3.5 rounded-xl bg-paper-raised hover:bg-accent-soft hover:text-accent text-xs font-bold text-ink inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Volume2 size={15} />
                        <span>Nghe UK</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakWord(currentCard.word, 'en-US')}
                        className="h-9 px-3.5 rounded-xl bg-paper-raised hover:bg-pop-soft hover:text-pop text-xs font-bold text-ink inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Volume2 size={15} />
                        <span>Nghe US</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-center text-xs text-ink-muted">
                    Nhấn vào thẻ hoặc phím Space để lật mặt thẻ
                  </div>
                </div>

                {/* BACK FACE */}
                <div
                  className={`fc-face fc-face-back rounded-3xl bg-paper-card border-2 border-accent/35 p-7 sm:p-10 shadow-float min-h-[340px] flex flex-col justify-between transition-colors ${
                    !flipped ? 'pointer-events-none' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-ink-muted">
                      THẺ {cardIndex + 1} / {activeDeck.cards.length}
                    </span>
                    <div className="flex items-center gap-2">
                      {currentStatus === 'mastered' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-[11px] font-bold">
                          Đã thuộc
                        </span>
                      )}
                      {currentStatus === 'learning' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-semantic-flag-soft text-semantic-flag text-[11px] font-bold">
                          Đang ôn
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                        <RotateCw size={13} />
                        Mặt sau (Nghĩa &amp; Ví dụ)
                      </span>
                    </div>
                  </div>

                  <div className="py-4 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-hairline">
                      <div>
                        <span className="font-display text-2xl font-extrabold text-ink">
                          {currentCard.word}
                        </span>{' '}
                        <span className="font-mono text-sm text-ink-muted">
                          ({currentCard.part_of_speech}) {currentCard.phonetic}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(currentCard.word, 'en-GB');
                        }}
                        className="h-8 px-3 rounded-lg bg-accent-soft hover:bg-accent/20 text-accent text-xs font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <Volume2 size={14} /> Đọc
                      </button>
                    </div>

                    <div className="text-xl font-extrabold text-accent">
                      {currentCard.meaning_vi}
                    </div>

                    {currentCard.example_en && (
                      <div className="p-4 rounded-2xl bg-paper-raised border border-hairline space-y-1">
                        <div className="text-sm font-semibold text-ink">
                          “{currentCard.example_en}”
                        </div>
                        {currentCard.example_vi && (
                          <div className="text-xs text-ink-secondary">
                            → {currentCard.example_vi}
                          </div>
                        )}
                      </div>
                    )}

                    {currentCard.collocations && currentCard.collocations.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-ink-muted mr-1">Cụm hay gặp:</span>
                        {currentCard.collocations.map((col, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-full bg-accent-soft text-accent text-xs font-semibold"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    )}

                    {currentCard.tip && (
                      <div className="p-3 rounded-2xl bg-semantic-flag-soft border border-semantic-flag/25 text-xs text-ink-secondary">
                        <strong className="text-semantic-flag">Mẹo thi vào 10:</strong>{' '}
                        {currentCard.tip}
                      </div>
                    )}
                  </div>

                  <div className="text-center text-xs text-ink-muted">
                    Nhấn vào thẻ hoặc phím Space để lật lại mặt trước
                  </div>
                </div>
              </div>
            </div>

            {/* Self-rating & Nav controls */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleRateCard('new')}
                className="h-12 rounded-2xl bg-semantic-wrong-soft hover:bg-semantic-wrong/15 text-semantic-wrong text-xs sm:text-sm font-bold transition-colors"
              >
                Chưa nhớ
              </button>
              <button
                type="button"
                onClick={() => handleRateCard('learning')}
                className="h-12 rounded-2xl bg-semantic-flag-soft hover:bg-semantic-flag/20 text-semantic-flag text-xs sm:text-sm font-bold transition-colors"
              >
                Cần ôn thêm
              </button>
              <button
                type="button"
                onClick={() => handleRateCard('mastered')}
                className="h-12 rounded-2xl bg-semantic-correct hover:opacity-95 text-white text-xs sm:text-sm font-bold transition-opacity"
              >
                Đã thuộc ✓
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={cardIndex === 0}
                onClick={() => {
                  setFlipped(false);
                  setCardIndex((i) => Math.max(0, i - 1));
                }}
                className="h-10 px-4 rounded-xl bg-paper-card border border-hairline text-xs font-bold text-ink disabled:opacity-40 inline-flex items-center gap-1"
              >
                <ChevronLeft size={16} /> Thẻ trước
              </button>

              <button
                type="button"
                disabled={cardIndex >= activeDeck.cards.length - 1}
                onClick={() => {
                  setFlipped(false);
                  setCardIndex((i) => Math.min(activeDeck.cards.length - 1, i + 1));
                }}
                className="h-10 px-4 rounded-xl bg-paper-card border border-hairline text-xs font-bold text-ink disabled:opacity-40 inline-flex items-center gap-1"
              >
                Thẻ tiếp <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* QUIZ 4-CHOICE MODE */}
        {deckMode === 'quiz' && quizQuestion && (
          <div className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-8 shadow-paper space-y-5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-ink-muted">
                CÂU {Math.min(quizIndex + 1, activeDeck.cards.length)} / {activeDeck.cards.length}
              </span>
              <span className="font-bold text-semantic-correct">
                Điểm hiện tại: {quizScore}/{activeDeck.cards.length}
              </span>
            </div>

            <div className="text-center py-4 space-y-2">
              <div className="text-xs font-semibold text-ink-muted">
                Chọn nghĩa tiếng Việt đúng của từ sau:
              </div>
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-ink">
                {quizQuestion.card.word}
              </div>
              <div className="font-mono text-sm text-ink-secondary">
                ({quizQuestion.card.part_of_speech}) {quizQuestion.card.phonetic}
              </div>
              <button
                type="button"
                onClick={() => speakWord(quizQuestion.card.word, 'en-GB')}
                className="mt-1 h-8 px-3 rounded-xl bg-paper-raised text-accent text-xs font-bold inline-flex items-center gap-1"
              >
                <Volume2 size={14} /> Nghe phát âm
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quizQuestion.options.map((opt) => {
                const isPicked = quizPicked === opt.id;
                const isCorrect = opt.id === quizQuestion.card.id;
                let cls = 'bg-paper-raised border-hairline text-ink hover:border-accent';
                if (quizPicked) {
                  if (isCorrect) {
                    cls =
                      'bg-semantic-correct-soft border-semantic-correct text-semantic-correct font-bold';
                  } else if (isPicked) {
                    cls = 'bg-semantic-wrong-soft border-semantic-wrong text-semantic-wrong';
                  } else {
                    cls = 'bg-paper-raised/40 border-hairline text-ink-muted opacity-60';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(quizPicked)}
                    onClick={() => handleQuizAnswer(opt)}
                    className={`p-4 rounded-2xl border text-left text-sm transition-all flex items-center justify-between gap-2 ${cls}`}
                  >
                    <span>{opt.meaning_vi}</span>
                    {quizPicked && isCorrect && <CheckCircle2 size={17} className="shrink-0" />}
                    {quizPicked && isPicked && !isCorrect && (
                      <XCircle size={17} className="shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {quizPicked && (
              <div className="flex items-center justify-between pt-2">
                <div className="text-xs text-ink-secondary">
                  Ví dụ: <strong className="text-ink">{quizQuestion.card.example_en}</strong>
                </div>
                {quizIndex < activeDeck.cards.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizPicked(null);
                      setQuizIndex((i) => i + 1);
                    }}
                    className="h-10 px-5 rounded-xl bg-accent text-accent-fg text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <span>Câu tiếp theo</span>
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizIndex(0);
                      setQuizPicked(null);
                      setQuizScore(0);
                    }}
                    className="h-10 px-5 rounded-xl bg-pop text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Shuffle size={14} />
                    <span>Làm lại bài Quiz</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Main Hub View (3 Tabs)
  const grammarSections: Array<{ type: SectionType; label: string; desc: string }> = [
    {
      type: 'language_focus',
      label: 'Trắc nghiệm Ngữ pháp & Từ vựng (Câu 5–12)',
      desc: 'Luyện nhanh các bẫy thì, giới từ, cụm động từ & giao tiếp hay ra thi.',
    },
    {
      type: 'short_cloze',
      label: 'Điền từ Thông báo / Thư ngắn (Câu 13–16)',
      desc: 'Áp dụng từ loại, mạo từ, giới từ trong ngữ cảnh thông báo thực tế.',
    },
    {
      type: 'long_cloze',
      label: 'Đọc điền từ đoạn văn 6 câu (Câu 19–24)',
      desc: 'Từ vựng theo chủ đề & liên từ trong đoạn văn dài.',
    },
    {
      type: 'sentence_transform',
      label: 'Viết lại câu đồng nghĩa (Câu 25–26)',
      desc: 'Wish, Unless, Reported Speech, So sánh, Bị động...',
    },
    {
      type: 'sentence_building',
      label: 'Dựng câu từ từ gợi ý (Câu 27–28)',
      desc: 'Hoàn thiện cấu trúc ngữ pháp câu hoàn chỉnh từ các cụm từ cho sẵn.',
    },
  ];

  // Illuminate each whole row proportionally as the pointer approaches it
  const handleProximityMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rows = e.currentTarget.querySelectorAll<HTMLElement>('.prox-row');
    const { clientX, clientY } = e;
    const radius = 150;
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const rect = row.getBoundingClientRect();
      const dx =
        clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0;
      const dy =
        clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
      const dist = Math.hypot(dx, dy);
      const t = Math.max(0, 1 - dist / radius);
      const intensity = t * t;
      row.style.setProperty('--prox', intensity.toFixed(3));
    }
  };

  const handleProximityLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const rows = e.currentTarget.querySelectorAll<HTMLElement>('.prox-row');
    for (let i = 0; i < rows.length; i += 1) {
      rows[i].style.removeProperty('--prox');
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header & Progress Banner */}
      <div className="rounded-3xl bg-paper-card border border-hairline p-6 sm:p-7 shadow-paper space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-accent">
              <BookOpen size={15} />
              <span>GÓI TỪ VỰNG + NGỮ PHÁP · /tu-vung-va-ngu-phap</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink mt-1">
              Flashcard Từ vựng &amp; Ngữ pháp tương tác
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Học từ vựng theo chủ đề lớp 9 không nhàm chán, nắm chắc ngữ pháp qua bài tương tác và thực hành ngay từ kho đề.
            </p>
          </div>

          {!hasAccess ? (
            <Link
              to="/goi-hoc?pkg=vocab_grammar"
              className="h-11 px-5 rounded-2xl bg-pop hover:opacity-95 text-white text-sm font-bold inline-flex items-center gap-2 shrink-0 self-start"
            >
              <Crown size={16} />
              <span>Mở khóa trọn bộ gói này</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-semantic-correct-soft text-semantic-correct text-xs font-bold self-start">
              <CheckCircle2 size={15} />
              Đã mở khóa toàn bộ gói Từ vựng + Ngữ pháp
            </span>
          )}
        </div>

        {/* Dual Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-2xl bg-paper-raised border border-hairline space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-ink">Tiến độ Từ vựng Flashcard</span>
              <span className="font-mono text-accent">
                {masteredVocabCards} / {totalVocabCards} từ đã thuộc
              </span>
            </div>
            <div className="h-2 rounded-full bg-paper-card overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-300"
                style={{
                  width: `${
                    totalVocabCards ? Math.round((masteredVocabCards / totalVocabCards) * 100) : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-paper-raised border border-hairline space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-ink">Tiến độ bài Ngữ pháp Interactive</span>
              <span className="font-mono text-semantic-correct">
                {completedGrammarLessons} / {lessons.length} bài hoàn thành
              </span>
            </div>
            <div className="h-2 rounded-full bg-paper-card overflow-hidden">
              <div
                className="h-full bg-semantic-correct rounded-full transition-all duration-300"
                style={{
                  width: `${
                    lessons.length ? Math.round((completedGrammarLessons / lessons.length) * 100) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'vocab' as SubTab, label: `Từ vựng Flashcard (${decks.length})`, icon: Sparkles },
          { key: 'grammar' as SubTab, label: `Ngữ pháp Interactive (${lessons.length})`, icon: BookOpen },
          { key: 'practice' as SubTab, label: 'Luyện bài tập Ngữ pháp & Viết câu', icon: Dumbbell },
        ].map((t) => {
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`h-11 px-4 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-accent text-accent-fg shadow-paper'
                  : 'bg-paper-card border border-hairline text-ink-secondary hover:text-ink'
              }`}
            >
              <t.icon size={16} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-ink-muted">Đang tải kho học liệu...</div>
      ) : (
        <>
          {/* TAB 1: VOCAB FLASHCARD DECKS */}
          {subTab === 'vocab' && (
            <div
              className="prox-list flex flex-col gap-2.5"
              onMouseMove={handleProximityMove}
              onMouseLeave={handleProximityLeave}
            >
              {decks.length === 0 ? (
                <div className="p-8 rounded-3xl bg-paper-card border border-hairline text-center text-sm text-ink-muted">
                  Chưa có chủ đề từ vựng nào. Quản trị viên có thể đăng hàng loạt trong mục Quản trị &amp; Bulk Upload.
                </div>
              ) : (
                decks.map((deck, idx) => {
                  const unlocked = hasAccess || deck.is_free_preview;
                  const prog = vocabProgress[deck.id] || {};
                  const mastered = deck.cards.filter((c) => prog[c.id] === 'mastered').length;
                  const isDone = deck.cards.length > 0 && mastered === deck.cards.length;

                  return (
                    <div
                      key={deck.id}
                      className="prox-row group rounded-2xl bg-paper-card border border-hairline px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-ink-muted w-6 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3
                          className="font-display text-sm sm:text-base font-bold text-ink truncate group-hover:text-accent transition-colors"
                          title={deck.title}
                        >
                          {deck.title}
                        </h3>
                        {isDone && (
                          <CheckCircle2
                            size={16}
                            className="text-semantic-correct shrink-0"
                            aria-label="Đã thuộc hết chủ đề này"
                          />
                        )}
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDeckId(deck.id);
                            setDeckMode('flashcard');
                            setCardIndex(0);
                            setFlipped(false);
                          }}
                          className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          <span>{isDone ? 'Ôn lại' : 'Học ngay'}</span>
                          <ArrowRight size={14} />
                        </button>
                      ) : (
                        <Link
                          to="/goi-hoc?pkg=vocab_grammar"
                          className="h-9 px-3.5 rounded-xl bg-pop-soft hover:bg-pop/15 text-pop text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border border-pop/25 transition-colors shrink-0"
                        >
                          <Lock size={13} />
                          <span>Mở khóa</span>
                        </Link>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: INTERACTIVE GRAMMAR POSTS */}
          {subTab === 'grammar' && (
            <div
              className="prox-list flex flex-col gap-2.5"
              onMouseMove={handleProximityMove}
              onMouseLeave={handleProximityLeave}
            >
              {lessons.length === 0 ? (
                <div className="p-8 rounded-3xl bg-paper-card border border-hairline text-center text-sm text-ink-muted">
                  Chưa có bài học ngữ pháp nào. Quản trị viên có thể đăng hàng loạt bằng JSON chuẩn hóa.
                </div>
              ) : (
                lessons.map((les, idx) => {
                  const unlocked = hasAccess || les.is_free_preview;
                  const prog = lessonProgress[les.id];

                  return (
                    <div
                      key={les.id}
                      className="prox-row group rounded-2xl bg-paper-card border border-hairline px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-ink-muted w-6 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3
                          className="font-display text-sm sm:text-base font-bold text-ink truncate group-hover:text-accent transition-colors"
                          title={les.title}
                        >
                          {les.title}
                        </h3>
                        {prog?.completed && (
                          <CheckCircle2
                            size={16}
                            className="text-semantic-correct shrink-0"
                            aria-label="Đã hoàn thành bài học"
                          />
                        )}
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => setActiveLessonId(les.id)}
                          className="h-9 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          <span>{prog?.completed ? 'Ôn lại' : 'Học ngay'}</span>
                          <ArrowRight size={14} />
                        </button>
                      ) : (
                        <Link
                          to="/goi-hoc?pkg=vocab_grammar"
                          className="h-9 px-3.5 rounded-xl bg-pop-soft hover:bg-pop/15 text-pop text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border border-pop/25 transition-colors shrink-0"
                        >
                          <Lock size={13} />
                          <span>Mở khóa</span>
                        </Link>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: DIRECT GRAMMAR & WRITING DRILLS FROM BANK */}
          {subTab === 'practice' && (
            <div className="space-y-4">
              {/* Two Combo Drills */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper flex flex-col justify-between gap-4">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-xs font-bold">
                      COMBO 18 CÂU · 25 PHÚT
                    </span>
                    <h3 className="font-display text-lg font-extrabold text-ink mt-2">
                      Luyện tổng hợp Từ vựng + Ngữ pháp + Điền từ
                    </h3>
                    <p className="text-xs sm:text-sm text-ink-secondary mt-1">
                      Rút ngẫu nhiên 8 câu Ngữ pháp/Từ vựng + 1 bài Điền từ ngắn + 1 bài Đọc điền 6 câu từ kho đề.
                    </p>
                  </div>
                  {hasAccess ? (
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => onStartTrackPractice('vocab_grammar')}
                      className="h-11 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Layers size={16} />
                      <span>{generating ? 'Đang tạo bài...' : 'Bắt đầu luyện Combo'}</span>
                    </button>
                  ) : (
                    <Link
                      to="/goi-hoc?pkg=vocab_grammar"
                      className="h-11 rounded-2xl bg-pop-soft text-pop text-sm font-bold inline-flex items-center justify-center gap-2 border border-pop/25"
                    >
                      <Lock size={15} /> Mở khóa gói Từ vựng + Ngữ pháp
                    </Link>
                  )}
                </div>

                <div className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper flex flex-col justify-between gap-4">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-pop-soft text-pop text-xs font-bold">
                      COMBO VIẾT CÂU · 20 PHÚT
                    </span>
                    <h3 className="font-display text-lg font-extrabold text-ink mt-2">
                      Chuyên đề Viết lại câu &amp; Dựng câu từ gợi ý
                    </h3>
                    <p className="text-xs sm:text-sm text-ink-secondary mt-1">
                      Tập trung ăn trọn điểm phần viết lại câu đồng nghĩa (25–26), dựng câu (27–28) &amp; mạch đoạn văn.
                    </p>
                  </div>
                  {hasAccess ? (
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => onStartTrackPractice('writing_focus')}
                      className="h-11 rounded-2xl bg-pop hover:opacity-95 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Dumbbell size={16} />
                      <span>{generating ? 'Đang tạo bài...' : 'Luyện Viết câu ngay'}</span>
                    </button>
                  ) : (
                    <Link
                      to="/goi-hoc?pkg=vocab_grammar"
                      className="h-11 rounded-2xl bg-pop-soft text-pop text-sm font-bold inline-flex items-center justify-center gap-2 border border-pop/25"
                    >
                      <Lock size={15} /> Mở khóa gói Từ vựng + Ngữ pháp
                    </Link>
                  )}
                </div>
              </div>

              {/* Individual Section Practice List */}
              <div className="rounded-3xl bg-paper-card border border-hairline p-5 sm:p-6 shadow-paper space-y-3">
                <h3 className="font-display text-base font-extrabold text-ink">
                  Hoặc luyện lẻ từng dạng bài từ Kho đề
                </h3>
                <div className="divide-y divide-hairline">
                  {grammarSections.map((sec, i) => {
                    const pool = pools.find((p) => p.section_type === sec.type);
                    const unlocked = hasAccess || i === 0; // Cho phép học thử dạng đầu tiên
                    return (
                      <div
                        key={sec.type}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-ink flex items-center gap-2">
                            <span>{sec.label}</span>
                            {pool && (
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-paper-raised text-ink-muted">
                                {pool.question_count} câu
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-ink-secondary mt-0.5">{sec.desc}</div>
                        </div>

                        {unlocked ? (
                          <button
                            type="button"
                            disabled={generating}
                            onClick={() => onStartSectionPractice(sec.type)}
                            className="h-9 px-4 rounded-xl bg-accent-soft hover:bg-accent hover:text-accent-fg text-accent text-xs font-bold transition-colors shrink-0 self-start sm:self-center"
                          >
                            {!hasAccess && i === 0 ? 'Làm thử ngay' : 'Luyện dạng này'}
                          </button>
                        ) : (
                          <Link
                            to="/goi-hoc?pkg=vocab_grammar"
                            className="h-9 px-3.5 rounded-xl bg-paper-raised text-ink-muted text-xs font-semibold inline-flex items-center gap-1 shrink-0 self-start sm:self-center"
                          >
                            <Lock size={12} /> Mở gói
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
