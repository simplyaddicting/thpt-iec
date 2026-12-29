export type SectionType =
  | 'pronunciation'
  | 'stress'
  | 'language_focus'
  | 'short_cloze'
  | 'ordering_pair'
  | 'long_cloze'
  | 'sentence_transform'
  | 'sentence_building'
  | 'sign_notice'
  | 'reading_comp'
  | 'removed_phrases';

export type EducationLevel = 'thcs' | 'thpt';

export type StudyTrackId = 'vocab_grammar' | 'phonetics_reading' | 'writing_focus' | 'mock_exam';

export type PackageCode = 'vocab_grammar' | 'reading' | 'exam_bank' | 'combo';

export type ContentScope = 'both' | 'exam_only' | 'reading_only';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface NoticeBox {
  title: string;
  body: string;
}

export interface QuestionItem {
  id: string;
  order_in_group: number;
  prompt: string;
  options: Record<OptionKey, string> | null;
  correct_answer: OptionKey;
  explanation: string;
  shuffle_options: boolean;
}

export interface QuestionGroup {
  id: string;
  section_type: SectionType;
  sub_type: string | null;
  level?: EducationLevel;
  scope?: ContentScope;
  is_free_preview?: boolean;
  source_exam: string;
  media_url: string | null;
  notice_box: NoticeBox | null;
  passage_html: string | null;
  passage_title: string | null;
  passage_genre: string | null;
  shared_options: Record<OptionKey, string> | null;
  questions: QuestionItem[];
}

export interface StandardizedExamPackage {
  schema_version: string;
  content_type?: 'exam';
  exam_code: string;
  exam_title: string;
  level?: EducationLevel;
  scope?: ContentScope;
  source_file?: string;
  groups: QuestionGroup[];
}

// ============================================================================
// VOCABULARY FLASHCARDS (Gói Từ vựng + Ngữ pháp)
// ============================================================================
export interface VocabCard {
  id: string;
  word: string;
  phonetic: string;
  part_of_speech: string;
  meaning_vi: string;
  example_en: string;
  example_vi: string;
  collocations?: string[];
  tip?: string;
}

export interface VocabDeck {
  id: string;
  title: string;
  topic: string;
  level: EducationLevel;
  description: string;
  is_free_preview: boolean;
  order_index: number;
  cards: VocabCard[];
}

export interface StandardizedVocabPackage {
  schema_version: string;
  content_type: 'vocab';
  decks: VocabDeck[];
}

export type VocabMasteryStatus = 'new' | 'learning' | 'mastered';

export interface VocabProgressRecord {
  deck_id: string;
  card_id: string;
  status: VocabMasteryStatus;
  updated_at: string;
}

// ============================================================================
// INTERACTIVE LESSONS (Ngữ pháp + Chiến thuật Đọc hiểu)
// ============================================================================
export type LessonCategory = 'grammar' | 'reading_strategy';

export interface LessonTheoryBlock {
  type: 'theory';
  heading: string;
  body: string;
  bullets?: string[];
}

export interface LessonFormulaBlock {
  type: 'formula';
  title: string;
  formula: string;
  note?: string;
  examples?: Array<{ en: string; vi: string }>;
}

export interface LessonComparisonBlock {
  type: 'comparison';
  title: string;
  columns: [string, string];
  rows: Array<[string, string]>;
}

export interface LessonTipBlock {
  type: 'tip';
  title: string;
  content: string;
}

export interface LessonQuickCheckBlock {
  type: 'quick_check';
  id: string;
  question: string;
  options: Record<OptionKey, string>;
  correct_answer: OptionKey;
  explanation: string;
}

export type LessonBlock =
  | LessonTheoryBlock
  | LessonFormulaBlock
  | LessonComparisonBlock
  | LessonTipBlock
  | LessonQuickCheckBlock;

export interface InteractiveLesson {
  id: string;
  category: LessonCategory;
  title: string;
  subtitle: string;
  level: EducationLevel;
  estimated_minutes: number;
  is_free_preview: boolean;
  order_index: number;
  blocks: LessonBlock[];
}

export interface StandardizedLessonPackage {
  schema_version: string;
  content_type: 'lesson';
  lessons: InteractiveLesson[];
}

export interface LessonProgressRecord {
  lesson_id: string;
  category: LessonCategory;
  completed: boolean;
  checked_answers: Record<string, OptionKey>;
  correct_checks: number;
  total_checks: number;
  updated_at: string;
}

// ============================================================================
// PACKAGES, ENTITLEMENTS, ORDERS & VOUCHERS
// ============================================================================
export interface PackagePricingConfig {
  code: PackageCode;
  name: string;
  tagline: string;
  price_vnd: number;
  original_price_vnd?: number;
  duration_days: number;
  route: string;
  highlights: string[];
}

export interface BankPaymentSettings {
  bank_code: string; // VD: "MB", "BIDV", "VCB", "ACB", "TCB", "ICB"
  account_number: string;
  account_name: string;
  zalo_contact: string;
  support_note: string;
  prices: Record<PackageCode, number>;
}

export interface UserEntitlements {
  unlocked: PackageCode[];
  has_vocab_grammar: boolean;
  has_reading: boolean;
  has_exam_bank: boolean;
  has_combo: boolean;
  sources: Array<{
    package_code: PackageCode;
    via: 'direct' | 'class' | 'admin';
    label: string;
    expires_at: string | null;
  }>;
}

export interface OrderRecord {
  id: string;
  order_code: string;
  user_id: string;
  user_name: string;
  user_email: string;
  package_code: PackageCode;
  amount_vnd: number;
  payment_method: 'vietqr_manual' | 'payos' | 'sepay';
  status: 'pending' | 'paid' | 'cancelled';
  note?: string;
  created_at: string;
  paid_at: string | null;
}

export interface ActivationCodeRecord {
  code: string;
  package_code: PackageCode;
  max_uses: number;
  used_count: number;
  note: string;
  is_active: boolean;
  created_at: string;
}

// ============================================================================
// USERS, EXAMS & CLASSROOMS
// ============================================================================
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'teacher' | 'admin';
  target_score: number;
  current_streak: number;
  longest_streak: number;
  practice_dates: string[];
}

export interface RenderedQuestion {
  question_number: number;
  question_id: string;
  group_id: string;
  section_type: SectionType;
  order_in_group: number;
  prompt: string;
  options: Record<OptionKey, string> | null;
  correct_answer: OptionKey;
  explanation: string;
}

export interface RenderedSectionBlock {
  section_type: SectionType;
  part_number: number;
  title_vi: string;
  instruction_en: string;
  start_q: number;
  end_q: number;
  groups: Array<{
    group_id: string;
    source_exam: string;
    sub_type: string | null;
    media_url: string | null;
    notice_box: NoticeBox | null;
    passage_html: string | null;
    passage_title: string | null;
    passage_genre: string | null;
    shared_options: Record<OptionKey, string> | null;
    questions: RenderedQuestion[];
  }>;
}

export interface SectionStat {
  section_type: SectionType;
  correct: number;
  total: number;
}

export interface ExamAttempt {
  id: string;
  user_id: string;
  mode: 'random_full' | 'section_practice' | 'wrong_review';
  title: string;
  duration_minutes: number;
  total_questions: number;
  sections: RenderedSectionBlock[];
  answers: Record<string, OptionKey>;
  status: 'in_progress' | 'submitted';
  correct_count: number;
  score_10: number;
  section_stats: Record<string, SectionStat>;
  time_spent_seconds: number;
  started_at: string;
  submitted_at: string | null;
}

export interface PoolSummary {
  section_type: SectionType;
  part_number: number;
  title_vi: string;
  short_label: string;
  unit_label: string;
  blueprint_groups: number;
  blueprint_questions: number;
  group_count: number;
  question_count: number;
  sub_counts: Record<string, number>;
  groups: QuestionGroup[];
}

export interface Classroom {
  id: string;
  name: string;
  level: EducationLevel;
  description: string;
  join_code: string;
  teacher_id: string;
  granted_packages?: PackageCode[];
  created_at: string;
  member_count?: number;
}

export interface StudentProgressRow {
  student_id: string;
  full_name: string;
  email: string;
  target_score: number;
  current_streak: number;
  longest_streak: number;
  practiced_today: boolean;
  submitted_count: number;
  in_progress_count: number;
  avg_score: number | null;
  best_score: number | null;
  last_submitted_at: string | null;
  weakest_section: SectionType | null;
  weakest_pct: number | null;
  mastered_vocab_count?: number;
  completed_lessons_count?: number;
  unlocked_packages?: PackageCode[];
  recent_attempts: Array<{
    id: string;
    title: string;
    status: 'in_progress' | 'submitted';
    score_10: number;
    correct_count: number;
    total_questions: number;
    started_at: string;
  }>;
}

export interface ClassAnalyticsResponse {
  class_info: Classroom | null;
  students: StudentProgressRow[];
  summary: {
    total_students: number;
    practiced_today_count: number;
    avg_class_score: number | null;
    total_submitted_attempts: number;
    weakest_sections: Array<{
      section_type: SectionType;
      correct: number;
      total: number;
      pct: number;
    }>;
  };
}
