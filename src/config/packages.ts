import { EXAM_BLUEPRINT_2025 } from './blueprint';
import type {
  BankPaymentSettings,
  InteractiveLesson,
  LessonBlock,
  OptionKey,
  PackageCode,
  PackagePricingConfig,
  QuestionGroup,
  SectionType,
  StandardizedExamPackage,
  StandardizedLessonPackage,
  StandardizedVocabPackage,
  VocabDeck,
} from '../types/exam';

export const DEFAULT_PAYMENT_SETTINGS: BankPaymentSettings = {
  bank_code: 'MB',
  account_number: '0109277673',
  account_name: 'CONG TY TNHH TU VAN GIAO DUC D.E.S',
  zalo_contact: '0904 17 0223',
  support_note:
    'Chuyển khoản đúng số tiền và nội dung để hệ thống tự động mở gói hoặc Admin xác nhận trong ít phút.',
  prices: {
    vocab_grammar: 299000,
    reading: 249000,
    exam_bank: 299000,
    combo: 599000,
  },
};

export const PACKAGE_LABELS: Record<PackageCode, string> = {
  vocab_grammar: 'Từ vựng + Ngữ pháp',
  reading: 'Đọc hiểu chuyên sâu',
  exam_bank: 'Kho đề tổng hợp',
  combo: 'Combo Trọn bộ Vào 10',
};

export const PACKAGES_CATALOG: PackagePricingConfig[] = [
  {
    code: 'vocab_grammar',
    name: 'Gói Từ vựng + Ngữ pháp',
    tagline: 'Học sâu bằng Flashcard phát âm & Bài học Ngữ pháp tương tác',
    price_vnd: DEFAULT_PAYMENT_SETTINGS.prices.vocab_grammar,
    original_price_vnd: 399000,
    duration_days: 365,
    route: '/tu-vung-va-ngu-phap',
    highlights: [
      'Flashcard từ vựng theo chủ đề lớp 9 có đọc âm UK/US & chế độ kiểm tra 4 đáp án',
      'Bài giảng Ngữ pháp Interactive (công thức, bảng so sánh, câu hỏi tương tác ngay trong bài)',
      'Luyện trực tiếp Ngữ pháp, Điền từ, Viết lại câu đồng nghĩa & Dựng câu từ kho đề',
      'Theo dõi tiến độ thuộc từ & hoàn thành từng chuyên đề ngữ pháp',
    ],
  },
  {
    code: 'reading',
    name: 'Gói Đọc hiểu chuyên sâu',
    tagline: 'Nắm trọn chiến thuật đọc nhanh + thực hành trực tiếp kho bài đọc chuẩn 2025',
    price_vnd: DEFAULT_PAYMENT_SETTINGS.prices.reading,
    original_price_vnd: 349000,
    duration_days: 365,
    route: '/doc-hieu',
    highlights: [
      'Bài học Interactive hướng dẫn chiến thuật ăn trọn 6 câu Đọc hiểu & 4 câu Điền cụm từ',
      'Luyện từng bài Đọc hiểu (31–36), Điền câu (37–40), Sắp xếp đoạn (17–18), Biển báo (29–30)',
      'Giải thích chi tiết từng đáp án, chỉ rõ bẫy NOT TRUE và từ khóa scanning',
      'Đánh dấu tự động bài đã làm & tỉ lệ đúng theo từng dạng đọc',
    ],
  },
  {
    code: 'exam_bank',
    name: 'Gói Kho đề tổng hợp',
    tagline: 'Ghép ngẫu nhiên hàng trăm đề thi thử chuẩn cấu trúc 40 câu / 60 phút',
    price_vnd: DEFAULT_PAYMENT_SETTINGS.prices.exam_bank,
    original_price_vnd: 399000,
    duration_days: 365,
    route: '/kho-de',
    highlights: [
      'Tạo đề thi thử ngẫu nhiên không giới hạn từ kho 11 dạng bài chuẩn 2025',
      'Đồng hồ đếm ngược 60 phút, tự lưu bài đang làm dở chính xác từng giây',
      'Chế độ Ôn lại câu từng sai tự động & luyện riêng từng dạng trong 11 phần',
      'Biểu đồ làm chủ 11 kỹ năng, chuỗi luyện tập hằng ngày & hệ thống huy hiệu',
    ],
  },
  {
    code: 'combo',
    name: 'Gói Combo Trọn bộ Vào 10',
    tagline: 'Mở khóa TOÀN BỘ cả 3 gói học — tiết kiệm hơn 30% cho cả năm ôn thi',
    price_vnd: DEFAULT_PAYMENT_SETTINGS.prices.combo,
    original_price_vnd: 847000,
    duration_days: 365,
    route: '/goi-hoc',
    highlights: [
      'Mở toàn bộ /tu-vung-va-ngu-phap (Flashcard + Ngữ pháp Interactive + Luyện viết câu)',
      'Mở toàn bộ /doc-hieu (Chiến thuật đọc hiểu + toàn bộ kho bài đọc thực hành)',
      'Mở toàn bộ /kho-de (Thi thử ngẫu nhiên 40 câu không giới hạn + ôn câu sai)',
      'Đồng bộ toàn bộ tiến độ học & báo cáo kết quả cho giáo viên / phụ huynh',
    ],
  },
];

export const VIETNAM_BANKS = [
  { code: 'MB', label: 'MB Bank (Ngân hàng Quân đội)' },
  { code: 'VCB', label: 'Vietcombank' },
  { code: 'BIDV', label: 'BIDV' },
  { code: 'ICB', label: 'VietinBank' },
  { code: 'TCB', label: 'Techcombank' },
  { code: 'ACB', label: 'ACB' },
  { code: 'VPB', label: 'VPBank' },
  { code: 'TPB', label: 'TPBank' },
  { code: 'STB', label: 'Sacombank' },
  { code: 'AGRI', label: 'Agribank' },
];

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function buildVietQrUrl(
  settings: BankPaymentSettings,
  amountVnd: number,
  addInfo: string
): string {
  const bank = encodeURIComponent(settings.bank_code || 'MB');
  const acc = encodeURIComponent((settings.account_number || '').replace(/\s+/g, ''));
  const params = new URLSearchParams({
    amount: String(Math.max(0, Math.round(amountVnd))),
    addInfo: addInfo.trim(),
    accountName: settings.account_name || 'CONG TY TNHH TU VAN GIAO DUC D.E.S',
  });
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?${params.toString()}`;
}

export function getPackagePrice(
  code: PackageCode,
  settings?: BankPaymentSettings | null
): number {
  if (settings?.prices && typeof settings.prices[code] === 'number' && settings.prices[code] > 0) {
    return settings.prices[code];
  }
  return DEFAULT_PAYMENT_SETTINGS.prices[code];
}

// ============================================================================
// CLIENT-SIDE SCHEMA VALIDATORS (Dùng cho Bulk Upload để bảo vệ dữ liệu)
// ============================================================================
const VALID_SECTIONS = new Set<SectionType>(EXAM_BLUEPRINT_2025.map((b) => b.section_type));
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const VALID_BLOCK_TYPES = new Set(['theory', 'formula', 'comparison', 'tip', 'quick_check']);

export interface ValidationResult<T = unknown> {
  valid: boolean;
  errors: string[];
  summary: string;
  normalized?: T;
}

export function validateExamPackage(raw: any): ValidationResult<StandardizedExamPackage> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['JSON phải là một object hợp lệ.'], summary: 'Lỗi cấu trúc' };
  }
  if (!Array.isArray(raw.groups) || raw.groups.length === 0) {
    return {
      valid: false,
      errors: ['Thiếu mảng "groups" hoặc mảng rỗng. Hãy chắc chắn bạn chọn đúng loại nội dung là "Đề thi 11 dạng".'],
      summary: 'Thiếu groups',
    };
  }

  const seenGroupIds = new Set<string>();
  let totalQuestions = 0;

  raw.groups.forEach((g: any, idx: number) => {
    const label = g?.id ? `Nhóm "${g.id}"` : `Nhóm #${idx + 1}`;
    if (!g?.id || typeof g.id !== 'string') {
      errors.push(`${label}: thiếu trường "id" (chuỗi duy nhất).`);
    } else if (seenGroupIds.has(g.id)) {
      errors.push(`${label}: trùng "id" trong cùng file.`);
    } else {
      seenGroupIds.add(g.id);
    }

    if (!g?.section_type || !VALID_SECTIONS.has(g.section_type)) {
      errors.push(
        `${label}: "section_type" ("${g?.section_type || ''}") không thuộc 11 dạng chuẩn.`
      );
    }
    if (!Array.isArray(g?.questions) || g.questions.length === 0) {
      errors.push(`${label}: thiếu mảng "questions".`);
      return;
    }

    g.questions.forEach((q: any, qIdx: number) => {
      totalQuestions += 1;
      const qLabel = `${label} → câu #${qIdx + 1}`;
      if (!q?.id || typeof q.id !== 'string') {
        errors.push(`${qLabel}: thiếu "id".`);
      }
      if (!OPTION_KEYS.includes(q?.correct_answer)) {
        errors.push(`${qLabel}: "correct_answer" phải là A, B, C hoặc D.`);
      }
      const opts = g.section_type === 'removed_phrases' ? g.shared_options : q?.options;
      if (!opts || !opts.A || !opts.B || !opts.C || !opts.D) {
        errors.push(`${qLabel}: thiếu đủ 4 phương án A, B, C, D.`);
      }
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors, summary: `${errors.length} lỗi schema` };
  }

  const normalized: StandardizedExamPackage = {
    schema_version: String(raw.schema_version || '1.0'),
    content_type: 'exam',
    exam_code: String(raw.exam_code || `PACK-${Date.now().toString(36).toUpperCase()}`),
    exam_title: String(raw.exam_title || raw.exam_code || 'Gói câu hỏi chuẩn hóa'),
    level: raw.level === 'thpt' ? 'thpt' : 'thcs',
    scope:
      raw.scope === 'exam_only' || raw.scope === 'reading_only' ? raw.scope : 'both',
    source_file: raw.source_file,
    groups: raw.groups.map((g: QuestionGroup) => ({
      ...g,
      level: g.level || (raw.level === 'thpt' ? 'thpt' : 'thcs'),
      scope: g.scope || (raw.scope === 'exam_only' || raw.scope === 'reading_only' ? raw.scope : 'both'),
      is_free_preview: Boolean(g.is_free_preview),
      source_exam: g.source_exam || raw.exam_title || raw.exam_code || 'Uploaded Pack',
    })),
  };

  return {
    valid: true,
    errors: [],
    summary: `${normalized.groups.length} nhóm • ${totalQuestions} câu hỏi`,
    normalized,
  };
}

export function validateVocabPackage(raw: any): ValidationResult<StandardizedVocabPackage> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['JSON phải là một object hợp lệ.'], summary: 'Lỗi cấu trúc' };
  }
  const decksRaw: any[] = Array.isArray(raw.decks)
    ? raw.decks
    : raw.id && Array.isArray(raw.cards)
      ? [raw]
      : [];

  if (decksRaw.length === 0) {
    return {
      valid: false,
      errors: ['Thiếu mảng "decks" (mỗi deck chứa danh sách thẻ "cards").'],
      summary: 'Thiếu decks',
    };
  }

  let totalCards = 0;
  const normalizedDecks: VocabDeck[] = [];

  decksRaw.forEach((d, idx) => {
    const label = d?.id ? `Bộ "${d.id}"` : `Bộ #${idx + 1}`;
    if (!d?.id || typeof d.id !== 'string') errors.push(`${label}: thiếu "id" duy nhất.`);
    if (!d?.title || typeof d.title !== 'string') errors.push(`${label}: thiếu "title".`);
    if (!Array.isArray(d?.cards) || d.cards.length === 0) {
      errors.push(`${label}: thiếu mảng "cards" hoặc chưa có thẻ từ vựng nào.`);
      return;
    }

    const cards = d.cards.map((c: any, cIdx: number) => {
      totalCards += 1;
      const cLabel = `${label} → thẻ #${cIdx + 1}`;
      if (!c?.word || typeof c.word !== 'string') errors.push(`${cLabel}: thiếu "word".`);
      if (!c?.meaning_vi || typeof c.meaning_vi !== 'string') {
        errors.push(`${cLabel}: thiếu "meaning_vi" (nghĩa tiếng Việt).`);
      }
      return {
        id: String(c?.id || `${d.id || 'deck'}-c${cIdx + 1}`),
        word: String(c?.word || '').trim(),
        phonetic: String(c?.phonetic || '').trim(),
        part_of_speech: String(c?.part_of_speech || 'n').trim(),
        meaning_vi: String(c?.meaning_vi || '').trim(),
        example_en: String(c?.example_en || '').trim(),
        example_vi: String(c?.example_vi || '').trim(),
        collocations: Array.isArray(c?.collocations) ? c.collocations.map(String) : [],
        tip: c?.tip ? String(c.tip).trim() : '',
      };
    });

    normalizedDecks.push({
      id: String(d.id || `vocab-${Date.now().toString(36)}-${idx}`),
      title: String(d.title || 'Chủ đề từ vựng').trim(),
      topic: String(d.topic || d.title || 'General').trim(),
      level: d.level === 'thpt' ? 'thpt' : 'thcs',
      description: String(d.description || '').trim(),
      is_free_preview: Boolean(d.is_free_preview),
      order_index: Number(d.order_index) || idx + 1,
      cards,
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors, summary: `${errors.length} lỗi schema` };
  }

  return {
    valid: true,
    errors: [],
    summary: `${normalizedDecks.length} chủ đề • ${totalCards} thẻ flashcard`,
    normalized: {
      schema_version: String(raw.schema_version || '1.0'),
      content_type: 'vocab',
      decks: normalizedDecks,
    },
  };
}

export function validateLessonPackage(
  raw: any,
  forcedCategory?: 'grammar' | 'reading_strategy'
): ValidationResult<StandardizedLessonPackage> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['JSON phải là một object hợp lệ.'], summary: 'Lỗi cấu trúc' };
  }
  const lessonsRaw: any[] = Array.isArray(raw.lessons)
    ? raw.lessons
    : raw.id && Array.isArray(raw.blocks)
      ? [raw]
      : [];

  if (lessonsRaw.length === 0) {
    return {
      valid: false,
      errors: ['Thiếu mảng "lessons" (mỗi bài chứa mảng "blocks" tương tác).'],
      summary: 'Thiếu lessons',
    };
  }

  let totalBlocks = 0;
  let totalQuickChecks = 0;
  const normalizedLessons: InteractiveLesson[] = [];

  lessonsRaw.forEach((l, idx) => {
    const label = l?.id ? `Bài "${l.id}"` : `Bài #${idx + 1}`;
    if (!l?.id || typeof l.id !== 'string') errors.push(`${label}: thiếu "id" duy nhất.`);
    if (!l?.title || typeof l.title !== 'string') errors.push(`${label}: thiếu "title".`);

    const category =
      forcedCategory ||
      (l?.category === 'reading_strategy' ? 'reading_strategy' : 'grammar');

    if (!Array.isArray(l?.blocks) || l.blocks.length === 0) {
      errors.push(`${label}: thiếu mảng "blocks" nội dung.`);
      return;
    }

    const blocks: LessonBlock[] = [];
    l.blocks.forEach((b: any, bIdx: number) => {
      totalBlocks += 1;
      const bLabel = `${label} → block #${bIdx + 1}`;
      if (!b?.type || !VALID_BLOCK_TYPES.has(b.type)) {
        errors.push(
          `${bLabel}: "type" phải thuộc: theory, formula, comparison, tip, quick_check.`
        );
        return;
      }
      if (b.type === 'theory') {
        if (!b.heading || !b.body) errors.push(`${bLabel} (theory): cần "heading" và "body".`);
      } else if (b.type === 'formula') {
        if (!b.title || !b.formula) errors.push(`${bLabel} (formula): cần "title" và "formula".`);
      } else if (b.type === 'comparison') {
        if (!Array.isArray(b.columns) || b.columns.length !== 2 || !Array.isArray(b.rows)) {
          errors.push(`${bLabel} (comparison): cần "columns" (2 cột) và mảng "rows".`);
        }
      } else if (b.type === 'tip') {
        if (!b.title || !b.content) errors.push(`${bLabel} (tip): cần "title" và "content".`);
      } else if (b.type === 'quick_check') {
        totalQuickChecks += 1;
        if (!b.question) errors.push(`${bLabel} (quick_check): thiếu "question".`);
        if (!OPTION_KEYS.includes(b.correct_answer)) {
          errors.push(`${bLabel} (quick_check): "correct_answer" phải là A/B/C/D.`);
        }
        if (!b.options || !b.options.A || !b.options.B || !b.options.C || !b.options.D) {
          errors.push(`${bLabel} (quick_check): thiếu đủ 4 phương án A, B, C, D.`);
        }
      }
      blocks.push(
        b.type === 'quick_check'
          ? { ...b, id: String(b.id || `${l.id || 'les'}-qc-${bIdx + 1}`) }
          : b
      );
    });

    normalizedLessons.push({
      id: String(l.id || `lesson-${Date.now().toString(36)}-${idx}`),
      category,
      title: String(l.title || 'Bài học chuyên đề').trim(),
      subtitle: String(l.subtitle || '').trim(),
      level: l.level === 'thpt' ? 'thpt' : 'thcs',
      estimated_minutes: Math.max(2, Number(l.estimated_minutes) || 8),
      is_free_preview: Boolean(l.is_free_preview),
      order_index: Number(l.order_index) || idx + 1,
      blocks,
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors, summary: `${errors.length} lỗi schema` };
  }

  return {
    valid: true,
    errors: [],
    summary: `${normalizedLessons.length} bài học • ${totalBlocks} khối (${totalQuickChecks} câu tương tác)`,
    normalized: {
      schema_version: String(raw.schema_version || '1.0'),
      content_type: 'lesson',
      lessons: normalizedLessons,
    },
  };
}

// ============================================================================
// AI STANDARDIZATION PROMPTS & SAMPLE TEMPLATES (Copy 1 chạm trong Admin)
// ============================================================================
export type BulkContentKind = 'exam' | 'vocab' | 'grammar' | 'reading_strategy';

export const AI_STANDARDIZATION_PROMPTS: Record<
  BulkContentKind,
  {
    title: string;
    subtitle: string;
    fileHint: string;
    prompt: string;
    sampleJson: unknown;
  }
> = {
  exam: {
    title: 'Đề thi 11 dạng chuẩn Vào 10 (Kho đề & Đọc hiểu)',
    subtitle:
      'File mẫu đã bao gồm ĐẦY ĐỦ cả 11 dạng bài (có đủ sub_type, chỗ trống {{1}}..{{N}}, biển báo, đọc hiểu 6 câu & điền cụm 37–40). Hãy gửi kèm file mẫu + prompt này cho AI.',
    fileHint: 'mau-chuan-11-dang-vao-10.json',
    prompt: `Bạn là biên tập viên đề thi Tiếng Anh vào lớp 10 chuẩn cấu trúc 2025 (40 câu, 11 dạng bài).
Hãy chuyển đề thi tôi gửi bên dưới thành DUY NHẤT 1 khối JSON hợp lệ (không thêm chữ giải thích ngoài JSON, không markdown thừa, bám đúng cấu trúc file mẫu đính kèm).

QUY TẮC BẮT BUỘC CHO ĐỦ 11 DẠNG BÀI:
1. "section_type" CHỈ ĐƯỢC dùng đúng 11 giá trị sau (đúng số lượng câu mỗi đề 40 câu):
   - "pronunciation" (2 group × 1 câu — gạch chân phần phát âm bằng thẻ <u>...</u>)
   - "stress" (2 group × 1 câu)
   - "language_focus" (8 group × 1 câu — đặt sub_type: "grammar_vocab" cho 7 câu NP/TV và sub_type: "communication" cho 1 câu giao tiếp)
   - "short_cloze" (1 group × 4 câu — chỗ trống trong passage_html và prompt BẮT BUỘC ghi {{1}}, {{2}}, {{3}}, {{4}}, KHÔNG ghi cứng số 13-16)
   - "ordering_pair" (1 group × 2 câu — passage_html chứa câu dẫn và 3 câu a, b, c; câu 1 xếp thứ tự, câu 2 chọn câu kết đoạn)
   - "long_cloze" (1 group × 6 câu — chỗ trống trong passage_html và prompt BẮT BUỘC ghi {{1}} đến {{6}})
   - "sentence_transform" (2 group × 1 câu — viết lại câu đồng nghĩa)
   - "sentence_building" (2 group × 1 câu — dựng câu từ gợi ý)
   - "sign_notice" (2 group × 1 câu — đặt sub_type: "sign" kèm media_url cho biển báo hình ảnh, và sub_type: "notice" kèm notice_box: {"title": "...", "body": "..."} cho thông báo chữ)
   - "reading_comp" (1 group × 6 câu — đoạn văn đặt trong passage_html dùng thẻ <p>...</p>, từ hỏi nghĩa bọc trong <b><u>...</u></b>)
   - "removed_phrases" (1 group × 4 câu — chỗ trống trong passage_html ghi {{1}}..{{4}}, đưa 4 phương án A-D chung vào "shared_options" ở cấp group và đặt "options": null ở từng câu trong "questions")
2. Mỗi "id" của group và question là chuỗi không dấu duy nhất theo mã đề (VD: "pt17-pron-1", "pt17-pron-1-q1").
3. Trường "scope": đặt "both" (dùng chung Kho đề & Gói Đọc hiểu), "exam_only" (chỉ thi thử), hoặc "reading_only" (chỉ bài luyện đọc).
4. Mỗi câu đều phải có "explanation" giải thích ngắn gọn, rõ ràng bằng tiếng Việt.
5. Nếu bạn tải file "mau-chuan-11-dang-vao-10.json" gửi kèm prompt này, hãy giữ y nguyên cấu trúc trường JSON của cả 11 dạng bài đó.

Nội dung đề cần chuẩn hóa:
[DÁN ĐỀ THI WORD/PDF CỦA BẠN VÀO ĐÂY]`,
    sampleJson: {
      schema_version: '1.0',
      content_type: 'exam',
      exam_code: 'PT17-TEMPLATE',
      exam_title: 'Practice Test 17 — Đề mẫu đủ 11 dạng chuẩn 2025',
      level: 'thcs',
      scope: 'both',
      groups: [
        {
          id: 'pt17-pron-1',
          section_type: 'pronunciation',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-pron-1-q1',
              order_in_group: 1,
              prompt:
                'Choose the word whose underlined part differs from the other three in pronunciation.',
              options: {
                A: 'sust<u>ai</u>n',
                B: 'maint<u>ai</u>n',
                C: 'cert<u>ai</u>n',
                D: 'merm<u>ai</u>d',
              },
              correct_answer: 'C',
              explanation:
                "'ai' trong 'certain' phát âm là /ə/, các từ còn lại phát âm là /eɪ/.",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-stress-1',
          section_type: 'stress',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-stress-1-q1',
              order_in_group: 1,
              prompt:
                'Choose the word that differs from the other three in the position of primary stress.',
              options: {
                A: 'artisan',
                B: 'handicraft',
                C: 'preserve',
                D: 'heritage',
              },
              correct_answer: 'C',
              explanation:
                "'preserve' có trọng âm rơi vào âm tiết 2 (/prɪˈzɜːv/); các từ còn lại ('artisan', 'handicraft', 'heritage') rơi vào âm tiết 1.",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-lf-1',
          section_type: 'language_focus',
          sub_type: 'grammar_vocab',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-lf-1-q1',
              order_in_group: 1,
              prompt: 'I wish I ______ enough time to visit Bat Trang pottery village this weekend.',
              options: { A: 'have', B: 'had', C: 'will have', D: 'am having' },
              correct_answer: 'B',
              explanation: 'Câu ước trái với hiện tại lùi về Quá khứ đơn → dùng "had".',
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-lf-comm-1',
          section_type: 'language_focus',
          sub_type: 'communication',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-lf-comm-1-q1',
              order_in_group: 1,
              prompt: '- "Would you like to join our English club this Sunday?"\n- "______"',
              options: {
                A: "Yes, I'd love to.",
                B: 'You are welcome.',
                C: 'Never mind.',
                D: 'Congratulations!',
              },
              correct_answer: 'A',
              explanation: "Đáp lại lời mời 'Would you like to...?' lịch sự bằng 'Yes, I'd love to.'",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-short-cloze',
          section_type: 'short_cloze',
          sub_type: 'announcement',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_title: 'SCHOOL GREEN DAY ANNOUNCEMENT',
          passage_genre: 'announcement',
          passage_html:
            '<p>Dear students, our school is organizing Green Day {{1}} Saturday morning. Please bring reusable bottles and wear {{2}} comfortable T-shirt. Volunteers will help {{3}} plastic waste around the yard and plant young trees. Let us work together to make our school {{4}} cleaner and greener!</p>',
          shared_options: null,
          questions: [
            {
              id: 'pt17-short-cloze-q1',
              order_in_group: 1,
              prompt: 'Blank {{1}}',
              options: { A: 'in', B: 'on', C: 'at', D: 'for' },
              correct_answer: 'B',
              explanation: "Trước thứ trong tuần / buổi của thứ ('Saturday morning') dùng giới từ 'on'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-short-cloze-q2',
              order_in_group: 2,
              prompt: 'Blank {{2}}',
              options: { A: 'a', B: 'an', C: 'the', D: 'Ø (no article)' },
              correct_answer: 'A',
              explanation: "'comfortable T-shirt' là danh từ đếm được số ít bắt đầu bằng phụ âm → dùng 'a'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-short-cloze-q3',
              order_in_group: 3,
              prompt: 'Blank {{3}}',
              options: { A: 'collect', B: 'collecting', C: 'collected', D: 'collection' },
              correct_answer: 'A',
              explanation: "Cấu trúc 'help + V (nguyên thể)' → 'help collect'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-short-cloze-q4',
              order_in_group: 4,
              prompt: 'Blank {{4}}',
              options: { A: 'much', B: 'many', C: 'few', D: 'most' },
              correct_answer: 'A',
              explanation: "Nhấn mạnh trước tính từ so sánh hơn ('cleaner') dùng 'much'.",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-ordering',
          section_type: 'ordering_pair',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_title: null,
          passage_genre: null,
          passage_html:
            "<p class='mb-3'>Last Sunday, our class took part in a community clean-up day near Hoan Kiem Lake. ______</p><div class='space-y-1.5 pl-3 border-l-2 border-indigo-200'><p><b>a.</b> Finally, we sorted the recyclable bottles and handed them to the local recycling centre.</p><p><b>b.</b> First, we divided into small groups and received gloves and biodegradable bags.</p><p><b>c.</b> Next, we walked along the footpaths to pick up litter and dry leaves.</p></div>",
          shared_options: null,
          questions: [
            {
              id: 'pt17-ordering-q1',
              order_in_group: 1,
              prompt:
                'Put the sentences (a–c) in the correct order, then fill in the blank to make a logical text.',
              options: { A: 'a-b-c', B: 'b-c-a', C: 'c-b-a', D: 'b-a-c' },
              correct_answer: 'B',
              explanation: 'Trình tự logic theo từ nối: First (b) → Next (c) → Finally (a).',
              shuffle_options: true,
            },
            {
              id: 'pt17-ordering-q2',
              order_in_group: 2,
              prompt: 'Choose the sentence that can end the text above most appropriately.',
              options: {
                A: 'Although we were tired, everyone felt proud of contributing to a cleaner city.',
                B: 'Hoan Kiem Lake is located in the centre of Ha Noi.',
                C: 'Many students forgot to bring their notebooks to class.',
                D: 'Plastic bags are very cheap to buy at supermarkets.',
              },
              correct_answer: 'A',
              explanation: 'Câu A tổng kết cảm xúc tự hào của cả lớp sau hoạt động dọn vệ sinh cộng đồng.',
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-long-cloze',
          section_type: 'long_cloze',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_title: 'Healthy Study Habits for Teenagers',
          passage_genre: 'article',
          passage_html:
            '<p>Preparing for the grade 10 entrance exam can be stressful, so teenagers need to build {{1}} study habits. First, creating a daily timetable helps students manage their time {{2}} and avoid staying up too late.</p><p>Second, taking short breaks every 45 minutes allows the brain to {{3}} information better. During breaks, students should stand up, stretch, or drink water {{4}} scrolling through social media.</p><p>Finally, getting at least eight hours of sleep each night plays a {{5}} role in keeping memory sharp. When students balance revision and rest, they feel more {{6}} on exam day.</p>',
          shared_options: null,
          questions: [
            {
              id: 'pt17-long-cloze-q1',
              order_in_group: 1,
              prompt: 'Blank {{1}}',
              options: { A: 'healthy', B: 'health', C: 'healthily', D: 'unhealthy' },
              correct_answer: 'A',
              explanation: "Trước cụm danh từ 'study habits' cần tính từ mang nghĩa tích cực → 'healthy'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-long-cloze-q2',
              order_in_group: 2,
              prompt: 'Blank {{2}}',
              options: { A: 'effect', B: 'effective', C: 'effectively', D: 'effectiveness' },
              correct_answer: 'C',
              explanation: "Bổ nghĩa cho động từ 'manage their time' cần trạng từ → 'effectively'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-long-cloze-q3',
              order_in_group: 3,
              prompt: 'Blank {{3}}',
              options: { A: 'process', B: 'destroy', C: 'forget', D: 'cancel' },
              correct_answer: 'A',
              explanation: "'process information' (xử lý thông tin) phù hợp ngữ cảnh học tập.",
              shuffle_options: true,
            },
            {
              id: 'pt17-long-cloze-q4',
              order_in_group: 4,
              prompt: 'Blank {{4}}',
              options: { A: 'instead of', B: 'because of', C: 'in spite of', D: 'thanks to' },
              correct_answer: 'A',
              explanation: "'instead of + V-ing' nghĩa là thay vì lướt mạng xã hội.",
              shuffle_options: true,
            },
            {
              id: 'pt17-long-cloze-q5',
              order_in_group: 5,
              prompt: 'Blank {{5}}',
              options: { A: 'vital', B: 'tiny', C: 'weak', D: 'boring' },
              correct_answer: 'A',
              explanation: "Cụm cố định: 'play a vital role in' (đóng vai trò thiết yếu trong).",
              shuffle_options: true,
            },
            {
              id: 'pt17-long-cloze-q6',
              order_in_group: 6,
              prompt: 'Blank {{6}}',
              options: { A: 'confident', B: 'confidence', C: 'confidently', D: 'confide' },
              correct_answer: 'A',
              explanation: "Sau động từ nối 'feel more' cần tính từ → 'confident'.",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-trans-1',
          section_type: 'sentence_transform',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-trans-1-q1',
              order_in_group: 1,
              prompt: '"Where did you buy this English dictionary?" Nam asked Lan.',
              options: {
                A: 'Nam asked Lan where she had bought that English dictionary.',
                B: 'Nam asked Lan where did she buy that English dictionary.',
                C: 'Nam asked Lan where she bought this English dictionary.',
                D: 'Nam asked Lan if she had bought that English dictionary.',
              },
              correct_answer: 'A',
              explanation:
                'Câu hỏi Wh- tường thuật: không đảo trợ động từ, lùi Quá khứ đơn → Quá khứ hoàn thành (had bought), đổi this → that.',
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-build-1',
          section_type: 'sentence_building',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-build-1-q1',
              order_in_group: 1,
              prompt: 'Although / weather / bad / they / decide / go / picnic',
              options: {
                A: 'Although the weather was bad, they decided to go for a picnic.',
                B: 'Although the weather was bad, but they decided to go for a picnic.',
                C: 'Although the weather is bad, they decided going for a picnic.',
                D: 'Although bad weather, they decided to go for a picnic.',
              },
              correct_answer: 'A',
              explanation:
                "Không dùng 'but' cùng với 'Although'; sau 'decide' dùng 'to V' → 'decided to go for a picnic'.",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-sign-1',
          section_type: 'sign_notice',
          sub_type: 'sign',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: '/exam-media/pt1-q29-no-bicycles.jpg',
          notice_box: null,
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-sign-1-q1',
              order_in_group: 1,
              prompt: 'What does this sign say?',
              options: {
                A: 'You can park your bicycle here.',
                B: 'Only cyclists can enter this lane.',
                C: 'Riding bicycles is prohibited in this area.',
                D: 'Bicycles must be repaired here.',
              },
              correct_answer: 'C',
              explanation: 'Biển báo cấm xe đạp (thay media_url bằng ảnh bạn tải lên ở mục Chọn ảnh).',
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-notice-1',
          section_type: 'sign_notice',
          sub_type: 'notice',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: {
            title: 'LIBRARY NOTICE',
            body: 'QUIET ZONE\nPLEASE SWITCH ALL MOBILE PHONES TO SILENT MODE',
          },
          passage_html: null,
          passage_title: null,
          passage_genre: null,
          shared_options: null,
          questions: [
            {
              id: 'pt17-notice-1-q1',
              order_in_group: 1,
              prompt: 'What does the notice ask visitors to do?',
              options: {
                A: 'Leave their mobile phones at home.',
                B: 'Turn their mobile phones to silent mode and keep quiet.',
                C: 'Buy a new phone at the library desk.',
                D: 'Only make phone calls in the reading area.',
              },
              correct_answer: 'B',
              explanation: "Thông báo yêu cầu giữ yên lặng và chuyển điện thoại sang chế độ im lặng ('silent mode').",
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-reading',
          section_type: 'reading_comp',
          sub_type: null,
          scope: 'both',
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_title: 'Traditional Craft Villages in Ha Noi',
          passage_genre: 'culture',
          passage_html:
            '<p>Ha Noi is famous not only for its historic lakes and street food, but also for hundreds of traditional craft villages. Villages like Bat Trang (pottery) and Van Phuc (silk) have <b><u>preserved</u></b> their unique skills for centuries. In these communities, elderly artisans pass down techniques to younger generations so that cultural heritage stays alive.</p><p>In recent years, many craft villages have opened workshops where visitors can try shaping clay or weaving silk by hand. This form of cultural tourism brings extra income to local families and helps young people appreciate <b><u>ancient</u></b> crafts. However, artisans also face challenges such as competition from cheap factory-made goods.</p>',
          shared_options: null,
          questions: [
            {
              id: 'pt17-reading-q1',
              order_in_group: 1,
              prompt: 'The word <u>preserved</u> in paragraph 1 is CLOSEST in meaning to ______.',
              options: { A: 'protected', B: 'forgot', C: 'damaged', D: 'replaced' },
              correct_answer: 'A',
              explanation: "'preserve' (bảo tồn, gìn giữ) đồng nghĩa với 'protect'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-reading-q2',
              order_in_group: 2,
              prompt: 'According to the passage, what is Van Phuc village famous for?',
              options: { A: 'Pottery', B: 'Silk', C: 'Wood carvings', D: 'Street food' },
              correct_answer: 'B',
              explanation: "Đoạn 1 nêu rõ: 'Van Phuc (silk)'.",
              shuffle_options: true,
            },
            {
              id: 'pt17-reading-q3',
              order_in_group: 3,
              prompt: 'The word <u>ancient</u> in paragraph 2 is OPPOSITE in meaning to ______.',
              options: { A: 'old', B: 'traditional', C: 'modern', D: 'historic' },
              correct_answer: 'C',
              explanation: "'ancient' (cổ xưa) trái nghĩa với 'modern' (hiện đại).",
              shuffle_options: true,
            },
            {
              id: 'pt17-reading-q4',
              order_in_group: 4,
              prompt: 'Which of the following is NOT true according to the passage?',
              options: {
                A: 'Visitors can try making pottery at workshops.',
                B: 'Cultural tourism creates additional income for local families.',
                C: 'Artisans never face competition from factory-made goods.',
                D: 'Elderly artisans pass skills down to younger generations.',
              },
              correct_answer: 'C',
              explanation: "Câu cuối đoạn 2 nói nghệ nhân ĐANG đối mặt với cạnh tranh từ hàng công nghiệp giá rẻ → C sai.",
              shuffle_options: true,
            },
            {
              id: 'pt17-reading-q5',
              order_in_group: 5,
              prompt: 'What helps young people appreciate traditional crafts today?',
              options: {
                A: 'Hands-on workshops and cultural tourism',
                B: 'Cheap factory-made products',
                C: 'Closing old villages',
                D: 'Moving away from Ha Noi',
              },
              correct_answer: 'A',
              explanation: 'Các xưởng trải nghiệm và du lịch văn hóa giúp người trẻ trân trọng nghề thủ công.',
              shuffle_options: true,
            },
            {
              id: 'pt17-reading-q6',
              order_in_group: 6,
              prompt: 'What is the main idea of the passage?',
              options: {
                A: 'Ha Noi only has street food and lakes.',
                B: 'Traditional craft villages in Ha Noi are preserving heritage while adapting to modern tourism.',
                C: 'Silk is more expensive than pottery.',
                D: 'All craft villages have closed down.',
              },
              correct_answer: 'B',
              explanation: 'Toàn bài nói về việc bảo tồn làng nghề truyền thống và phát triển du lịch trải nghiệm tại Hà Nội.',
              shuffle_options: true,
            },
          ],
        },
        {
          id: 'pt17-removed',
          section_type: 'removed_phrases',
          sub_type: null,
          is_free_preview: false,
          source_exam: 'Practice Test 17',
          media_url: null,
          notice_box: null,
          passage_title: 'Urban Green Spaces',
          passage_genre: 'environment',
          passage_html:
            '<p>Parks and green spaces are essential for every modern city. Trees absorb carbon dioxide and release oxygen, {{1}}. In addition, shaded walkways encourage residents to walk or jog every morning. {{2}}</p><p>Green spaces also strengthen community bonds. Families gather on weekends to have picnics, {{3}}. For these reasons, city planners should invest more in public parks {{4}}.</p>',
          shared_options: {
            A: 'while children play safely away from busy traffic',
            B: 'which helps reduce air pollution and cool down city streets',
            C: 'so that future generations can enjoy a healthier environment',
            D: 'Regular outdoor exercise reduces stress and improves heart health.',
          },
          questions: [
            {
              id: 'pt17-removed-q1',
              order_in_group: 1,
              prompt: 'Blank {{1}}',
              options: null,
              correct_answer: 'B',
              explanation: "Mệnh đề quan hệ nối tiếp sau dấu phẩy giải thích lợi ích của cây xanh → B ('which helps...').",
              shuffle_options: true,
            },
            {
              id: 'pt17-removed-q2',
              order_in_group: 2,
              prompt: 'Blank {{2}}',
              options: null,
              correct_answer: 'D',
              explanation: 'Đứng sau dấu chấm (đầu câu mới viết hoa) và nối tiếp ý đi bộ/chạy bộ buổi sáng → D.',
              shuffle_options: true,
            },
            {
              id: 'pt17-removed-q3',
              order_in_group: 3,
              prompt: 'Blank {{3}}',
              options: null,
              correct_answer: 'A',
              explanation: "Nối sau dấu phẩy đối chiếu hoạt động của gia đình và trẻ em → A ('while children play...').",
              shuffle_options: true,
            },
            {
              id: 'pt17-removed-q4',
              order_in_group: 4,
              prompt: 'Blank {{4}}',
              options: null,
              correct_answer: 'C',
              explanation: "Mệnh đề chỉ mục đích 'so that...' hoàn chỉnh câu kết bài → C.",
              shuffle_options: true,
            },
          ],
        },
      ],
    },
  },

  vocab: {
    title: 'Bộ thẻ Từ vựng Flashcard (Gói Từ vựng + Ngữ pháp)',
    subtitle:
      'Dán danh sách từ vựng Unit/Chủ đề vào AI để sinh file Flashcard chuẩn có phiên âm IPA, loại từ, ví dụ song ngữ, collocations & mẹo thi.',
    fileHint: 'mau-tu-vung-flashcard.json',
    prompt: `Bạn là giáo viên Tiếng Anh lớp 9 chuyên luyện thi vào 10.
Hãy chuyển danh sách từ vựng / chủ đề tôi cung cấp thành DUY NHẤT 1 khối JSON hợp lệ để nhập vào hệ thống Flashcard.

QUY TẮC BẮT BUỘC:
1. "content_type" phải là "vocab", chứa mảng "decks" (có thể 1 hoặc nhiều chủ đề trong 1 file).
2. Mỗi deck có "id" không dấu duy nhất (VD: "vocab-u2-city-life"), "level": "thcs" hoặc "thpt", "is_free_preview": false (đặt true nếu muốn cho học sinh xem thử miễn phí).
3. Mỗi card cần đủ: "id", "word", "phonetic" (IPA chuẩn), "part_of_speech" (n / v / adj / adv / phr.v), "meaning_vi", "example_en" (câu ví dụ sát chương trình lớp 9), "example_vi", "collocations" (mảng 2-3 cụm từ hay gặp), "tip" (mẹo nhớ/bẫy thi vào 10).

Danh sách từ vựng cần chuẩn hóa:
[DÁN DANH SÁCH TỪ VỰNG CỦA BẠN VÀO ĐÂY]`,
    sampleJson: {
      schema_version: '1.0',
      content_type: 'vocab',
      decks: [
        {
          id: 'vocab-u2-city-life',
          title: 'Unit 2: City Life (Cuộc sống đô thị)',
          topic: 'City Life',
          level: 'thcs',
          description:
            'Từ vựng trọng tâm Unit 2 Tiếng Anh 9 về giao thông, tiện ích đô thị và cụm động từ hay thi vào 10.',
          is_free_preview: false,
          order_index: 2,
          cards: [
            {
              id: 'vc-u2-1',
              word: 'bustling',
              phonetic: '/ˈbʌs.lɪŋ/',
              part_of_speech: 'adj',
              meaning_vi: 'nhộn nhịp, tấp nập',
              example_en: 'Ha Noi is a bustling city with vibrant street markets.',
              example_vi: 'Hà Nội là một thành phố nhộn nhịp với những khu chợ đường phố sôi động.',
              collocations: ['bustling city', 'bustling market'],
              tip: "Chữ 't' trong bustling là âm câm (/ˈbʌs.lɪŋ/).",
            },
            {
              id: 'vc-u2-2',
              word: 'traffic congestion',
              phonetic: '/ˈtræf.ɪk kənˈdʒes.tʃən/',
              part_of_speech: 'n',
              meaning_vi: 'tắc nghẽn giao thông',
              example_en: 'Public transport helps reduce traffic congestion during rush hour.',
              example_vi: 'Giao thông công cộng giúp giảm tắc nghẽn giao thông vào giờ cao điểm.',
              collocations: ['heavy traffic congestion', 'reduce traffic congestion'],
              tip: "Đồng nghĩa với 'traffic jam' trong câu hỏi CLOSEST in meaning.",
            },
            {
              id: 'vc-u2-3',
              word: 'commute',
              phonetic: '/kəˈmjuːt/',
              part_of_speech: 'v',
              meaning_vi: 'đi làm / đi học hằng ngày (quãng đường xa)',
              example_en: 'Many office workers commute to the city centre by metro every morning.',
              example_vi: 'Nhiều nhân viên văn phòng đi tàu điện ngầm vào trung tâm thành phố làm việc mỗi sáng.',
              collocations: ['commute to work', 'daily commute', 'commuter (n)'],
              tip: "Trọng âm rơi vào âm tiết 2 (/kəˈmjuːt/).",
            },
            {
              id: 'vc-u2-4',
              word: 'come down with',
              phonetic: '/kʌm daʊn wɪð/',
              part_of_speech: 'phr.v',
              meaning_vi: 'bị ốm, mắc bệnh nhẹ (cảm, cúm)',
              example_en: 'She came down with a bad cold after walking in the rain.',
              example_vi: 'Cô ấy bị cảm nặng sau khi đi bộ dưới trời mưa.',
              collocations: ['come down with a cold', 'come down with the flu'],
              tip: 'Cụm động từ 3 từ cực hay ra ở câu 5–12 đề vào 10.',
            },
          ],
        },
      ],
    },
  },

  grammar: {
    title: 'Bài học Ngữ pháp Interactive (Gói Từ vựng + Ngữ pháp)',
    subtitle:
      'File mẫu chứa đủ cả 5 loại khối tương tác (theory, formula, comparison, tip, quick_check) để AI sinh bài giảng sinh động, không khô khan.',
    fileHint: 'mau-ngu-phap-interactive.json',
    prompt: `Bạn là giáo viên luyện thi vào lớp 10 Tiếng Anh giỏi sư phạm.
Hãy chuyển tài liệu ngữ pháp tôi gửi thành DUY NHẤT 1 khối JSON hợp lệ dạng Interactive Post (bám đúng cấu trúc file mẫu có đủ 5 loại block).

QUY TẮC BẮT BUỘC:
1. "content_type" phải là "lesson", mảng "lessons" có "category": "grammar".
2. Mảng "blocks" kết hợp đủ 5 loại khối sau:
   - { "type": "theory", "heading": "...", "body": "...", "bullets": ["...", "..."] }
   - { "type": "formula", "title": "...", "formula": "...", "note": "...", "examples": [{"en": "...", "vi": "..."}] }
   - { "type": "comparison", "title": "...", "columns": ["Cột 1", "Cột 2"], "rows": [["...", "..."]] }
   - { "type": "tip", "title": "...", "content": "..." }
   - { "type": "quick_check", "id": "qc-1", "question": "...", "options": {"A":"...","B":"...","C":"...","D":"..."}, "correct_answer": "B", "explanation": "..." }
3. Mỗi bài NÊN có ít nhất 2 khối "quick_check" xen kẽ để học sinh tương tác kiểm tra ngay trong lúc học.

Tài liệu ngữ pháp cần chuẩn hóa:
[DÁN NỘI DUNG NGỮ PHÁP CỦA BẠN VÀO ĐÂY]`,
    sampleJson: {
      schema_version: '1.0',
      content_type: 'lesson',
      lessons: [
        {
          id: 'gram-reported-speech',
          category: 'grammar',
          title: 'Câu tường thuật (Reported Speech)',
          subtitle:
            'Quy tắc lùi thì, đổi trạng từ và câu hỏi Yes/No, Wh-question trong đề thi vào 10',
          level: 'thcs',
          estimated_minutes: 9,
          is_free_preview: false,
          order_index: 2,
          blocks: [
            {
              type: 'theory',
              heading: '1. Nguyên tắc 3 bước đổi câu trực tiếp → gián tiếp',
              body: 'Khi động từ tường thuật ở quá khứ (said, told, asked), học sinh kiểm tra đủ 3 yếu tố sau để không bao giờ mất điểm câu viết lại:',
              bullets: [
                'Đổi đại từ nhân xưng & tính từ sở hữu theo người nói và người nghe.',
                'Lùi một thì động từ (Hiện tại đơn → Quá khứ đơn, Hiện tại tiếp diễn → Quá khứ tiếp diễn, will → would, can → could).',
                'Đổi trạng từ chỉ thời gian/nơi chốn: now → then, today → that day, tomorrow → the next day, here → there.',
              ],
            },
            {
              type: 'formula',
              title: 'Công thức câu hỏi tường thuật (Cực hay ra thi)',
              formula: 'S + asked (O) + if / whether / Wh-word + S + V(lùi thì)',
              note: 'KHÔNG đảo trợ động từ (do/does/did) lên trước chủ ngữ như câu hỏi trực tiếp!',
              examples: [
                {
                  en: 'She asked me where I lived.',
                  vi: 'Cô ấy hỏi tôi sống ở đâu (KHÔNG viết: where did I live).',
                },
                {
                  en: 'Nam asked if I would attend the English club the next day.',
                  vi: 'Nam hỏi liệu hôm sau tôi có tham gia câu lạc bộ Tiếng Anh không.',
                },
              ],
            },
            {
              type: 'comparison',
              title: '2. Bảng đổi nhanh thì và trạng từ hay gặp nhất',
              columns: ['Câu trực tiếp (Direct)', 'Câu tường thuật (Reported)'],
              rows: [
                ['am / is / are → V(s/es)', 'was / were → V2/ed'],
                ['will / can / may', 'would / could / might'],
                ['this / these / here', 'that / those / there'],
                ['tomorrow / yesterday', 'the next day / the day before'],
              ],
            },
            {
              type: 'tip',
              title: 'Mẹo tránh bẫy câu hỏi tường thuật trong đề trắc nghiệm',
              content:
                'Khi thấy 4 phương án A–D, hãy loại ngay các đáp án còn chứa "did / do / does" đứng ngay sau từ để hỏi (VD: "asked me where did I go" → SAI chắc chắn) và loại các đáp án quên đổi "this → that" hoặc "tomorrow → the following day".',
            },
            {
              type: 'quick_check',
              id: 'qc-rs-1',
              question: 'My teacher asked me ______ I had revised for the mock test.',
              options: { A: 'that', B: 'whether', C: 'what', D: 'did' },
              correct_answer: 'B',
              explanation: 'Câu hỏi Yes/No tường thuật dùng if hoặc whether + S + V(lùi thì).',
            },
            {
              type: 'quick_check',
              id: 'qc-rs-2',
              question: 'Chọn câu tường thuật đúng: "When will the train leave?" she asked.',
              options: {
                A: 'She asked when will the train leave.',
                B: 'She asked when would the train leave.',
                C: 'She asked when the train would leave.',
                D: 'She asked if the train would leave.',
              },
              correct_answer: 'C',
              explanation: 'Giữ trật tự S + V (the train would leave) và lùi will → would.',
            },
          ],
        },
      ],
    },
  },

  reading_strategy: {
    title: 'Bài học Chiến thuật Đọc hiểu (Gói Đọc hiểu)',
    subtitle:
      'File mẫu chứa đủ cả 5 loại khối tương tác (theory, formula, comparison, tip, quick_check) cho lý thuyết và mẹo làm bài Đọc hiểu.',
    fileHint: 'mau-chien-thuat-doc-hieu.json',
    prompt: `Bạn là giáo viên Tiếng Anh lớp 9 chuyên luyện thi vào 10.
Hãy chuyển tài liệu chiến thuật / phương pháp làm bài Đọc hiểu tôi gửi thành DUY NHẤT 1 khối JSON hợp lệ dạng Interactive Post.

QUY TẮC BẮT BUỘC:
1. "content_type" phải là "lesson", mảng "lessons" có "category": "reading_strategy".
2. Sử dụng linh hoạt đủ 5 loại block: "theory", "formula", "comparison", "tip", "quick_check" (có ít nhất 2 câu "quick_check" thực hành mẹo vừa học).

Tài liệu chiến thuật đọc hiểu cần chuẩn hóa:
[DÁN NỘI DUNG CHIẾN THUẬT CỦA BẠN VÀO ĐÂY]`,
    sampleJson: {
      schema_version: '1.0',
      content_type: 'lesson',
      lessons: [
        {
          id: 'read-strat-ordering',
          category: 'reading_strategy',
          title: 'Mẹo ăn trọn 2 câu Sắp xếp đoạn văn (Câu 17–18)',
          subtitle:
            'Bắt mạch từ nối First / Next / Finally và loại trừ câu lạc đề chỉ trong 30 giây',
          level: 'thcs',
          estimated_minutes: 6,
          is_free_preview: false,
          order_index: 2,
          blocks: [
            {
              type: 'theory',
              heading: '1. Bắt từ nối trình tự trước khi dịch nghĩa',
              body: 'Dạng bài 17–18 không yêu cầu dịch từng từ. Chỉ cần tìm các từ tín hiệu mạch văn để xếp 3 câu a–b–c siêu tốc:',
              bullets: [
                'Mở đầu: First, At first, One day, When I started...',
                'Phát triển: Then, Next, After that, Moreover, However...',
                'Kết thúc: Finally, In the end, As a result...',
              ],
            },
            {
              type: 'formula',
              title: 'Chuỗi mạch văn chuẩn của dạng Câu 17',
              formula: 'Câu dẫn đề bài → (Mở đầu: First/One day) → (Diễn biến: Next/Then) → (Kết quả: Finally)',
              note: 'Luôn kiểm tra đại từ (it, they, this, there) ở câu sau phải khớp với danh từ xuất hiện ở câu liền trước.',
              examples: [
                {
                  en: 'First, we visited Ha Long Bay. Once there, we took a boat trip.',
                  vi: "'Once there' (khi đến đó) chắc chắn đứng ngay sau câu nhắc tới 'Ha Long Bay'.",
                },
              ],
            },
            {
              type: 'comparison',
              title: '2. Phân biệt câu kết đoạn ĐÚNG và câu bẫy ở Câu 18',
              columns: ['Câu kết đoạn ĐÚNG (Nên chọn)', 'Câu bẫy (Loại ngay)'],
              rows: [
                ['Tổng kết cảm xúc, bài học hoặc kết quả chung của cả đoạn', 'Đưa thêm thông tin mới tinh không liên quan sự việc'],
                ['Đồng nhất thì và chủ ngữ với các câu phía trên', 'Nói trái ngược cảm xúc (đoạn vui nhưng kết lại chê bai)'],
              ],
            },
            {
              type: 'tip',
              title: 'Mẹo kiểm tra ngược trong 5 giây',
              content:
                'Sau khi chọn đáp án (VD: b-c-a), hãy đọc nhẩm nhanh 3 từ đầu của mỗi câu nối liền với câu dẫn — nếu nghe trơn tru theo trục thời gian là chắc chắn ăn trọn điểm.',
            },
            {
              type: 'quick_check',
              id: 'qc-ord-1',
              question:
                'Cho 3 câu: (a) Finally, we planted 20 young trees. (b) First, our class cleaned up the yard. (c) Next, we dug small holes. Thứ tự đúng là:',
              options: { A: 'a-b-c', B: 'b-c-a', C: 'c-b-a', D: 'b-a-c' },
              correct_answer: 'B',
              explanation: 'Dựa vào từ nối trình tự: First (b) → Next (c) → Finally (a).',
            },
            {
              type: 'quick_check',
              id: 'qc-ord-2',
              question: 'Câu nào phù hợp nhất để kết thúc đoạn văn trồng cây ở trên?',
              options: {
                A: 'Trees need sunlight to grow in forests.',
                B: 'Everyone felt happy to make our school greener.',
                C: 'Our school library opens at 7 a.m. every day.',
                D: 'Plastic bottles are harmful to rivers.',
              },
              correct_answer: 'B',
              explanation: 'Câu B tổng kết cảm xúc và ý nghĩa chung của buổi trồng cây tại trường.',
            },
          ],
        },
      ],
    },
  },
};
