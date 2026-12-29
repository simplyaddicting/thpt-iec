import { EducationLevel, SectionType, StudyTrackId } from '../types/exam';

export interface BlueprintSlot {
  section_type: SectionType;
  part_number: number;
  title_vi: string;
  short_label: string;
  unit_label: string;
  instruction_en: string;
  question_range_label: string;
  blueprint_groups: number;
  blueprint_questions: number;
  sub_slots?: Array<{ sub_type: string; count: number; label_vi: string }>;
}

export const EXAM_BLUEPRINT_2025: BlueprintSlot[] = [
  {
    section_type: 'pronunciation',
    part_number: 1,
    title_vi: 'Phát âm',
    short_label: 'Phát âm',
    unit_label: 'Câu đơn',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the word whose underlined part differs from the other three in pronunciation in each of the following questions.',
    question_range_label: 'Câu 1–2',
    blueprint_groups: 2,
    blueprint_questions: 2,
  },
  {
    section_type: 'stress',
    part_number: 2,
    title_vi: 'Trọng âm',
    short_label: 'Trọng âm',
    unit_label: 'Câu đơn',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the word that differs from the other three in the position of primary stress in each of the following questions.',
    question_range_label: 'Câu 3–4',
    blueprint_groups: 2,
    blueprint_questions: 2,
  },
  {
    section_type: 'language_focus',
    part_number: 3,
    title_vi: 'Ngữ pháp, Từ vựng & Giao tiếp',
    short_label: 'Ngữ pháp & TV',
    unit_label: 'Câu đơn (7 NP/TV + 1 Giao tiếp)',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the correct answer to each of the following questions.',
    question_range_label: 'Câu 5–12',
    blueprint_groups: 8,
    blueprint_questions: 8,
    sub_slots: [
      { sub_type: 'grammar_vocab', count: 7, label_vi: 'Ngữ pháp & Từ vựng' },
      { sub_type: 'communication', count: 1, label_vi: 'Giao tiếp ngắn' },
    ],
  },
  {
    section_type: 'short_cloze',
    part_number: 4,
    title_vi: 'Điền từ Thông báo / Hướng dẫn / Thư',
    short_label: 'Điền từ ngắn',
    unit_label: 'Cụm 4 câu',
    instruction_en:
      'Read the following text and mark the letter A, B, C, or D to indicate the correct option that best fits each of the numbered blanks.',
    question_range_label: 'Câu 13–16',
    blueprint_groups: 1,
    blueprint_questions: 4,
  },
  {
    section_type: 'ordering_pair',
    part_number: 5,
    title_vi: 'Sắp xếp đoạn văn & Chọn câu kết',
    short_label: 'Sắp xếp đoạn',
    unit_label: 'Cặp 2 câu liên kết',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the correct answer to each of the following questions.',
    question_range_label: 'Câu 17–18',
    blueprint_groups: 1,
    blueprint_questions: 2,
  },
  {
    section_type: 'long_cloze',
    part_number: 6,
    title_vi: 'Đọc điền từ đoạn văn dài',
    short_label: 'Đọc điền 6 câu',
    unit_label: 'Cụm 6 câu',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the correct option that best fits each of the numbered blanks.',
    question_range_label: 'Câu 19–24',
    blueprint_groups: 1,
    blueprint_questions: 6,
  },
  {
    section_type: 'sentence_transform',
    part_number: 7,
    title_vi: 'Viết lại câu đồng nghĩa',
    short_label: 'Viết lại câu',
    unit_label: 'Câu đơn',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the sentence that is closest in meaning to the original sentence in each of the following questions.',
    question_range_label: 'Câu 25–26',
    blueprint_groups: 2,
    blueprint_questions: 2,
  },
  {
    section_type: 'sentence_building',
    part_number: 8,
    title_vi: 'Dựng câu từ từ gợi ý',
    short_label: 'Dựng câu',
    unit_label: 'Câu đơn',
    instruction_en:
      'Mark the letter A, B, C, or D to indicate the sentence that is made from the given cues in each of the following questions.',
    question_range_label: 'Câu 27–28',
    blueprint_groups: 2,
    blueprint_questions: 2,
  },
  {
    section_type: 'sign_notice',
    part_number: 9,
    title_vi: 'Đọc hiểu Biển báo & Thông báo',
    short_label: 'Biển báo',
    unit_label: 'Câu đơn (1 Biển báo + 1 Thông báo)',
    instruction_en:
      'Read the following sign or notice and mark the letter A, B, C, or D to indicate the correct answer to each of the following questions.',
    question_range_label: 'Câu 29–30',
    blueprint_groups: 2,
    blueprint_questions: 2,
    sub_slots: [
      { sub_type: 'sign', count: 1, label_vi: 'Biển báo (Sign)' },
      { sub_type: 'notice', count: 1, label_vi: 'Thông báo (Notice)' },
    ],
  },
  {
    section_type: 'reading_comp',
    part_number: 10,
    title_vi: 'Đọc hiểu đoạn văn',
    short_label: 'Đọc hiểu',
    unit_label: 'Cụm 6 câu',
    instruction_en:
      'Read the following passage and mark the letter A, B, C, or D to indicate the correct answer to each of the following questions.',
    question_range_label: 'Câu 31–36',
    blueprint_groups: 1,
    blueprint_questions: 6,
  },
  {
    section_type: 'removed_phrases',
    part_number: 11,
    title_vi: 'Điền 4 câu / cụm từ bị lược bỏ',
    short_label: 'Điền câu 37–40',
    unit_label: 'Cụm 4 câu (chung A–D)',
    instruction_en:
      'Four phrases/sentences have been removed from the text below. For each question, mark the letter A, B, C, or D to indicate the correct option that best fits each of the numbered blanks.',
    question_range_label: 'Câu 37–40',
    blueprint_groups: 1,
    blueprint_questions: 4,
  },
];

export const SECTION_MAP: Record<SectionType, BlueprintSlot> = EXAM_BLUEPRINT_2025.reduce(
  (acc, item) => {
    acc[item.section_type] = item;
    return acc;
  },
  {} as Record<SectionType, BlueprintSlot>
);

export interface EducationLevelInfo {
  id: EducationLevel;
  label: string;
  shortDesc: string;
  curriculumNote: string;
  isLive: boolean;
}

export const EDUCATION_LEVELS: EducationLevelInfo[] = [
  {
    id: 'thcs',
    label: 'THCS & Vào 10',
    shortDesc: 'Chuyên đề lớp 6–9 và bộ đề thi vào 10 chuẩn 2025',
    curriculumNote: 'Đầy đủ 4 phân khu học tập và 16 bộ đề chuẩn cấu trúc thi vào lớp 10 Tiếng Anh.',
    isLive: true,
  },
  {
    id: 'thpt',
    label: 'THPT',
    shortDesc: 'Chuyên đề lớp 10–12 và luyện thi tốt nghiệp THPT',
    curriculumNote: 'Đang chuẩn hóa ngân hàng đề THPT theo cấu trúc mới của Bộ GD&ĐT.',
    isLive: false,
  },
];

export interface StudyTrackConfig {
  id: StudyTrackId;
  order: number;
  title: string;
  badge: string;
  subtitle: string;
  cta: string;
  sections: SectionType[];
  /** Number of groups to pull per section when practicing this combo track */
  drillPlan: Array<{ section_type: SectionType; groups: number }>;
  duration_minutes: number;
}

export const STUDY_TRACKS_IEC: StudyTrackConfig[] = [
  {
    id: 'vocab_grammar',
    order: 1,
    title: 'Từ vựng + Ngữ pháp',
    badge: 'Combo chuyên đề THCS',
    subtitle: 'Trắc nghiệm ngôn ngữ, điền từ thông báo và đọc điền đoạn văn',
    cta: 'Luyện combo ngay',
    sections: ['language_focus', 'short_cloze', 'long_cloze'],
    drillPlan: [
      { section_type: 'language_focus', groups: 8 },
      { section_type: 'short_cloze', groups: 1 },
      { section_type: 'long_cloze', groups: 1 },
    ],
    duration_minutes: 25,
  },
  {
    id: 'phonetics_reading',
    order: 2,
    title: 'Ngữ âm + Đọc hiểu',
    badge: 'Combo chuyên đề THCS',
    subtitle: 'Phát âm, trọng âm, biển báo, đọc hiểu 6 câu và ghép 4 cụm từ',
    cta: 'Luyện combo ngay',
    sections: ['pronunciation', 'stress', 'sign_notice', 'reading_comp', 'removed_phrases'],
    drillPlan: [
      { section_type: 'pronunciation', groups: 2 },
      { section_type: 'stress', groups: 2 },
      { section_type: 'sign_notice', groups: 2 },
      { section_type: 'reading_comp', groups: 1 },
      { section_type: 'removed_phrases', groups: 1 },
    ],
    duration_minutes: 25,
  },
  {
    id: 'writing_focus',
    order: 3,
    title: 'Chuyên đề Viết',
    badge: 'Luyện kỹ năng viết câu & đoạn',
    subtitle: 'Viết lại câu đồng nghĩa, dựng câu từ gợi ý và sắp xếp mạch đoạn văn',
    cta: 'Luyện viết ngay',
    sections: ['sentence_transform', 'sentence_building', 'ordering_pair'],
    drillPlan: [
      { section_type: 'sentence_transform', groups: 3 },
      { section_type: 'sentence_building', groups: 3 },
      { section_type: 'ordering_pair', groups: 2 },
    ],
    duration_minutes: 20,
  },
  {
    id: 'mock_exam',
    order: 4,
    title: 'Đề thi tổng hợp',
    badge: 'Mô phỏng thi vào 10 thật',
    subtitle: 'Lắp ngẫu nhiên đủ 11 dạng bài đúng khung chuẩn 40 câu trong 60 phút',
    cta: 'Thi thử 40 câu',
    sections: EXAM_BLUEPRINT_2025.map((s) => s.section_type),
    drillPlan: [],
    duration_minutes: 60,
  },
];
