import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { EXAM_BLUEPRINT_2025 } from '../src/config/blueprint';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PACKAGE_LABELS,
  getPackagePrice,
} from '../src/config/packages';
import {
  buildRandomFullExamSections,
  buildTrackPracticeSections,
  buildWrongReviewSections,
  computeStreak,
  getActiveWrongGroupIds,
  getTodayISO,
  gradeAttempt,
  renderSectionGroups,
  smartPickGroups,
} from '../src/lib/examEngine';
import type {
  ActivationCodeRecord,
  BankPaymentSettings,
  ClassAnalyticsResponse,
  Classroom,
  EducationLevel,
  ExamAttempt,
  InteractiveLesson,
  LessonCategory,
  LessonProgressRecord,
  OptionKey,
  OrderRecord,
  PackageCode,
  QuestionGroup,
  SectionType,
  StandardizedExamPackage,
  StandardizedLessonPackage,
  StandardizedVocabPackage,
  StudentProgressRow,
  StudyTrackId,
  UserEntitlements,
  UserProfile,
  VocabDeck,
  VocabMasteryStatus,
} from '../src/types/exam';

interface StoredUser extends UserProfile {
  password: string;
}

interface AnswerLog {
  user_id: string;
  group_id: string;
  question_id: string;
  section_type: SectionType;
  is_correct: boolean;
  answered_at: string;
}

interface ClassMembership {
  class_id: string;
  student_id: string;
  joined_at: string;
}

interface StoredVocabProgress {
  user_id: string;
  deck_id: string;
  card_id: string;
  status: VocabMasteryStatus;
  updated_at: string;
}

interface StoredLessonProgress extends LessonProgressRecord {
  user_id: string;
}

interface StoredUserPackage {
  user_id: string;
  package_code: PackageCode;
  source: string;
  expires_at: string | null;
  created_at: string;
}

interface LocalDatabase {
  users: StoredUser[];
  groups: QuestionGroup[];
  attempts: ExamAttempt[];
  answer_logs: AnswerLog[];
  classes?: Classroom[];
  class_members?: ClassMembership[];
  vocab_decks?: VocabDeck[];
  interactive_lessons?: InteractiveLesson[];
  vocab_progress?: StoredVocabProgress[];
  lesson_progress?: StoredLessonProgress[];
  user_packages?: StoredUserPackage[];
  activation_codes?: ActivationCodeRecord[];
  orders?: OrderRecord[];
  payment_settings?: BankPaymentSettings;
}

const VALID_SECTIONS = new Set<SectionType>(EXAM_BLUEPRINT_2025.map((b) => b.section_type));
const VALID_PACKAGES = new Set<PackageCode>(['vocab_grammar', 'reading', 'exam_bank', 'combo']);
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const FREE_PREVIEW_GROUP_IDS = new Set([
  'pt1-reading',
  'pt1-short-cloze',
  'pt1-sign-1',
  'pt1-notice-1',
  'pt1-ordering',
  'pt1-removed',
]);

function sanitizeUser(u: StoredUser): UserProfile {
  const { password: _pw, ...profile } = u;
  const streak = computeStreak(u.practice_dates || []);
  return {
    ...profile,
    current_streak: streak.current,
    longest_streak: Math.max(profile.longest_streak || 0, streak.longest),
  };
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 25 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function computeLocalEntitlements(db: LocalDatabase, userId: string): UserEntitlements {
  const user = db.users.find((u) => u.id === userId);
  if (user && (user.role === 'admin' || user.role === 'teacher')) {
    return {
      unlocked: ['vocab_grammar', 'reading', 'exam_bank', 'combo'],
      has_vocab_grammar: true,
      has_reading: true,
      has_exam_bank: true,
      has_combo: true,
      sources: [
        {
          package_code: 'combo',
          via: 'admin',
          label: user.role === 'admin' ? 'Tài khoản Quản trị viên IEC' : 'Tài khoản Giáo viên IEC',
          expires_at: null,
        },
      ],
    };
  }

  const unlockedSet = new Set<PackageCode>();
  const sources: UserEntitlements['sources'] = [];
  const now = Date.now();

  for (const up of db.user_packages || []) {
    if (up.user_id !== userId) continue;
    if (up.expires_at && new Date(up.expires_at).getTime() < now) continue;
    unlockedSet.add(up.package_code);
    sources.push({
      package_code: up.package_code,
      via: 'direct',
      label: up.source.startsWith('voucher:')
        ? `Kích hoạt bằng mã ${up.source.replace('voucher:', '')}`
        : up.source.startsWith('order:')
          ? `Mua gói (${up.source.replace('order:', '')})`
          : 'Trung tâm IEC cấp quyền',
      expires_at: up.expires_at,
    });
  }

  const myClassIds = new Set(
    (db.class_members || []).filter((m) => m.student_id === userId).map((m) => m.class_id)
  );
  for (const cls of db.classes || []) {
    if (!myClassIds.has(cls.id)) continue;
    for (const pkg of cls.granted_packages || []) {
      if (VALID_PACKAGES.has(pkg)) {
        unlockedSet.add(pkg);
        sources.push({
          package_code: pkg,
          via: 'class',
          label: `Cấp theo lớp ${cls.name}`,
          expires_at: null,
        });
      }
    }
  }

  const hasCombo = unlockedSet.has('combo');
  return {
    unlocked: Array.from(unlockedSet),
    has_vocab_grammar: hasCombo || unlockedSet.has('vocab_grammar'),
    has_reading: hasCombo || unlockedSet.has('reading'),
    has_exam_bank: hasCombo || unlockedSet.has('exam_bank'),
    has_combo: hasCombo,
    sources,
  };
}

function createSampleUploadPack(): StandardizedExamPackage {
  return {
    schema_version: '1.0',
    content_type: 'exam',
    exam_code: 'SAMPLE-EXTRA',
    exam_title: 'Gói câu hỏi mở rộng (Mẫu kiểm tra Upload)',
    level: 'thcs',
    scope: 'both',
    source_file: 'sample-upload',
    groups: [
      {
        id: 'extra-pron-1',
        section_type: 'pronunciation',
        sub_type: null,
        source_exam: 'Gói mở rộng mẫu',
        media_url: null,
        notice_box: null,
        passage_html: null,
        passage_title: null,
        passage_genre: null,
        shared_options: null,
        questions: [
          {
            id: 'extra-pron-1-q1',
            order_in_group: 1,
            prompt: 'Choose the word whose underlined part differs from the other three in pronunciation.',
            options: { A: 'sust<u>ai</u>n', B: 'maint<u>ai</u>n', C: 'cert<u>ai</u>n', D: 'merm<u>ai</u>d' },
            correct_answer: 'C',
            explanation: "'ai' trong 'certain' phát âm là /ə/, còn trong 'sustain', 'maintain', 'mermaid' phát âm là /eɪ/.",
            shuffle_options: true,
          },
        ],
      },
      {
        id: 'extra-notice-1',
        section_type: 'sign_notice',
        sub_type: 'notice',
        source_exam: 'Gói mở rộng mẫu',
        media_url: null,
        notice_box: {
          title: 'LIBRARY NOTICE',
          body: 'SILENCE PLEASE\nSWITCH OFF ALL MOBILE PHONES BEFORE ENTERING',
        },
        passage_html: null,
        passage_title: null,
        passage_genre: null,
        shared_options: null,
        questions: [
          {
            id: 'extra-notice-1-q1',
            order_in_group: 1,
            prompt: 'What does this notice ask visitors to do?',
            options: {
              A: 'Leave their mobile phones outside the library.',
              B: 'Turn off their mobile phones and keep quiet inside.',
              C: 'Speak softly when making phone calls.',
              D: 'Only use mobile phones for studying.',
            },
            correct_answer: 'B',
            explanation: 'Thông báo yêu cầu giữ im lặng và tắt điện thoại di động trước khi vào thư viện.',
            shuffle_options: true,
          },
        ],
      },
    ],
  };
}

export function localApiPlugin(projectRoot: string): Plugin {
  const dataDir = path.join(projectRoot, 'data');
  const standardizedDir = path.join(dataDir, 'standardized');
  const publicMediaDir = path.join(projectRoot, 'public', 'exam-media');
  const dbPath = path.join(dataDir, 'db.json');

  function loadStandardizedResources(): {
    groups: QuestionGroup[];
    vocabDecks: VocabDeck[];
    lessons: InteractiveLesson[];
  } {
    const groups: QuestionGroup[] = [];
    const vocabDecks: VocabDeck[] = [];
    const lessons: InteractiveLesson[] = [];

    if (!fs.existsSync(standardizedDir)) return { groups, vocabDecks, lessons };

    const files = fs
      .readdirSync(standardizedDir)
      .filter((f) => f.endsWith('.json'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    for (const file of files) {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(standardizedDir, file), 'utf-8'));
        if (raw?.content_type === 'vocab' && Array.isArray(raw.decks)) {
          vocabDecks.push(...(raw as StandardizedVocabPackage).decks);
        } else if (raw?.content_type === 'lesson' && Array.isArray(raw.lessons)) {
          lessons.push(...(raw as StandardizedLessonPackage).lessons);
        } else if (Array.isArray(raw?.groups)) {
          const pkg = raw as StandardizedExamPackage;
          for (const g of pkg.groups) {
            groups.push({
              ...g,
              scope: g.scope || 'both',
              is_free_preview: g.is_free_preview ?? FREE_PREVIEW_GROUP_IDS.has(g.id),
            });
          }
        }
      } catch (e) {
        console.warn(`[IEC] Skip unreadable file ${file}:`, e);
      }
    }
    return { groups, vocabDecks, lessons };
  }

  function loadOrSeedDb(): LocalDatabase {
    const {
      groups: standardizedGroups,
      vocabDecks: sampleDecks,
      lessons: sampleLessons,
    } = loadStandardizedResources();

    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf-8')) as LocalDatabase;
      let mutated = false;

      if (!Array.isArray(parsed.classes)) {
        parsed.classes = [
          {
            id: 'cls-9a1-dongtac',
            name: 'Lớp 9A1 — Cơ sở Đông Tác',
            level: 'thcs',
            description: 'Lớp luyện đề vào 10 mục tiêu 8.5+ (Cô Hòa phụ trách)',
            join_code: 'IEC9A1',
            teacher_id: 'u-admin-demo',
            granted_packages: [],
            created_at: new Date().toISOString(),
          },
        ];
        mutated = true;
      }
      if (!Array.isArray(parsed.class_members)) {
        parsed.class_members = [
          {
            class_id: 'cls-9a1-dongtac',
            student_id: 'u-student-demo',
            joined_at: new Date().toISOString(),
          },
        ];
        mutated = true;
      }
      if (!Array.isArray(parsed.vocab_decks)) {
        parsed.vocab_decks = sampleDecks;
        mutated = true;
      } else {
        const existingDeckIds = new Set(parsed.vocab_decks.map((d) => d.id));
        for (const d of sampleDecks) {
          if (!existingDeckIds.has(d.id)) {
            parsed.vocab_decks.push(d);
            mutated = true;
          }
        }
      }
      if (!Array.isArray(parsed.interactive_lessons)) {
        parsed.interactive_lessons = sampleLessons;
        mutated = true;
      } else {
        const existingLesIds = new Set(parsed.interactive_lessons.map((l) => l.id));
        for (const l of sampleLessons) {
          if (!existingLesIds.has(l.id)) {
            parsed.interactive_lessons.push(l);
            mutated = true;
          }
        }
      }
      if (!Array.isArray(parsed.vocab_progress)) {
        parsed.vocab_progress = [];
        mutated = true;
      }
      if (!Array.isArray(parsed.lesson_progress)) {
        parsed.lesson_progress = [];
        mutated = true;
      }
      if (!Array.isArray(parsed.user_packages)) {
        parsed.user_packages = [];
        mutated = true;
      }
      if (!Array.isArray(parsed.activation_codes)) {
        parsed.activation_codes = [
          {
            code: 'IEC-DEMO-COMBO',
            package_code: 'combo',
            max_uses: 50,
            used_count: 0,
            note: 'Mã kích hoạt dùng thử toàn bộ gói Combo trên bản Demo',
            is_active: true,
            created_at: new Date().toISOString(),
          },
        ];
        mutated = true;
      }
      if (!Array.isArray(parsed.orders)) {
        parsed.orders = [];
        mutated = true;
      }
      if (!parsed.payment_settings) {
        parsed.payment_settings = { ...DEFAULT_PAYMENT_SETTINGS };
        mutated = true;
      }

      const existingIds = new Set(parsed.groups.map((g) => g.id));
      for (const g of standardizedGroups) {
        if (!existingIds.has(g.id)) {
          parsed.groups.push(g);
          mutated = true;
        }
      }
      for (const g of parsed.groups) {
        if (g.is_free_preview === undefined && FREE_PREVIEW_GROUP_IDS.has(g.id)) {
          g.is_free_preview = true;
          mutated = true;
        }
      }

      if (mutated) {
        fs.writeFileSync(dbPath, JSON.stringify(parsed, null, 2), 'utf-8');
      }
      return parsed;
    }

    const today = getTodayISO();
    const yesterday = new Date(Date.now() - 86400000);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
      yesterday.getDate()
    ).padStart(2, '0')}`;
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000);
    const d2Str = `${twoDaysAgo.getFullYear()}-${String(twoDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(
      twoDaysAgo.getDate()
    ).padStart(2, '0')}`;

    const initialDb: LocalDatabase = {
      users: [
        {
          id: 'u-student-demo',
          email: 'hocsinh@eng10.vn',
          password: '123456',
          name: 'Nguyễn Minh Anh (Lớp 9A)',
          role: 'student',
          target_score: 9.0,
          current_streak: 2,
          longest_streak: 5,
          practice_dates: [d2Str, yStr],
        },
        {
          id: 'u-admin-demo',
          email: 'giaovien@eng10.vn',
          password: '123456',
          name: 'Cô Hòa (Quản trị IEC)',
          role: 'admin',
          target_score: 10.0,
          current_streak: 3,
          longest_streak: 7,
          practice_dates: [d2Str, yStr, today],
        },
      ],
      groups: standardizedGroups,
      attempts: [],
      answer_logs: [],
      classes: [
        {
          id: 'cls-9a1-dongtac',
          name: 'Lớp 9A1 — Cơ sở Đông Tác',
          level: 'thcs',
          description: 'Lớp luyện đề vào 10 mục tiêu 8.5+ (Cô Hòa phụ trách)',
          join_code: 'IEC9A1',
          teacher_id: 'u-admin-demo',
          granted_packages: [],
          created_at: new Date().toISOString(),
        },
      ],
      class_members: [
        {
          class_id: 'cls-9a1-dongtac',
          student_id: 'u-student-demo',
          joined_at: new Date().toISOString(),
        },
      ],
      vocab_decks: sampleDecks,
      interactive_lessons: sampleLessons,
      vocab_progress: [],
      lesson_progress: [],
      user_packages: [],
      activation_codes: [
        {
          code: 'IEC-DEMO-COMBO',
          package_code: 'combo',
          max_uses: 50,
          used_count: 0,
          note: 'Mã kích hoạt dùng thử toàn bộ gói Combo trên bản Demo',
          is_active: true,
          created_at: new Date().toISOString(),
        },
      ],
      orders: [],
      payment_settings: { ...DEFAULT_PAYMENT_SETTINGS },
    };

    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(initialDb, null, 2), 'utf-8');
    return initialDb;
  }

  function saveDb(db: LocalDatabase) {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf-8');
  }

  return {
    name: 'eng10-local-api',
    configureServer(server) {
      loadOrSeedDb();

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;
        const method = req.method || 'GET';

        try {
          const db = loadOrSeedDb();

          // --- AUTH ---
          if (pathname === '/api/auth/login' && method === 'POST') {
            const body = await readJsonBody(req);
            const email = String(body.email || '').trim().toLowerCase();
            const password = String(body.password || '');
            const user = db.users.find(
              (u) => u.email.toLowerCase() === email && u.password === password
            );
            if (!user) {
              return sendJson(res, 401, { error: 'Email hoặc mật khẩu chưa chính xác' });
            }
            return sendJson(res, 200, { user: sanitizeUser(user) });
          }

          if (pathname === '/api/auth/register' && method === 'POST') {
            const body = await readJsonBody(req);
            const email = String(body.email || '').trim().toLowerCase();
            const password = String(body.password || '').trim();
            const name = String(body.name || '').trim();
            if (!email || !password || !name) {
              return sendJson(res, 400, { error: 'Vui lòng điền đầy đủ họ tên, email và mật khẩu' });
            }
            if (db.users.some((u) => u.email.toLowerCase() === email)) {
              return sendJson(res, 409, { error: 'Email này đã được đăng ký' });
            }
            const newUser: StoredUser = {
              id: `u-${crypto.randomBytes(4).toString('hex')}`,
              email,
              password,
              name,
              role: 'student',
              target_score: Number(body.target_score) || 8.5,
              current_streak: 0,
              longest_streak: 0,
              practice_dates: [],
            };
            db.users.push(newUser);
            saveDb(db);
            return sendJson(res, 201, { user: sanitizeUser(newUser) });
          }

          if (pathname === '/api/auth/me' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId');
            const user = db.users.find((u) => u.id === userId);
            if (!user) return sendJson(res, 404, { error: 'User not found' });
            return sendJson(res, 200, { user: sanitizeUser(user) });
          }

          // --- LEARNING: VOCAB FLASHCARDS ---
          if (pathname === '/api/learning/vocab' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const decks = [...(db.vocab_decks || [])].sort(
              (a, b) => (a.order_index || 0) - (b.order_index || 0)
            );
            const progress: Record<string, Record<string, VocabMasteryStatus>> = {};
            if (userId) {
              for (const row of db.vocab_progress || []) {
                if (row.user_id !== userId) continue;
                if (!progress[row.deck_id]) progress[row.deck_id] = {};
                progress[row.deck_id][row.card_id] = row.status;
              }
            }
            return sendJson(res, 200, { decks, progress });
          }

          if (pathname === '/api/learning/vocab/progress' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || '');
            const deckId = String(body.deck_id || '');
            const cardId = String(body.card_id || '');
            const status = (body.status || 'learning') as VocabMasteryStatus;
            if (!userId || !deckId || !cardId) {
              return sendJson(res, 400, { error: 'Thiếu thông tin lưu tiến độ từ vựng' });
            }
            db.vocab_progress = db.vocab_progress || [];
            const idx = db.vocab_progress.findIndex(
              (p) => p.user_id === userId && p.deck_id === deckId && p.card_id === cardId
            );
            const record: StoredVocabProgress = {
              user_id: userId,
              deck_id: deckId,
              card_id: cardId,
              status,
              updated_at: new Date().toISOString(),
            };
            if (idx >= 0) db.vocab_progress[idx] = record;
            else db.vocab_progress.push(record);
            saveDb(db);
            return sendJson(res, 200, { ok: true, record });
          }

          // --- LEARNING: INTERACTIVE LESSONS ---
          if (pathname === '/api/learning/lessons' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const category = urlObj.searchParams.get('category') as LessonCategory | null;
            const lessons = [...(db.interactive_lessons || [])]
              .filter((l) => (!category ? true : l.category === category))
              .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
            const progress: Record<string, LessonProgressRecord> = {};
            if (userId) {
              for (const row of db.lesson_progress || []) {
                if (row.user_id !== userId) continue;
                progress[row.lesson_id] = {
                  lesson_id: row.lesson_id,
                  category: row.category,
                  completed: row.completed,
                  checked_answers: row.checked_answers || {},
                  correct_checks: row.correct_checks || 0,
                  total_checks: row.total_checks || 0,
                  updated_at: row.updated_at,
                };
              }
            }
            return sendJson(res, 200, { lessons, progress });
          }

          if (pathname === '/api/learning/lessons/progress' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || '');
            const lessonId = String(body.lesson_id || '');
            const category = (body.category || 'grammar') as LessonCategory;
            if (!userId || !lessonId) {
              return sendJson(res, 400, { error: 'Thiếu thông tin lưu tiến độ bài học' });
            }
            db.lesson_progress = db.lesson_progress || [];
            const idx = db.lesson_progress.findIndex(
              (p) => p.user_id === userId && p.lesson_id === lessonId
            );
            const record: StoredLessonProgress = {
              user_id: userId,
              lesson_id: lessonId,
              category,
              completed: Boolean(body.completed),
              checked_answers: body.checked_answers || {},
              correct_checks: Number(body.correct_checks) || 0,
              total_checks: Number(body.total_checks) || 0,
              updated_at: new Date().toISOString(),
            };
            if (idx >= 0) db.lesson_progress[idx] = record;
            else db.lesson_progress.push(record);
            saveDb(db);
            return sendJson(res, 200, { ok: true, record });
          }

          if (pathname === '/api/learning/done-groups' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const set = new Set<string>();
            for (const l of db.answer_logs || []) {
              if (l.user_id === userId) set.add(l.group_id);
            }
            return sendJson(res, 200, { groupIds: Array.from(set) });
          }

          // --- PACKAGES, ENTITLEMENTS, ORDERS & VOUCHERS ---
          if (pathname === '/api/packages/settings' && method === 'GET') {
            return sendJson(res, 200, {
              settings: db.payment_settings || DEFAULT_PAYMENT_SETTINGS,
            });
          }

          if (pathname === '/api/admin/packages/settings' && method === 'PUT') {
            const body = await readJsonBody(req);
            db.payment_settings = {
              ...DEFAULT_PAYMENT_SETTINGS,
              ...(db.payment_settings || {}),
              ...body,
              prices: {
                ...DEFAULT_PAYMENT_SETTINGS.prices,
                ...(body.prices || {}),
              },
            };
            saveDb(db);
            return sendJson(res, 200, { settings: db.payment_settings });
          }

          if (pathname === '/api/packages/entitlements' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            return sendJson(res, 200, {
              entitlements: computeLocalEntitlements(db, userId),
            });
          }

          if (pathname === '/api/packages/redeem' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || '');
            const cleanCode = String(body.code || '').trim().toUpperCase();
            if (!userId) return sendJson(res, 401, { error: 'Vui lòng đăng nhập trước khi nhập mã' });
            if (!cleanCode) return sendJson(res, 400, { error: 'Vui lòng nhập mã kích hoạt' });

            const voucher = (db.activation_codes || []).find(
              (v) => v.code.toUpperCase() === cleanCode && v.is_active
            );
            if (!voucher) {
              return sendJson(res, 404, {
                error: `Mã kích hoạt "${cleanCode}" không tồn tại hoặc đã bị khóa`,
              });
            }
            if (voucher.used_count >= voucher.max_uses) {
              return sendJson(res, 400, { error: `Mã kích hoạt "${cleanCode}" đã hết lượt sử dụng` });
            }

            db.user_packages = db.user_packages || [];
            const existingIdx = db.user_packages.findIndex(
              (p) => p.user_id === userId && p.package_code === voucher.package_code
            );
            const rec: StoredUserPackage = {
              user_id: userId,
              package_code: voucher.package_code,
              source: `voucher:${voucher.code}`,
              expires_at: null,
              created_at: new Date().toISOString(),
            };
            if (existingIdx >= 0) db.user_packages[existingIdx] = rec;
            else db.user_packages.push(rec);

            voucher.used_count += 1;
            saveDb(db);
            return sendJson(res, 200, { package_code: voucher.package_code, code: voucher.code });
          }

          if (pathname === '/api/payment/create-payos' && method === 'POST') {
            return sendJson(res, 200, {
              configured: false,
              provider: 'vietqr_manual',
              message: 'Chế độ Local Demo sử dụng VietQR thủ công + duyệt 1 chạm trong Quản trị.',
            });
          }

          if (pathname === '/api/orders' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const orders = (db.orders || []).filter((o) => o.user_id === userId);
            return sendJson(res, 200, { orders });
          }

          if (pathname === '/api/orders' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.user_id || '');
            const pkgCode = body.package_code as PackageCode;
            if (!userId || !VALID_PACKAGES.has(pkgCode)) {
              return sendJson(res, 400, { error: 'Thông tin gói học không hợp lệ' });
            }
            const amount = getPackagePrice(pkgCode, db.payment_settings);
            const orderCode = `IEC${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
            const order: OrderRecord = {
              id: `ord-${crypto.randomBytes(4).toString('hex')}`,
              order_code: orderCode,
              user_id: userId,
              user_name: String(body.user_name || ''),
              user_email: String(body.user_email || ''),
              package_code: pkgCode,
              amount_vnd: amount,
              payment_method: 'vietqr_manual',
              status: 'pending',
              note: String(body.note || ''),
              created_at: new Date().toISOString(),
              paid_at: null,
            };
            db.orders = db.orders || [];
            db.orders.unshift(order);
            saveDb(db);
            return sendJson(res, 201, { order });
          }

          if (pathname === '/api/admin/orders' && method === 'GET') {
            return sendJson(res, 200, { orders: db.orders || [] });
          }

          const approveMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/approve$/);
          if (approveMatch && method === 'POST') {
            const oid = decodeURIComponent(approveMatch[1]);
            const order = (db.orders || []).find((o) => o.id === oid);
            if (!order) return sendJson(res, 404, { error: 'Không tìm thấy đơn hàng' });
            order.status = 'paid';
            order.paid_at = new Date().toISOString();
            db.user_packages = db.user_packages || [];
            const idx = db.user_packages.findIndex(
              (p) => p.user_id === order.user_id && p.package_code === order.package_code
            );
            const rec: StoredUserPackage = {
              user_id: order.user_id,
              package_code: order.package_code,
              source: `order:${order.order_code}`,
              expires_at: null,
              created_at: new Date().toISOString(),
            };
            if (idx >= 0) db.user_packages[idx] = rec;
            else db.user_packages.push(rec);
            saveDb(db);
            return sendJson(res, 200, { order });
          }

          const cancelMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/cancel$/);
          if (cancelMatch && method === 'POST') {
            const oid = decodeURIComponent(cancelMatch[1]);
            const order = (db.orders || []).find((o) => o.id === oid);
            if (!order) return sendJson(res, 404, { error: 'Không tìm thấy đơn hàng' });
            order.status = 'cancelled';
            saveDb(db);
            return sendJson(res, 200, { order });
          }

          if (pathname === '/api/admin/vouchers' && method === 'GET') {
            return sendJson(res, 200, { vouchers: db.activation_codes || [] });
          }

          if (pathname === '/api/admin/vouchers' && method === 'POST') {
            const body = await readJsonBody(req);
            const pkgCode = body.package_code as PackageCode;
            if (!VALID_PACKAGES.has(pkgCode)) {
              return sendJson(res, 400, { error: 'Loại gói học không hợp lệ' });
            }
            const maxUses = Math.max(1, Number(body.max_uses) || 1);
            const count = Math.min(20, Math.max(1, Number(body.count) || 1));
            const note = String(body.note || '').trim();
            const customCode = String(body.custom_code || '')
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9-]/g, '');
            const prefix = String(body.prefix || 'IEC')
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '') || 'IEC';

            db.activation_codes = db.activation_codes || [];
            const created: ActivationCodeRecord[] = [];
            for (let i = 0; i < count; i++) {
              const code =
                count === 1 && customCode
                  ? customCode
                  : `${prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto
                      .randomBytes(2)
                      .toString('hex')
                      .toUpperCase()}`;
              if (db.activation_codes.some((v) => v.code.toUpperCase() === code)) {
                return sendJson(res, 409, { error: `Mã "${code}" đã tồn tại` });
              }
              const rec: ActivationCodeRecord = {
                code,
                package_code: pkgCode,
                max_uses: maxUses,
                used_count: 0,
                note: note || `Mã mở ${PACKAGE_LABELS[pkgCode]}`,
                is_active: true,
                created_at: new Date().toISOString(),
              };
              db.activation_codes.unshift(rec);
              created.push(rec);
            }
            saveDb(db);
            return sendJson(res, 201, { vouchers: created });
          }

          const delVoucherMatch = pathname.match(/^\/api\/admin\/vouchers\/([^/]+)$/);
          if (delVoucherMatch && method === 'DELETE') {
            const code = decodeURIComponent(delVoucherMatch[1]).toUpperCase();
            db.activation_codes = (db.activation_codes || []).filter(
              (v) => v.code.toUpperCase() !== code
            );
            saveDb(db);
            return sendJson(res, 200, { deleted: code });
          }

          if (pathname === '/api/admin/users' && method === 'GET') {
            const students = db.users
              .filter((u) => u.role === 'student')
              .map((u) => ({
                id: u.id,
                name: u.name,
                email: u.email,
                role: u.role,
                packages: (db.user_packages || [])
                  .filter((p) => p.user_id === u.id)
                  .map((p) => p.package_code),
              }));
            return sendJson(res, 200, { students });
          }

          if (pathname === '/api/admin/user-packages' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.user_id || '');
            const pkgCode = body.package_code as PackageCode;
            const granted = Boolean(body.granted);
            if (!userId || !VALID_PACKAGES.has(pkgCode)) {
              return sendJson(res, 400, { error: 'Dữ liệu không hợp lệ' });
            }
            db.user_packages = db.user_packages || [];
            if (granted) {
              if (!db.user_packages.some((p) => p.user_id === userId && p.package_code === pkgCode)) {
                db.user_packages.push({
                  user_id: userId,
                  package_code: pkgCode,
                  source: 'admin',
                  expires_at: null,
                  created_at: new Date().toISOString(),
                });
              }
            } else {
              db.user_packages = db.user_packages.filter(
                (p) => !(p.user_id === userId && p.package_code === pkgCode)
              );
            }
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }

          // --- POOLS ---
          if (pathname === '/api/pools' && method === 'GET') {
            const pools = EXAM_BLUEPRINT_2025.map((slot) => {
              const items = db.groups.filter((g) => g.section_type === slot.section_type);
              const subCounts: Record<string, number> = {};
              items.forEach((g) => {
                if (g.sub_type) {
                  subCounts[g.sub_type] = (subCounts[g.sub_type] || 0) + 1;
                }
              });
              return {
                section_type: slot.section_type,
                part_number: slot.part_number,
                title_vi: slot.title_vi,
                short_label: slot.short_label,
                unit_label: slot.unit_label,
                blueprint_groups: slot.blueprint_groups,
                blueprint_questions: slot.blueprint_questions,
                group_count: items.length,
                question_count: items.reduce((s, g) => s + g.questions.length, 0),
                sub_counts: subCounts,
                groups: items,
              };
            });
            const totalGroups = db.groups.length;
            const totalQuestions = db.groups.reduce((s, g) => s + g.questions.length, 0);
            const sources = Array.from(new Set(db.groups.map((g) => g.source_exam)));
            return sendJson(res, 200, { pools, totalGroups, totalQuestions, sources });
          }

          // --- GENERATE RANDOM FULL EXAM ---
          if (pathname === '/api/exams/generate' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'u-student-demo');
            const shuffleOptionsFlag = body.shuffleOptions !== false;
            const userLogs = db.answer_logs.filter((l) => l.user_id === userId);

            const examEligible = db.groups.filter((g) => g.scope !== 'reading_only');
            const { sections, totalQuestions } = buildRandomFullExamSections(
              examEligible,
              userLogs,
              shuffleOptionsFlag
            );

            const userAttemptsCount = db.attempts.filter((a) => a.user_id === userId).length;
            const attempt: ExamAttempt = {
              id: `att-${crypto.randomBytes(5).toString('hex')}`,
              user_id: userId,
              mode: 'random_full',
              title: `Đề ngẫu nhiên #${userAttemptsCount + 1}`,
              duration_minutes: 60,
              total_questions: totalQuestions,
              sections,
              answers: {},
              status: 'in_progress',
              correct_count: 0,
              score_10: 0,
              section_stats: {},
              time_spent_seconds: 0,
              started_at: new Date().toISOString(),
              submitted_at: null,
            };

            db.attempts.unshift(attempt);
            saveDb(db);
            return sendJson(res, 201, { attempt });
          }

          // --- GENERATE SINGLE GROUP PRACTICE (từ Gói Đọc hiểu) ---
          if (pathname === '/api/exams/practice-group' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'u-student-demo');
            const groupId = String(body.groupId || '');
            const group = db.groups.find((g) => g.id === groupId);
            if (!group) return sendJson(res, 404, { error: 'Không tìm thấy bài đọc này' });
            const slot = EXAM_BLUEPRINT_2025.find((b) => b.section_type === group.section_type);
            if (!slot) return sendJson(res, 400, { error: 'Dạng bài không hợp lệ' });

            const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
              group.section_type,
              [group],
              1,
              false
            );
            const totalQuestions = nextQuestionNumber - 1;
            const label =
              group.passage_title ||
              group.notice_box?.title ||
              `${slot.short_label} (${group.source_exam})`;

            const attempt: ExamAttempt = {
              id: `att-${crypto.randomBytes(5).toString('hex')}`,
              user_id: userId,
              mode: 'section_practice',
              title: `Đọc hiểu: ${label}`,
              duration_minutes: Math.max(8, Math.ceil(totalQuestions * 2)),
              total_questions: totalQuestions,
              sections: [
                {
                  section_type: slot.section_type,
                  part_number: slot.part_number,
                  title_vi: slot.title_vi,
                  instruction_en: slot.instruction_en,
                  start_q: 1,
                  end_q: totalQuestions,
                  groups: renderedGroups,
                },
              ],
              answers: {},
              status: 'in_progress',
              correct_count: 0,
              score_10: 0,
              section_stats: {},
              time_spent_seconds: 0,
              started_at: new Date().toISOString(),
              submitted_at: null,
            };

            db.attempts.unshift(attempt);
            saveDb(db);
            return sendJson(res, 201, { attempt });
          }

          // --- GENERATE SECTION PRACTICE ---
          if (pathname === '/api/exams/practice-section' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'u-student-demo');
            const sectionType = body.sectionType as SectionType;
            const slot = EXAM_BLUEPRINT_2025.find((b) => b.section_type === sectionType);
            if (!slot) {
              return sendJson(res, 400, { error: 'Dạng bài không hợp lệ' });
            }

            const candidates = db.groups.filter((g) => g.section_type === sectionType);
            const userLogs = db.answer_logs.filter((l) => l.user_id === userId);
            const pickCount =
              slot.blueprint_questions > 2 && slot.blueprint_groups === 1
                ? Math.min(2, candidates.length)
                : Math.min(Math.max(slot.blueprint_groups * 2, 6), candidates.length);
            const chosen = smartPickGroups(candidates, pickCount, userLogs);

            const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
              sectionType,
              chosen,
              1,
              true
            );
            const totalQuestions = nextQuestionNumber - 1;

            const attempt: ExamAttempt = {
              id: `att-${crypto.randomBytes(5).toString('hex')}`,
              user_id: userId,
              mode: 'section_practice',
              title: `Luyện chuyên sâu: ${slot.title_vi}`,
              duration_minutes: Math.max(10, Math.ceil(totalQuestions * 1.5)),
              total_questions: totalQuestions,
              sections: [
                {
                  section_type: slot.section_type,
                  part_number: slot.part_number,
                  title_vi: slot.title_vi,
                  instruction_en: slot.instruction_en,
                  start_q: 1,
                  end_q: totalQuestions,
                  groups: renderedGroups,
                },
              ],
              answers: {},
              status: 'in_progress',
              correct_count: 0,
              score_10: 0,
              section_stats: {},
              time_spent_seconds: 0,
              started_at: new Date().toISOString(),
              submitted_at: null,
            };

            db.attempts.unshift(attempt);
            saveDb(db);
            return sendJson(res, 201, { attempt });
          }

          // --- GENERATE STUDY TRACK COMBO PRACTICE ---
          if (pathname === '/api/exams/practice-track' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'u-student-demo');
            const trackId = body.trackId as StudyTrackId;
            const userLogs = db.answer_logs.filter((l) => l.user_id === userId);
            const built = buildTrackPracticeSections(db.groups, userLogs, trackId);

            const userAttemptsCount = db.attempts.filter((a) => a.user_id === userId).length;
            const attempt: ExamAttempt = {
              id: `att-${crypto.randomBytes(5).toString('hex')}`,
              user_id: userId,
              mode: trackId === 'mock_exam' ? 'random_full' : 'section_practice',
              title:
                trackId === 'mock_exam'
                  ? `Đề ngẫu nhiên #${userAttemptsCount + 1}`
                  : built.title,
              duration_minutes: built.duration_minutes,
              total_questions: built.totalQuestions,
              sections: built.sections,
              answers: {},
              status: 'in_progress',
              correct_count: 0,
              score_10: 0,
              section_stats: {},
              time_spent_seconds: 0,
              started_at: new Date().toISOString(),
              submitted_at: null,
            };

            db.attempts.unshift(attempt);
            saveDb(db);
            return sendJson(res, 201, { attempt });
          }

          // --- CLASSES & TEACHER ANALYTICS ---
          if (pathname === '/api/classes/my' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const memberships = (db.class_members || []).filter((m) => m.student_id === userId);
            const classIds = new Set(memberships.map((m) => m.class_id));
            const classes = (db.classes || []).filter((c) => classIds.has(c.id));
            return sendJson(res, 200, { classes });
          }

          if (pathname === '/api/classes/join' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || '');
            const code = String(body.code || '').trim().toUpperCase();
            if (!code) return sendJson(res, 400, { error: 'Vui lòng nhập mã lớp' });
            const cls = (db.classes || []).find((c) => c.join_code.toUpperCase() === code);
            if (!cls) return sendJson(res, 404, { error: `Không tìm thấy lớp học với mã "${code}"` });
            db.class_members = db.class_members || [];
            if (!db.class_members.some((m) => m.class_id === cls.id && m.student_id === userId)) {
              db.class_members.push({
                class_id: cls.id,
                student_id: userId,
                joined_at: new Date().toISOString(),
              });
              saveDb(db);
            }
            return sendJson(res, 200, { classroom: cls });
          }

          if (pathname === '/api/classes/leave' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || '');
            const classId = String(body.classId || '');
            db.class_members = (db.class_members || []).filter(
              (m) => !(m.class_id === classId && m.student_id === userId)
            );
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }

          if (pathname === '/api/teacher/classes' && method === 'GET') {
            const classes = (db.classes || []).map((c) => ({
              ...c,
              granted_packages: c.granted_packages || [],
              member_count: (db.class_members || []).filter((m) => m.class_id === c.id).length,
            }));
            return sendJson(res, 200, { classes });
          }

          if (pathname === '/api/teacher/classes' && method === 'POST') {
            const body = await readJsonBody(req);
            const name = String(body.name || '').trim();
            if (!name) return sendJson(res, 400, { error: 'Vui lòng nhập tên lớp học' });
            const level = (body.level || 'thcs') as EducationLevel;
            const description = String(body.description || '').trim();
            const teacher_id = String(body.teacher_id || 'u-admin-demo');
            const granted_packages = Array.isArray(body.granted_packages)
              ? body.granted_packages.filter((p: any) => VALID_PACKAGES.has(p))
              : [];
            const rawCode = String(body.join_code || '')
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9-]/g, '');
            const join_code =
              rawCode || `IEC${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

            db.classes = db.classes || [];
            if (db.classes.some((c) => c.join_code.toUpperCase() === join_code)) {
              return sendJson(res, 409, { error: `Mã lớp "${join_code}" đã tồn tại` });
            }
            const classroom: Classroom = {
              id: `cls-${crypto.randomBytes(4).toString('hex')}`,
              name,
              level,
              description,
              join_code,
              teacher_id,
              granted_packages,
              created_at: new Date().toISOString(),
              member_count: 0,
            };
            db.classes.unshift(classroom);
            saveDb(db);
            return sendJson(res, 201, { classroom });
          }

          const patchClassMatch = pathname.match(/^\/api\/teacher\/classes\/([^/]+)$/);
          if (patchClassMatch && method === 'PATCH') {
            const cid = decodeURIComponent(patchClassMatch[1]);
            const cls = (db.classes || []).find((c) => c.id === cid);
            if (!cls) return sendJson(res, 404, { error: 'Không tìm thấy lớp học' });
            const body = await readJsonBody(req);
            if (Array.isArray(body.granted_packages)) {
              cls.granted_packages = body.granted_packages.filter((p: any) => VALID_PACKAGES.has(p));
            }
            saveDb(db);
            return sendJson(res, 200, { classroom: cls });
          }

          if (patchClassMatch && method === 'DELETE') {
            const cid = decodeURIComponent(patchClassMatch[1]);
            db.classes = (db.classes || []).filter((c) => c.id !== cid);
            db.class_members = (db.class_members || []).filter((m) => m.class_id !== cid);
            saveDb(db);
            return sendJson(res, 200, { deleted: cid });
          }

          const removeMemberMatch = pathname.match(/^\/api\/teacher\/classes\/([^/]+)\/members\/([^/]+)$/);
          if (removeMemberMatch && method === 'DELETE') {
            const cid = decodeURIComponent(removeMemberMatch[1]);
            const sid = decodeURIComponent(removeMemberMatch[2]);
            db.class_members = (db.class_members || []).filter(
              (m) => !(m.class_id === cid && m.student_id === sid)
            );
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }

          if (pathname === '/api/teacher/analytics' && method === 'GET') {
            const classId = urlObj.searchParams.get('classId') || 'ALL';
            const today = getTodayISO();
            const classInfo =
              classId === 'ALL'
                ? null
                : (db.classes || []).find((c) => c.id === classId) || null;

            let targetUsers: StoredUser[];
            if (classId === 'ALL') {
              targetUsers = db.users.filter((u) => u.role === 'student');
            } else {
              const memberIds = new Set(
                (db.class_members || [])
                  .filter((m) => m.class_id === classId)
                  .map((m) => m.student_id)
              );
              targetUsers = db.users.filter((u) => memberIds.has(u.id));
            }

            const classSectionAgg: Record<string, { correct: number; total: number }> = {};
            const students: StudentProgressRow[] = targetUsers.map((u) => {
              const safe = sanitizeUser(u);
              const uAttempts = db.attempts.filter((a) => a.user_id === u.id);
              const uSubmitted = uAttempts.filter((a) => a.status === 'submitted');
              const uInProg = uAttempts.filter((a) => a.status === 'in_progress');
              const uLogs = db.answer_logs.filter((l) => l.user_id === u.id);
              const masteredVocab = (db.vocab_progress || []).filter(
                (v) => v.user_id === u.id && v.status === 'mastered'
              ).length;
              const completedLessons = (db.lesson_progress || []).filter(
                (l) => l.user_id === u.id && l.completed
              ).length;
              const ent = computeLocalEntitlements(db, u.id);

              const secMap: Record<string, { correct: number; total: number }> = {};
              for (const l of uLogs) {
                if (!secMap[l.section_type]) secMap[l.section_type] = { correct: 0, total: 0 };
                secMap[l.section_type].total += 1;
                if (l.is_correct) secMap[l.section_type].correct += 1;

                if (!classSectionAgg[l.section_type]) {
                  classSectionAgg[l.section_type] = { correct: 0, total: 0 };
                }
                classSectionAgg[l.section_type].total += 1;
                if (l.is_correct) classSectionAgg[l.section_type].correct += 1;
              }

              let weakestSec: SectionType | null = null;
              let weakestPct: number | null = null;
              for (const [st, val] of Object.entries(secMap)) {
                const p = Math.round((val.correct / val.total) * 100);
                if (weakestPct === null || p < weakestPct) {
                  weakestPct = p;
                  weakestSec = st as SectionType;
                }
              }

              const avg =
                uSubmitted.length > 0
                  ? Math.round(
                      (uSubmitted.reduce((s, a) => s + a.score_10, 0) / uSubmitted.length) * 100
                    ) / 100
                  : null;
              const best =
                uSubmitted.length > 0
                  ? Math.max(...uSubmitted.map((a) => a.score_10))
                  : null;

              return {
                student_id: u.id,
                full_name: safe.name,
                email: safe.email,
                target_score: safe.target_score,
                current_streak: safe.current_streak,
                longest_streak: safe.longest_streak,
                practiced_today: (u.practice_dates || []).includes(today),
                submitted_count: uSubmitted.length,
                in_progress_count: uInProg.length,
                avg_score: avg,
                best_score: best,
                last_submitted_at: uSubmitted[0]?.submitted_at || null,
                weakest_section: weakestSec,
                weakest_pct: weakestPct,
                mastered_vocab_count: masteredVocab,
                completed_lessons_count: completedLessons,
                unlocked_packages: ent.unlocked,
                recent_attempts: uAttempts.slice(0, 5).map((a) => ({
                  id: a.id,
                  title: a.title,
                  status: a.status,
                  score_10: a.score_10,
                  correct_count: a.correct_count,
                  total_questions: a.total_questions,
                  started_at: a.started_at,
                })),
              };
            });

            const scored = students.filter((s) => s.avg_score !== null);
            const avgClass =
              scored.length > 0
                ? Math.round(
                    (scored.reduce((acc, s) => acc + (s.avg_score || 0), 0) / scored.length) * 100
                  ) / 100
                : null;

            const weakestSections = Object.entries(classSectionAgg)
              .map(([st, v]) => ({
                section_type: st as SectionType,
                correct: v.correct,
                total: v.total,
                pct: Math.round((v.correct / v.total) * 100),
              }))
              .sort((a, b) => a.pct - b.pct);

            const payload: ClassAnalyticsResponse = {
              class_info: classInfo,
              students,
              summary: {
                total_students: students.length,
                practiced_today_count: students.filter((s) => s.practiced_today).length,
                avg_class_score: avgClass,
                total_submitted_attempts: students.reduce((s, r) => s + r.submitted_count, 0),
                weakest_sections: weakestSections,
              },
            };
            return sendJson(res, 200, payload);
          }

          // --- GENERATE WRONG-QUESTIONS REVIEW ---
          if (pathname === '/api/exams/practice-wrong' && method === 'POST') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'u-student-demo');
            const userLogs = db.answer_logs.filter((l) => l.user_id === userId);
            const { sections, totalQuestions } = buildWrongReviewSections(db.groups, userLogs, 10);

            if (totalQuestions === 0) {
              return sendJson(res, 400, {
                error: 'Hiện bạn chưa có câu làm sai nào cần ôn lại',
              });
            }

            const attempt: ExamAttempt = {
              id: `att-${crypto.randomBytes(5).toString('hex')}`,
              user_id: userId,
              mode: 'wrong_review',
              title: `Ôn câu từng sai (${totalQuestions} câu)`,
              duration_minutes: Math.max(10, Math.ceil(totalQuestions * 1.5)),
              total_questions: totalQuestions,
              sections,
              answers: {},
              status: 'in_progress',
              correct_count: 0,
              score_10: 0,
              section_stats: {},
              time_spent_seconds: 0,
              started_at: new Date().toISOString(),
              submitted_at: null,
            };

            db.attempts.unshift(attempt);
            saveDb(db);
            return sendJson(res, 201, { attempt });
          }

          // --- LIST ATTEMPTS + MASTERY + WRONG COUNT ---
          if (pathname === '/api/attempts' && method === 'GET') {
            const userId = urlObj.searchParams.get('userId') || '';
            const userAttempts = db.attempts.filter((a) => a.user_id === userId);

            const mastery: Record<string, { correct: number; total: number }> = {};
            for (const slot of EXAM_BLUEPRINT_2025) {
              mastery[slot.section_type] = { correct: 0, total: 0 };
            }
            const userLogs = db.answer_logs.filter((l) => l.user_id === userId);
            for (const log of userLogs) {
              if (mastery[log.section_type]) {
                mastery[log.section_type].total += 1;
                if (log.is_correct) mastery[log.section_type].correct += 1;
              }
            }

            const wrongGroupIds = getActiveWrongGroupIds(userLogs);
            const user = db.users.find((u) => u.id === userId);
            return sendJson(res, 200, {
              attempts: userAttempts,
              mastery,
              wrongGroupCount: wrongGroupIds.size,
              user: user ? sanitizeUser(user) : null,
            });
          }

          // --- GET SINGLE ATTEMPT ---
          const attemptMatch = pathname.match(/^\/api\/attempts\/([^/]+)$/);
          if (attemptMatch && method === 'GET') {
            const attempt = db.attempts.find((a) => a.id === attemptMatch[1]);
            if (!attempt) return sendJson(res, 404, { error: 'Không tìm thấy bài làm' });
            return sendJson(res, 200, { attempt });
          }

          // --- AUTO-SAVE DRAFT ANSWERS ---
          const draftMatch = pathname.match(/^\/api\/attempts\/([^/]+)\/answers$/);
          if (draftMatch && method === 'PATCH') {
            const attempt = db.attempts.find((a) => a.id === draftMatch[1]);
            if (!attempt) return sendJson(res, 404, { error: 'Không tìm thấy bài làm' });
            if (attempt.status === 'submitted') {
              return sendJson(res, 200, { attempt });
            }
            const body = await readJsonBody(req);
            if (body.answers && typeof body.answers === 'object') {
              attempt.answers = body.answers;
            }
            if (typeof body.time_spent_seconds === 'number') {
              attempt.time_spent_seconds = body.time_spent_seconds;
            }
            saveDb(db);
            return sendJson(res, 200, { saved_at: new Date().toISOString() });
          }

          // --- SUBMIT ATTEMPT ---
          const submitMatch = pathname.match(/^\/api\/attempts\/([^/]+)\/submit$/);
          if (submitMatch && method === 'POST') {
            const attempt = db.attempts.find((a) => a.id === submitMatch[1]);
            if (!attempt) return sendJson(res, 404, { error: 'Không tìm thấy bài làm' });

            const body = await readJsonBody(req);
            const answers = (body.answers || {}) as Record<string, OptionKey>;
            const timeSpent = Number(body.time_spent_seconds) || 0;

            const graded = gradeAttempt(attempt, answers, timeSpent);
            attempt.answers = answers;
            attempt.status = 'submitted';
            attempt.correct_count = graded.correctCount;
            attempt.score_10 = graded.score_10;
            attempt.section_stats = graded.sectionStats;
            attempt.time_spent_seconds = graded.time_spent_seconds;
            attempt.submitted_at = graded.submitted_at;

            for (const log of graded.newLogs) {
              db.answer_logs.push({
                user_id: log.user_id,
                group_id: log.group_id,
                question_id: log.question_id,
                section_type: log.section_type,
                is_correct: log.is_correct,
                answered_at: log.answered_at,
              });
            }

            const user = db.users.find((u) => u.id === attempt.user_id);
            if (user) {
              const today = getTodayISO();
              if (!user.practice_dates.includes(today)) {
                user.practice_dates.push(today);
              }
              const s = computeStreak(user.practice_dates);
              user.current_streak = s.current;
              user.longest_streak = Math.max(user.longest_streak || 0, s.longest);
            }

            saveDb(db);
            return sendJson(res, 200, {
              attempt,
              user: user ? sanitizeUser(user) : null,
            });
          }

          // --- ADMIN UPLOAD SIGN / NOTICE IMAGE ---
          if (pathname === '/api/admin/upload-media' && method === 'POST') {
            const body = await readJsonBody(req);
            const rawName = String(body.fileName || 'sign.jpg');
            const dataUrl = String(body.dataUrl || '');
            const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
            if (!m) {
              return sendJson(res, 400, {
                error: 'File ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP)',
              });
            }
            const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
            const safeBase =
              rawName
                .replace(/\.[^.]+$/, '')
                .toLowerCase()
                .replace(/[^a-z0-9-_]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 48) || 'media';
            const finalName = `${safeBase}-${Date.now().toString(36)}.${ext}`;
            fs.mkdirSync(publicMediaDir, { recursive: true });
            fs.writeFileSync(path.join(publicMediaDir, finalName), Buffer.from(m[2], 'base64'));
            return sendJson(res, 200, { url: `/exam-media/${finalName}`, fileName: finalName });
          }

          // --- ADMIN BULK IMPORT (exam | vocab | lesson) ---
          if (pathname === '/api/admin/bulk-import' && method === 'POST') {
            const body = await readJsonBody(req);
            const contentType = body.content_type as 'exam' | 'vocab' | 'lesson';
            const items = Array.isArray(body.items) ? body.items : [];
            if (items.length === 0) {
              return sendJson(res, 400, { error: 'Chưa có dữ liệu hợp lệ để nạp hàng loạt' });
            }

            let added = 0;
            let updated = 0;
            let totalSubItems = 0;

            if (contentType === 'exam') {
              for (const pkg of items as StandardizedExamPackage[]) {
                for (const g of pkg.groups || []) {
                  const normalizedGroup: QuestionGroup = {
                    ...g,
                    source_exam: g.source_exam || pkg.exam_title || pkg.exam_code || 'Uploaded Pack',
                  };
                  const idx = db.groups.findIndex((x) => x.id === normalizedGroup.id);
                  if (idx >= 0) {
                    db.groups[idx] = normalizedGroup;
                    updated++;
                  } else {
                    db.groups.push(normalizedGroup);
                    added++;
                  }
                  totalSubItems += normalizedGroup.questions.length;
                }
              }
              saveDb(db);
              return sendJson(res, 200, {
                importedCount: added,
                updatedCount: updated,
                totalSubItems,
                message: `Đã nạp ${added} nhóm mới & cập nhật ${updated} nhóm (${totalSubItems} câu hỏi)`,
              });
            }

            if (contentType === 'vocab') {
              db.vocab_decks = db.vocab_decks || [];
              for (const pkg of items as StandardizedVocabPackage[]) {
                for (const deck of pkg.decks || []) {
                  const idx = db.vocab_decks.findIndex((d) => d.id === deck.id);
                  if (idx >= 0) {
                    db.vocab_decks[idx] = deck;
                    updated++;
                  } else {
                    db.vocab_decks.push(deck);
                    added++;
                  }
                  totalSubItems += deck.cards.length;
                }
              }
              saveDb(db);
              return sendJson(res, 200, {
                importedCount: added,
                updatedCount: updated,
                totalSubItems,
                message: `Đã nạp ${added} bộ Flashcard mới & cập nhật ${updated} bộ (${totalSubItems} thẻ từ vựng)`,
              });
            }

            if (contentType === 'lesson') {
              db.interactive_lessons = db.interactive_lessons || [];
              for (const pkg of items as StandardizedLessonPackage[]) {
                for (const les of pkg.lessons || []) {
                  const idx = db.interactive_lessons.findIndex((l) => l.id === les.id);
                  if (idx >= 0) {
                    db.interactive_lessons[idx] = les;
                    updated++;
                  } else {
                    db.interactive_lessons.push(les);
                    added++;
                  }
                  totalSubItems += les.blocks.length;
                }
              }
              saveDb(db);
              return sendJson(res, 200, {
                importedCount: added,
                updatedCount: updated,
                totalSubItems,
                message: `Đã nạp ${added} bài học mới & cập nhật ${updated} bài (${totalSubItems} khối tương tác)`,
              });
            }

            return sendJson(res, 400, { error: 'content_type không hợp lệ' });
          }

          // --- ADMIN IMPORT STANDARDIZED JSON (Single legacy route) ---
          if (pathname === '/api/admin/import' && method === 'POST') {
            const body = await readJsonBody(req);
            const pkg = body as StandardizedExamPackage;

            if (!pkg || !Array.isArray(pkg.groups) || pkg.groups.length === 0) {
              return sendJson(res, 400, {
                error: 'File JSON không hợp lệ: cần có mảng "groups" chứa ít nhất 1 nhóm câu hỏi',
              });
            }

            const errors: string[] = [];
            const validGroups: QuestionGroup[] = [];

            pkg.groups.forEach((g, idx) => {
              if (!g.id || !g.section_type || !VALID_SECTIONS.has(g.section_type)) {
                errors.push(`Group #${idx + 1}: thiếu "id" hoặc "section_type" không thuộc 11 dạng chuẩn`);
                return;
              }
              if (!Array.isArray(g.questions) || g.questions.length === 0) {
                errors.push(`Group "${g.id}": thiếu mảng "questions"`);
                return;
              }
              for (const q of g.questions) {
                if (!OPTION_KEYS.includes(q.correct_answer)) {
                  errors.push(`Group "${g.id}" câu "${q.id}": correct_answer phải là A/B/C/D`);
                  return;
                }
                const opts = g.section_type === 'removed_phrases' ? g.shared_options : q.options;
                if (!opts || !opts.A || !opts.B || !opts.C || !opts.D) {
                  errors.push(`Group "${g.id}" câu "${q.id}": thiếu đủ 4 lựa chọn A, B, C, D`);
                  return;
                }
              }
              validGroups.push({
                ...g,
                source_exam: g.source_exam || pkg.exam_title || pkg.exam_code || 'Uploaded Pack',
              });
            });

            if (errors.length > 0) {
              return sendJson(res, 400, { error: 'Dữ liệu chưa đạt chuẩn schema', details: errors });
            }

            let added = 0;
            let updated = 0;
            for (const vg of validGroups) {
              const existingIdx = db.groups.findIndex((x) => x.id === vg.id);
              if (existingIdx >= 0) {
                db.groups[existingIdx] = vg;
                updated++;
              } else {
                db.groups.push(vg);
                added++;
              }
            }

            saveDb(db);
            return sendJson(res, 200, {
              message: `Đã nạp ${added} nhóm mới và cập nhật ${updated} nhóm vào kho dạng bài`,
              added,
              updated,
              totalQuestionsAdded: validGroups.reduce((s, g) => s + g.questions.length, 0),
            });
          }

          // --- ADMIN DELETE GROUP / VOCAB / LESSON ---
          const delMatch = pathname.match(/^\/api\/admin\/groups\/([^/]+)$/);
          if (delMatch && method === 'DELETE') {
            const gid = decodeURIComponent(delMatch[1]);
            const before = db.groups.length;
            db.groups = db.groups.filter((g) => g.id !== gid);
            if (db.groups.length === before) {
              return sendJson(res, 404, { error: 'Không tìm thấy nhóm câu hỏi' });
            }
            saveDb(db);
            return sendJson(res, 200, { deleted: gid });
          }

          const delVocabMatch = pathname.match(/^\/api\/admin\/vocab\/([^/]+)$/);
          if (delVocabMatch && method === 'DELETE') {
            const did = decodeURIComponent(delVocabMatch[1]);
            db.vocab_decks = (db.vocab_decks || []).filter((d) => d.id !== did);
            saveDb(db);
            return sendJson(res, 200, { deleted: did });
          }

          const delLessonMatch = pathname.match(/^\/api\/admin\/lessons\/([^/]+)$/);
          if (delLessonMatch && method === 'DELETE') {
            const lid = decodeURIComponent(delLessonMatch[1]);
            db.interactive_lessons = (db.interactive_lessons || []).filter((l) => l.id !== lid);
            saveDb(db);
            return sendJson(res, 200, { deleted: lid });
          }

          // --- SAMPLE STANDARDIZED JSON ---
          if (pathname === '/api/sample-upload' && method === 'GET') {
            return sendJson(res, 200, createSampleUploadPack());
          }

          return sendJson(res, 404, { error: 'API route not found' });
        } catch (err: any) {
          console.error('[IEC API Error]', err);
          return sendJson(res, 500, { error: err?.message || 'Internal Server Error' });
        }
      });
    },
  };
}
