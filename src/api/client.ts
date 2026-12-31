import { EXAM_BLUEPRINT_2025 } from '../config/blueprint';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PACKAGE_LABELS,
  getPackagePrice,
} from '../config/packages';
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
  type SimpleAnswerLog,
} from '../lib/examEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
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
  PoolSummary,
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
} from '../types/exam';

const STORAGE_USER_KEY = 'eng10_user_id';
const VALID_PACKAGES = new Set<PackageCode>(['vocab_grammar', 'reading', 'exam_bank', 'combo']);

async function localRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || 'Có lỗi xảy ra khi kết nối máy chủ');
    err.details = data.details;
    throw err;
  }
  return data as T;
}

export function emptyEntitlements(): UserEntitlements {
  return {
    unlocked: [],
    has_vocab_grammar: false,
    has_reading: false,
    has_exam_bank: false,
    has_combo: false,
    sources: [],
  };
}

// ============================================================================
// SUPABASE CLOUD HELPERS
// ============================================================================
function mapSupabaseProfile(row: any): UserProfile {
  const dates: string[] = Array.isArray(row.practice_dates) ? row.practice_dates : [];
  const streak = computeStreak(dates);
  const role: UserProfile['role'] =
    row.role === 'admin' ? 'admin' : row.role === 'teacher' ? 'teacher' : 'student';
  return {
    id: row.id,
    email: row.email || '',
    name: row.full_name || row.email || 'Học sinh',
    role,
    target_score: Number(row.target_score) || 8.5,
    current_streak: streak.current,
    longest_streak: Math.max(Number(row.longest_streak) || 0, streak.longest),
    practice_dates: dates,
  };
}

const SUPABASE_PAGE_SIZE = 1000;
let cachedSupabaseGroups: QuestionGroup[] | null = null;
let inflightSupabaseGroups: Promise<QuestionGroup[]> | null = null;

function invalidateSupabaseGroupsCache() {
  cachedSupabaseGroups = null;
  inflightSupabaseGroups = null;
}

async function fetchSupabaseGroups(forceRefresh = false): Promise<QuestionGroup[]> {
  if (!supabase) return [];
  if (!forceRefresh && cachedSupabaseGroups) return cachedSupabaseGroups;
  if (!forceRefresh && inflightSupabaseGroups) return inflightSupabaseGroups;

  const loader = (async () => {
    const allRows: any[] = [];
    let offset = 0;

    while (true) {
      const { data, error } = await supabase!
        .from('question_groups')
        .select('*, questions(*)')
        .eq('is_published', true)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      const batch = data || [];
      allRows.push(...batch);
      if (batch.length < SUPABASE_PAGE_SIZE) break;
      offset += SUPABASE_PAGE_SIZE;
    }

    const mapped: QuestionGroup[] = allRows.map((g: any) => ({
      id: g.id,
      section_type: g.section_type,
      sub_type: g.sub_type,
      level: g.level || 'thcs',
      scope: g.scope || 'both',
      is_free_preview: Boolean(g.is_free_preview),
      source_exam: g.source_exam,
      media_url: g.media_url,
      notice_box: g.notice_box,
      passage_html: g.passage_html,
      passage_title: g.passage_title,
      passage_genre: g.passage_genre,
      shared_options: g.shared_options,
      questions: (g.questions || []).sort((a: any, b: any) => a.order_in_group - b.order_in_group),
    }));
    cachedSupabaseGroups = mapped;
    return mapped;
  })();

  inflightSupabaseGroups = loader;
  try {
    return await loader;
  } finally {
    inflightSupabaseGroups = null;
  }
}

async function fetchSupabaseAnswerLogs(userId: string): Promise<SimpleAnswerLog[]> {
  if (!supabase) return [];
  const allRows: SimpleAnswerLog[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('attempt_answers')
      .select('group_id, question_id, section_type, is_correct, answered_at')
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const batch = (data || []) as SimpleAnswerLog[];
    allRows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return allRows;
}

function makeAttemptId(): string {
  return `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// UNIFIED DUAL-MODE API CLIENT (Supabase Cloud ↔ Local Vite API)
// ============================================================================
export const api = {
  isCloudMode: isSupabaseConfigured,

  async restoreSession(): Promise<UserProfile | null> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (profile) return mapSupabaseProfile(profile);
      return {
        id: data.user.id,
        email: data.user.email || '',
        name: data.user.user_metadata?.full_name || data.user.email || 'Học sinh',
        role: 'student',
        target_score: 8.5,
        current_streak: 0,
        longest_streak: 0,
        practice_dates: [],
      };
    }

    const savedId = localStorage.getItem(STORAGE_USER_KEY);
    if (!savedId) return null;
    try {
      const res = await localRequest<{ user: UserProfile }>(
        `/api/auth/me?userId=${encodeURIComponent(savedId)}`
      );
      return res.user;
    } catch {
      localStorage.removeItem(STORAGE_USER_KEY);
      return null;
    }
  },

  async login(email: string, password: string): Promise<{ user: UserProfile }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        throw new Error(error?.message || 'Email hoặc mật khẩu chưa chính xác');
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      return {
        user: profile
          ? mapSupabaseProfile(profile)
          : {
              id: data.user.id,
              email: data.user.email || email,
              name: data.user.user_metadata?.full_name || email,
              role: 'student',
              target_score: 8.5,
              current_streak: 0,
              longest_streak: 0,
              practice_dates: [],
            },
      };
    }

    const res = await localRequest<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem(STORAGE_USER_KEY, res.user.id);
    return res;
  },

  async loginWithGoogle(): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Đăng nhập Google cần cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env'
      );
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(error.message);
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    target_score: number;
  }): Promise<{ user: UserProfile }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          data: { full_name: payload.name, target_score: payload.target_score },
        },
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Đăng ký tài khoản thất bại');
      }
      return {
        user: {
          id: data.user.id,
          email: payload.email,
          name: payload.name,
          role: 'student',
          target_score: payload.target_score,
          current_streak: 0,
          longest_streak: 0,
          practice_dates: [],
        },
      };
    }

    const res = await localRequest<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    localStorage.setItem(STORAGE_USER_KEY, res.user.id);
    return res;
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(STORAGE_USER_KEY);
  },

  // ============================================================================
  // LEARNING: VOCABULARY FLASHCARDS & INTERACTIVE LESSONS
  // ============================================================================
  async getVocabDecks(userId?: string): Promise<{
    decks: VocabDeck[];
    progress: Record<string, Record<string, VocabMasteryStatus>>;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data: deckRows, error } = await supabase
        .from('vocab_decks')
        .select('*')
        .order('order_index', { ascending: true });
      if (error) {
        return { decks: [], progress: {} };
      }
      const progress: Record<string, Record<string, VocabMasteryStatus>> = {};
      if (userId) {
        let offset = 0;
        while (true) {
          const { data: progRows, error: pErr } = await supabase
            .from('vocab_progress')
            .select('deck_id, card_id, status')
            .eq('user_id', userId)
            .order('id', { ascending: true })
            .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
          if (pErr) break;
          const batch = progRows || [];
          for (const row of batch) {
            if (!progress[row.deck_id]) progress[row.deck_id] = {};
            progress[row.deck_id][row.card_id] = row.status as VocabMasteryStatus;
          }
          if (batch.length < SUPABASE_PAGE_SIZE) break;
          offset += SUPABASE_PAGE_SIZE;
        }
      }
      const decks: VocabDeck[] = (deckRows || []).map((d: any) => ({
        id: d.id,
        title: d.title,
        topic: d.topic,
        level: d.level || 'thcs',
        description: d.description || '',
        is_free_preview: Boolean(d.is_free_preview),
        order_index: Number(d.order_index) || 1,
        cards: Array.isArray(d.cards) ? d.cards : [],
      }));
      return { decks, progress };
    }

    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return localRequest(`/api/learning/vocab${qs}`);
  },

  async saveVocabProgress(
    userId: string,
    deckId: string,
    cardId: string,
    status: VocabMasteryStatus
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('vocab_progress').upsert(
        {
          user_id: userId,
          deck_id: deckId,
          card_id: cardId,
          status,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,deck_id,card_id' }
      );
      if (error) console.warn('saveVocabProgress:', error.message);
      return;
    }

    await localRequest('/api/learning/vocab/progress', {
      method: 'POST',
      body: JSON.stringify({ userId, deck_id: deckId, card_id: cardId, status }),
    });
  },

  async getInteractiveLessons(
    category?: LessonCategory,
    userId?: string
  ): Promise<{
    lessons: InteractiveLesson[];
    progress: Record<string, LessonProgressRecord>;
  }> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('interactive_lessons')
        .select('*')
        .order('order_index', { ascending: true });
      if (category) query = query.eq('category', category);
      const { data: rows, error } = await query;
      if (error) {
        return { lessons: [], progress: {} };
      }

      const progress: Record<string, LessonProgressRecord> = {};
      if (userId) {
        const { data: progRows } = await supabase
          .from('lesson_progress')
          .select('*')
          .eq('user_id', userId);
        for (const r of progRows || []) {
          progress[r.lesson_id] = {
            lesson_id: r.lesson_id,
            category: r.category as LessonCategory,
            completed: Boolean(r.completed),
            checked_answers: r.checked_answers || {},
            correct_checks: Number(r.correct_checks) || 0,
            total_checks: Number(r.total_checks) || 0,
            updated_at: r.updated_at,
          };
        }
      }

      const lessons: InteractiveLesson[] = (rows || []).map((l: any) => ({
        id: l.id,
        category: l.category as LessonCategory,
        title: l.title,
        subtitle: l.subtitle || '',
        level: l.level || 'thcs',
        estimated_minutes: Number(l.estimated_minutes) || 8,
        is_free_preview: Boolean(l.is_free_preview),
        order_index: Number(l.order_index) || 1,
        blocks: Array.isArray(l.blocks) ? l.blocks : [],
      }));
      return { lessons, progress };
    }

    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (userId) params.set('userId', userId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return localRequest(`/api/learning/lessons${qs}`);
  },

  async saveLessonProgress(
    userId: string,
    payload: Omit<LessonProgressRecord, 'updated_at'>
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('lesson_progress').upsert(
        {
          user_id: userId,
          lesson_id: payload.lesson_id,
          category: payload.category,
          completed: payload.completed,
          checked_answers: payload.checked_answers,
          correct_checks: payload.correct_checks,
          total_checks: payload.total_checks,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,lesson_id' }
      );
      if (error) console.warn('saveLessonProgress:', error.message);
      return;
    }

    await localRequest('/api/learning/lessons/progress', {
      method: 'POST',
      body: JSON.stringify({ userId, ...payload }),
    });
  },

  async getDoneGroupIds(userId: string): Promise<string[]> {
    if (!userId) return [];
    if (isSupabaseConfigured && supabase) {
      try {
        const logs = await fetchSupabaseAnswerLogs(userId);
        return Array.from(new Set(logs.map((l) => l.group_id)));
      } catch {
        return [];
      }
    }
    const res = await localRequest<{ groupIds: string[] }>(
      `/api/learning/done-groups?userId=${encodeURIComponent(userId)}`
    );
    return res.groupIds || [];
  },

  // ============================================================================
  // PACKAGES, ENTITLEMENTS, ORDERS, VOUCHERS & PAYMENT SETTINGS
  // ============================================================================
  async getPaymentSettings(): Promise<{ settings: BankPaymentSettings }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'payment_config')
        .single();
      if (error || !data?.value) {
        return { settings: DEFAULT_PAYMENT_SETTINGS };
      }
      return {
        settings: {
          ...DEFAULT_PAYMENT_SETTINGS,
          ...(data.value as Partial<BankPaymentSettings>),
          prices: {
            ...DEFAULT_PAYMENT_SETTINGS.prices,
            ...((data.value as any)?.prices || {}),
          },
        },
      };
    }

    return localRequest('/api/packages/settings');
  },

  async savePaymentSettings(settings: BankPaymentSettings): Promise<{ settings: BankPaymentSettings }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('site_settings').upsert(
        {
          key: 'payment_config',
          value: settings,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) throw new Error(error.message);
      return { settings };
    }

    return localRequest('/api/admin/packages/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  async getUserEntitlements(user: UserProfile | null): Promise<{ entitlements: UserEntitlements }> {
    if (!user) return { entitlements: emptyEntitlements() };

    if (user.role === 'admin' || user.role === 'teacher') {
      return {
        entitlements: {
          unlocked: ['vocab_grammar', 'reading', 'exam_bank', 'combo'],
          has_vocab_grammar: true,
          has_reading: true,
          has_exam_bank: true,
          has_combo: true,
          sources: [
            {
              package_code: 'combo',
              via: 'admin',
              label:
                user.role === 'admin'
                  ? 'Tài khoản Quản trị viên IEC'
                  : 'Tài khoản Giáo viên IEC',
              expires_at: null,
            },
          ],
        },
      };
    }

    if (isSupabaseConfigured && supabase) {
      const unlockedSet = new Set<PackageCode>();
      const sources: UserEntitlements['sources'] = [];
      const now = Date.now();

      const [pkgRes, memRes] = await Promise.all([
        supabase.from('user_packages').select('*').eq('user_id', user.id),
        supabase.from('class_members').select('class_id').eq('student_id', user.id),
      ]);

      for (const row of pkgRes.data || []) {
        if (row.expires_at && new Date(row.expires_at).getTime() < now) continue;
        const code = row.package_code as PackageCode;
        if (!VALID_PACKAGES.has(code)) continue;
        unlockedSet.add(code);
        const src = String(row.source || 'admin');
        sources.push({
          package_code: code,
          via: 'direct',
          label: src.startsWith('voucher:')
            ? `Kích hoạt bằng mã ${src.replace('voucher:', '')}`
            : src.startsWith('payos:')
              ? `Thanh toán PayOS (${src.replace('payos:', '')})`
              : src.startsWith('sepay:')
                ? `Thanh toán tự động (${src.replace('sepay:', '')})`
                : src.startsWith('order:')
                  ? `Đơn hàng ${src.replace('order:', '')}`
                  : 'Trung tâm IEC cấp quyền',
          expires_at: row.expires_at || null,
        });
      }

      const classIds = (memRes.data || []).map((m: any) => m.class_id);
      if (classIds.length > 0) {
        const { data: clsRows } = await supabase
          .from('classes')
          .select('id, name, granted_packages')
          .in('id', classIds);
        for (const cls of clsRows || []) {
          for (const code of (cls.granted_packages || []) as PackageCode[]) {
            if (!VALID_PACKAGES.has(code)) continue;
            unlockedSet.add(code);
            sources.push({
              package_code: code,
              via: 'class',
              label: `Cấp theo lớp ${cls.name}`,
              expires_at: null,
            });
          }
        }
      }

      const hasCombo = unlockedSet.has('combo');
      return {
        entitlements: {
          unlocked: Array.from(unlockedSet),
          has_vocab_grammar: hasCombo || unlockedSet.has('vocab_grammar'),
          has_reading: hasCombo || unlockedSet.has('reading'),
          has_exam_bank: hasCombo || unlockedSet.has('exam_bank'),
          has_combo: hasCombo,
          sources,
        },
      };
    }

    return localRequest(`/api/packages/entitlements?userId=${encodeURIComponent(user.id)}`);
  },

  async redeemVoucher(
    userId: string,
    code: string
  ): Promise<{ package_code: PackageCode; code: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('redeem_activation_code', {
        p_code: code.trim().toUpperCase(),
      });
      if (error) throw new Error(error.message);
      return data as { package_code: PackageCode; code: string };
    }

    return localRequest('/api/packages/redeem', {
      method: 'POST',
      body: JSON.stringify({ userId, code }),
    });
  },

  async getMyOrders(userId: string): Promise<{ orders: OrderRecord[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) return { orders: [] };
      return { orders: (data || []) as OrderRecord[] };
    }

    return localRequest(`/api/orders?userId=${encodeURIComponent(userId)}`);
  },

  async createOrder(payload: {
    user: UserProfile;
    package_code: PackageCode;
    note?: string;
  }): Promise<{ order: OrderRecord }> {
    if (isSupabaseConfigured && supabase) {
      const { settings } = await this.getPaymentSettings();
      const amount = getPackagePrice(payload.package_code, settings);
      const orderCode = `IEC${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const row = {
        id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        order_code: orderCode,
        user_id: payload.user.id,
        user_name: payload.user.name,
        user_email: payload.user.email,
        package_code: payload.package_code,
        amount_vnd: amount,
        payment_method: 'vietqr_manual' as const,
        status: 'pending' as const,
        note: payload.note || '',
      };
      const { data, error } = await supabase.from('orders').insert(row).select('*').single();
      if (error) throw new Error(error.message);
      return { order: data as OrderRecord };
    }

    return localRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        user_id: payload.user.id,
        user_name: payload.user.name,
        user_email: payload.user.email,
        package_code: payload.package_code,
        note: payload.note || '',
      }),
    });
  },

  async tryPayosCheckout(order: OrderRecord): Promise<{
    configured: boolean;
    checkoutUrl?: string;
    qrCode?: string;
    error?: string;
  }> {
    try {
      const res = await fetch('/api/payment/create-payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_code: order.order_code,
          amount_vnd: order.amount_vnd,
          description: `${order.order_code} IEC ${order.package_code.replace('_', ' ').toUpperCase()}`.slice(0, 25),
        }),
      });
      if (!res.ok) return { configured: false };
      return await res.json();
    } catch {
      return { configured: false };
    }
  },

  // --- ADMIN: ORDERS, VOUCHERS, STUDENT PACKAGES & BULK IMPORT ---
  async getAdminOrders(): Promise<{ orders: OrderRecord[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return { orders: [] };
      return { orders: (data || []) as OrderRecord[] };
    }
    return localRequest('/api/admin/orders');
  },

  async approveOrder(orderId: string): Promise<{ order: OrderRecord }> {
    if (isSupabaseConfigured && supabase) {
      const { data: order, error: fErr } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      if (fErr || !order) throw new Error(fErr?.message || 'Không tìm thấy đơn hàng');

      const paidAt = new Date().toISOString();
      const { data: updated, error: uErr } = await supabase
        .from('orders')
        .update({ status: 'paid', paid_at: paidAt })
        .eq('id', orderId)
        .select('*')
        .single();
      if (uErr) throw new Error(uErr.message);

      const { error: pErr } = await supabase.from('user_packages').upsert(
        {
          user_id: order.user_id,
          package_code: order.package_code,
          source: `order:${order.order_code}`,
        },
        { onConflict: 'user_id,package_code' }
      );
      if (pErr) throw new Error(pErr.message);
      return { order: updated as OrderRecord };
    }

    return localRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/approve`, {
      method: 'POST',
    });
  },

  async cancelOrder(orderId: string): Promise<{ order: OrderRecord }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .update({ status: 'cancelled' })
        .eq('id', orderId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return { order: data as OrderRecord };
    }

    return localRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
    });
  },

  async getAdminVouchers(): Promise<{ vouchers: ActivationCodeRecord[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('activation_codes')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return { vouchers: [] };
      return { vouchers: (data || []) as ActivationCodeRecord[] };
    }
    return localRequest('/api/admin/vouchers');
  },

  async createAdminVouchers(payload: {
    package_code: PackageCode;
    max_uses: number;
    count: number;
    prefix?: string;
    custom_code?: string;
    note?: string;
  }): Promise<{ vouchers: ActivationCodeRecord[] }> {
    if (isSupabaseConfigured && supabase) {
      const count = Math.min(20, Math.max(1, payload.count || 1));
      const prefix = (payload.prefix || 'IEC')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '') || 'IEC';
      const custom = (payload.custom_code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '');

      const rows = Array.from({ length: count }, () => ({
        code:
          count === 1 && custom
            ? custom
            : `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random()
                .toString(36)
                .slice(2, 6)
                .toUpperCase()}`,
        package_code: payload.package_code,
        max_uses: Math.max(1, payload.max_uses || 1),
        used_count: 0,
        note: payload.note?.trim() || `Mã mở ${PACKAGE_LABELS[payload.package_code]}`,
        is_active: true,
      }));
      const { data, error } = await supabase
        .from('activation_codes')
        .insert(rows)
        .select('*');
      if (error) throw new Error(error.message);
      return { vouchers: (data || []) as ActivationCodeRecord[] };
    }

    return localRequest('/api/admin/vouchers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteAdminVoucher(code: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('activation_codes').delete().eq('code', code);
      if (error) throw new Error(error.message);
      return;
    }
    await localRequest(`/api/admin/vouchers/${encodeURIComponent(code)}`, { method: 'DELETE' });
  },

  async getAdminStudentsWithPackages(): Promise<{
    students: Array<{ id: string; name: string; email: string; role: string; packages: PackageCode[] }>;
  }> {
    if (isSupabaseConfigured && supabase) {
      const [profRes, pkgRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .eq('role', 'student')
          .order('created_at', { ascending: false }),
        supabase.from('user_packages').select('user_id, package_code'),
      ]);
      if (profRes.error) return { students: [] };
      const map: Record<string, PackageCode[]> = {};
      for (const p of pkgRes.data || []) {
        if (!map[p.user_id]) map[p.user_id] = [];
        map[p.user_id].push(p.package_code as PackageCode);
      }
      return {
        students: (profRes.data || []).map((u: any) => ({
          id: u.id,
          name: u.full_name || u.email || 'Học sinh',
          email: u.email || '',
          role: u.role,
          packages: map[u.id] || [],
        })),
      };
    }

    return localRequest('/api/admin/users');
  },

  async setStudentPackage(
    userId: string,
    packageCode: PackageCode,
    granted: boolean
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      if (granted) {
        const { error } = await supabase.from('user_packages').upsert(
          { user_id: userId, package_code: packageCode, source: 'admin' },
          { onConflict: 'user_id,package_code' }
        );
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from('user_packages')
          .delete()
          .eq('user_id', userId)
          .eq('package_code', packageCode);
        if (error) throw new Error(error.message);
      }
      return;
    }

    await localRequest('/api/admin/user-packages', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, package_code: packageCode, granted }),
    });
  },

  async bulkImportContent(payload: {
    content_type: 'exam' | 'vocab' | 'lesson';
    items: any[];
  }): Promise<{
    importedCount: number;
    updatedCount: number;
    totalSubItems: number;
    message: string;
  }> {
    if (isSupabaseConfigured && supabase) {
      if (payload.content_type === 'exam') {
        const pkgs = payload.items as StandardizedExamPackage[];
        const groupRows = pkgs.flatMap((pkg) =>
          (pkg.groups || []).map((g) => ({
            id: g.id,
            section_type: g.section_type,
            sub_type: g.sub_type,
            level: g.level || pkg.level || 'thcs',
            scope: g.scope || pkg.scope || 'both',
            is_free_preview: Boolean(g.is_free_preview),
            source_exam: g.source_exam || pkg.exam_title || pkg.exam_code || 'Uploaded Pack',
            passage_title: g.passage_title,
            passage_genre: g.passage_genre,
            passage_html: g.passage_html,
            media_url: g.media_url,
            notice_box: g.notice_box,
            shared_options: g.shared_options,
            is_published: true,
          }))
        );
        const questionRows = pkgs.flatMap((pkg) =>
          (pkg.groups || []).flatMap((g) =>
            g.questions.map((q) => ({
              id: q.id,
              group_id: g.id,
              order_in_group: q.order_in_group,
              prompt: q.prompt,
              options: q.options,
              correct_answer: q.correct_answer,
              explanation: q.explanation,
              shuffle_options: q.shuffle_options !== false,
            }))
          )
        );
        // Chunk upserts (200 rows/request) so large bulk uploads (20-60+ files) never hit PostgREST limits
        const CHUNK_SIZE = 200;
        for (let i = 0; i < groupRows.length; i += CHUNK_SIZE) {
          const slice = groupRows.slice(i, i + CHUNK_SIZE);
          const { error: gErr } = await supabase
            .from('question_groups')
            .upsert(slice, { onConflict: 'id' });
          if (gErr) throw new Error(gErr.message);
        }
        for (let i = 0; i < questionRows.length; i += CHUNK_SIZE) {
          const slice = questionRows.slice(i, i + CHUNK_SIZE);
          const { error: qErr } = await supabase
            .from('questions')
            .upsert(slice, { onConflict: 'id' });
          if (qErr) throw new Error(qErr.message);
        }
        invalidateSupabaseGroupsCache();
        return {
          importedCount: groupRows.length,
          updatedCount: 0,
          totalSubItems: questionRows.length,
          message: `Đã nạp hàng loạt ${groupRows.length} nhóm (${questionRows.length} câu hỏi) lên Supabase`,
        };
      }

      if (payload.content_type === 'vocab') {
        const pkgs = payload.items as StandardizedVocabPackage[];
        const rows = pkgs.flatMap((pkg) =>
          (pkg.decks || []).map((d) => ({
            id: d.id,
            title: d.title,
            topic: d.topic,
            level: d.level || 'thcs',
            description: d.description || '',
            is_free_preview: Boolean(d.is_free_preview),
            order_index: d.order_index || 1,
            cards: d.cards,
          }))
        );
        const { error } = await supabase.from('vocab_decks').upsert(rows, { onConflict: 'id' });
        if (error) throw new Error(error.message);
        const totalCards = rows.reduce((s, d) => s + d.cards.length, 0);
        return {
          importedCount: rows.length,
          updatedCount: 0,
          totalSubItems: totalCards,
          message: `Đã nạp hàng loạt ${rows.length} bộ Flashcard (${totalCards} thẻ) lên Supabase`,
        };
      }

      if (payload.content_type === 'lesson') {
        const pkgs = payload.items as StandardizedLessonPackage[];
        const rows = pkgs.flatMap((pkg) =>
          (pkg.lessons || []).map((l) => ({
            id: l.id,
            category: l.category,
            title: l.title,
            subtitle: l.subtitle || '',
            level: l.level || 'thcs',
            estimated_minutes: l.estimated_minutes || 8,
            is_free_preview: Boolean(l.is_free_preview),
            order_index: l.order_index || 1,
            blocks: l.blocks,
          }))
        );
        const { error } = await supabase
          .from('interactive_lessons')
          .upsert(rows, { onConflict: 'id' });
        if (error) throw new Error(error.message);
        const totalBlocks = rows.reduce((s, l) => s + l.blocks.length, 0);
        return {
          importedCount: rows.length,
          updatedCount: 0,
          totalSubItems: totalBlocks,
          message: `Đã nạp hàng loạt ${rows.length} bài học tương tác (${totalBlocks} khối) lên Supabase`,
        };
      }
    }

    return localRequest('/api/admin/bulk-import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteVocabDeck(deckId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('vocab_decks').delete().eq('id', deckId);
      if (error) throw new Error(error.message);
      return;
    }
    await localRequest(`/api/admin/vocab/${encodeURIComponent(deckId)}`, { method: 'DELETE' });
  },

  async deleteInteractiveLesson(lessonId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('interactive_lessons').delete().eq('id', lessonId);
      if (error) throw new Error(error.message);
      return;
    }
    await localRequest(`/api/admin/lessons/${encodeURIComponent(lessonId)}`, { method: 'DELETE' });
  },

  // ============================================================================
  // POOLS & EXAMS
  // ============================================================================
  async getPools(): Promise<{
    pools: PoolSummary[];
    totalGroups: number;
    totalQuestions: number;
    sources: string[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const groups = await fetchSupabaseGroups();
      const pools = EXAM_BLUEPRINT_2025.map((slot) => {
        const items = groups.filter((g) => g.section_type === slot.section_type);
        const subCounts: Record<string, number> = {};
        items.forEach((g) => {
          if (g.sub_type) subCounts[g.sub_type] = (subCounts[g.sub_type] || 0) + 1;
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
      return {
        pools,
        totalGroups: groups.length,
        totalQuestions: groups.reduce((s, g) => s + g.questions.length, 0),
        sources: Array.from(new Set(groups.map((g) => g.source_exam))),
      };
    }

    return localRequest('/api/pools');
  },

  async generateRandomExam(userId: string, shuffleOptions = true): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const [groups, logs, countRes] = await Promise.all([
        fetchSupabaseGroups(),
        fetchSupabaseAnswerLogs(userId),
        supabase
          .from('exam_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId),
      ]);
      const eligible = groups.filter((g) => g.scope !== 'reading_only');
      const { sections, totalQuestions } = buildRandomFullExamSections(
        eligible,
        logs,
        shuffleOptions
      );
      if (totalQuestions === 0) {
        throw new Error('Kho đề hiện chưa có câu hỏi nào để ghép đề');
      }
      const attempt: ExamAttempt = {
        id: makeAttemptId(),
        user_id: userId,
        mode: 'random_full',
        title: `Đề ngẫu nhiên #${(countRes.count || 0) + 1}`,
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
      const { error } = await supabase.from('exam_attempts').insert(attempt);
      if (error) throw new Error(error.message);
      return { attempt };
    }

    return localRequest('/api/exams/generate', {
      method: 'POST',
      body: JSON.stringify({ userId, shuffleOptions }),
    });
  },

  async generateSingleGroupPractice(
    userId: string,
    groupId: string
  ): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const groups = await fetchSupabaseGroups();
      const group = groups.find((g) => g.id === groupId);
      if (!group) throw new Error('Không tìm thấy bài đọc này');
      const slot = EXAM_BLUEPRINT_2025.find((b) => b.section_type === group.section_type);
      if (!slot) throw new Error('Dạng bài không hợp lệ');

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
        id: makeAttemptId(),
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
      const { error } = await supabase.from('exam_attempts').insert(attempt);
      if (error) throw new Error(error.message);
      return { attempt };
    }

    return localRequest('/api/exams/practice-group', {
      method: 'POST',
      body: JSON.stringify({ userId, groupId }),
    });
  },

  async generateSectionPractice(
    userId: string,
    sectionType: SectionType
  ): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const slot = EXAM_BLUEPRINT_2025.find((b) => b.section_type === sectionType);
      if (!slot) throw new Error('Dạng bài không hợp lệ');
      const [groups, logs] = await Promise.all([
        fetchSupabaseGroups(),
        fetchSupabaseAnswerLogs(userId),
      ]);
      const candidates = groups.filter((g) => g.section_type === sectionType);
      const pickCount =
        slot.blueprint_questions > 2 && slot.blueprint_groups === 1
          ? Math.min(2, candidates.length)
          : Math.min(Math.max(slot.blueprint_groups * 2, 6), candidates.length);
      const chosen = smartPickGroups(candidates, pickCount, logs);
      const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
        sectionType,
        chosen,
        1,
        true
      );
      const totalQuestions = nextQuestionNumber - 1;
      const attempt: ExamAttempt = {
        id: makeAttemptId(),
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
      const { error } = await supabase.from('exam_attempts').insert(attempt);
      if (error) throw new Error(error.message);
      return { attempt };
    }

    return localRequest('/api/exams/practice-section', {
      method: 'POST',
      body: JSON.stringify({ userId, sectionType }),
    });
  },

  async generateTrackPractice(
    userId: string,
    trackId: StudyTrackId
  ): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const [groups, logs, countRes] = await Promise.all([
        fetchSupabaseGroups(),
        fetchSupabaseAnswerLogs(userId),
        supabase
          .from('exam_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId),
      ]);
      const built = buildTrackPracticeSections(groups, logs, trackId);
      const attempt: ExamAttempt = {
        id: makeAttemptId(),
        user_id: userId,
        mode: trackId === 'mock_exam' ? 'random_full' : 'section_practice',
        title:
          trackId === 'mock_exam'
            ? `Đề ngẫu nhiên #${(countRes.count || 0) + 1}`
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
      const { error } = await supabase.from('exam_attempts').insert(attempt);
      if (error) throw new Error(error.message);
      return { attempt };
    }

    return localRequest('/api/exams/practice-track', {
      method: 'POST',
      body: JSON.stringify({ userId, trackId }),
    });
  },

  // --- STUDENT & TEACHER CLASS MANAGEMENT ---
  async getMyClasses(userId: string): Promise<{ classes: Classroom[] }> {
    if (isSupabaseConfigured && supabase) {
      const { data: memberships, error: mErr } = await supabase
        .from('class_members')
        .select('class_id')
        .eq('student_id', userId);
      if (mErr) return { classes: [] };
      const ids = (memberships || []).map((m: any) => m.class_id);
      if (ids.length === 0) return { classes: [] };
      const { data: clsRows, error: cErr } = await supabase
        .from('classes')
        .select('*')
        .in('id', ids)
        .order('created_at', { ascending: false });
      if (cErr) return { classes: [] };
      return { classes: (clsRows || []) as Classroom[] };
    }

    return localRequest(`/api/classes/my?userId=${encodeURIComponent(userId)}`);
  },

  async joinClassByCode(userId: string, code: string): Promise<{ classroom: Classroom }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('join_class_by_code', {
        p_code: code.trim().toUpperCase(),
      });
      if (error) throw new Error(error.message);
      return { classroom: data as Classroom };
    }

    return localRequest('/api/classes/join', {
      method: 'POST',
      body: JSON.stringify({ userId, code }),
    });
  },

  async leaveClass(userId: string, classId: string): Promise<{ ok: boolean }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('class_members')
        .delete()
        .eq('class_id', classId)
        .eq('student_id', userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    return localRequest('/api/classes/leave', {
      method: 'POST',
      body: JSON.stringify({ userId, classId }),
    });
  },

  async getTeacherClasses(): Promise<{ classes: Classroom[] }> {
    if (isSupabaseConfigured && supabase) {
      const [clsRes, memRes] = await Promise.all([
        supabase.from('classes').select('*').order('created_at', { ascending: false }),
        supabase.from('class_members').select('class_id'),
      ]);
      if (clsRes.error) throw new Error(clsRes.error.message);
      const countMap: Record<string, number> = {};
      for (const m of memRes.data || []) {
        countMap[m.class_id] = (countMap[m.class_id] || 0) + 1;
      }
      const classes = (clsRes.data || []).map((c: any) => ({
        ...c,
        granted_packages: Array.isArray(c.granted_packages) ? c.granted_packages : [],
        member_count: countMap[c.id] || 0,
      })) as Classroom[];
      return { classes };
    }

    return localRequest('/api/teacher/classes');
  },

  async createClass(payload: {
    name: string;
    level: EducationLevel;
    description: string;
    join_code?: string;
    granted_packages?: PackageCode[];
    teacher_id: string;
  }): Promise<{ classroom: Classroom }> {
    if (isSupabaseConfigured && supabase) {
      const rawCode = (payload.join_code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '');
      const join_code =
        rawCode || `IEC${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const row: Record<string, any> = {
        id: `cls-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: payload.name.trim(),
        level: payload.level || 'thcs',
        description: payload.description.trim(),
        join_code,
        teacher_id: payload.teacher_id,
      };
      if (payload.granted_packages && payload.granted_packages.length > 0) {
        row.granted_packages = payload.granted_packages;
      }
      const { data, error } = await supabase.from('classes').insert(row).select('*').single();
      if (error) {
        if (error.message.toLowerCase().includes('duplicate')) {
          throw new Error(`Mã lớp "${join_code}" đã tồn tại, hãy chọn mã khác`);
        }
        throw new Error(error.message);
      }
      return { classroom: { ...(data as Classroom), member_count: 0 } };
    }

    return localRequest('/api/teacher/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateClassGrantedPackages(
    classId: string,
    granted_packages: PackageCode[]
  ): Promise<{ classroom: Classroom }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('classes')
        .update({ granted_packages })
        .eq('id', classId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return { classroom: data as Classroom };
    }

    return localRequest(`/api/teacher/classes/${encodeURIComponent(classId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ granted_packages }),
    });
  },

  async deleteClass(classId: string): Promise<{ deleted: string }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('classes').delete().eq('id', classId);
      if (error) throw new Error(error.message);
      return { deleted: classId };
    }

    return localRequest(`/api/teacher/classes/${encodeURIComponent(classId)}`, {
      method: 'DELETE',
    });
  },

  async removeStudentFromClass(classId: string, studentId: string): Promise<{ ok: boolean }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('class_members')
        .delete()
        .eq('class_id', classId)
        .eq('student_id', studentId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    return localRequest(
      `/api/teacher/classes/${encodeURIComponent(classId)}/members/${encodeURIComponent(studentId)}`,
      { method: 'DELETE' }
    );
  },

  async getClassAnalytics(classId: string | 'ALL'): Promise<ClassAnalyticsResponse> {
    if (isSupabaseConfigured && supabase) {
      const today = getTodayISO();
      let classInfo: Classroom | null = null;
      let studentProfiles: any[] = [];

      if (classId === 'ALL') {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('role', 'student')
          .order('created_at', { ascending: false });
        if (error) throw new Error(error.message);
        studentProfiles = data || [];
      } else {
        const [clsRes, memRes] = await Promise.all([
          supabase.from('classes').select('*').eq('id', classId).single(),
          supabase.from('class_members').select('student_id').eq('class_id', classId),
        ]);
        if (clsRes.error) throw new Error(clsRes.error.message);
        classInfo = clsRes.data as Classroom;
        const ids = (memRes.data || []).map((m: any) => m.student_id);
        if (ids.length > 0) {
          const { data: profs, error: pErr } = await supabase
            .from('profiles')
            .select('*')
            .in('id', ids);
          if (pErr) throw new Error(pErr.message);
          studentProfiles = profs || [];
        }
      }

      const studentIds = studentProfiles.map((p) => p.id);
      let allAttempts: any[] = [];
      let allLogs: any[] = [];
      let allVocabProg: any[] = [];
      let allLessonProg: any[] = [];
      let allUserPkgs: any[] = [];

      if (studentIds.length > 0) {
        const fetchAllInStudents = async (table: string, selectCols: string) => {
          const rows: any[] = [];
          let offset = 0;
          while (true) {
            const { data, error } = await supabase!
              .from(table)
              .select(selectCols)
              .in('user_id', studentIds)
              .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
            if (error) throw new Error(error.message);
            const batch = data || [];
            rows.push(...batch);
            if (batch.length < SUPABASE_PAGE_SIZE) break;
            offset += SUPABASE_PAGE_SIZE;
          }
          return rows;
        };

        const [attRes, logs, vocabProg, lessonProg, pkgRes] = await Promise.all([
          supabase
            .from('exam_attempts')
            .select('id, user_id, title, status, score_10, correct_count, total_questions, started_at, submitted_at')
            .in('user_id', studentIds)
            .order('started_at', { ascending: false }),
          fetchAllInStudents('attempt_answers', 'user_id, section_type, is_correct'),
          fetchAllInStudents('vocab_progress', 'user_id, status').catch(() => []),
          fetchAllInStudents('lesson_progress', 'user_id, completed').catch(() => []),
          supabase
            .from('user_packages')
            .select('user_id, package_code')
            .in('user_id', studentIds),
        ]);
        if (attRes.error) throw new Error(attRes.error.message);
        allAttempts = attRes.data || [];
        allLogs = logs;
        allVocabProg = vocabProg;
        allLessonProg = lessonProg;
        allUserPkgs = pkgRes.data || [];
      }

      const classSectionAgg: Record<string, { correct: number; total: number }> = {};
      const students: StudentProgressRow[] = studentProfiles.map((p) => {
        const mapped = mapSupabaseProfile(p);
        const uAttempts = allAttempts.filter((a) => a.user_id === p.id);
        const uSubmitted = uAttempts.filter((a) => a.status === 'submitted');
        const uInProg = uAttempts.filter((a) => a.status === 'in_progress');
        const uLogs = allLogs.filter((l) => l.user_id === p.id);
        const masteredVocab = allVocabProg.filter(
          (v) => v.user_id === p.id && v.status === 'mastered'
        ).length;
        const completedLessons = allLessonProg.filter(
          (l) => l.user_id === p.id && l.completed
        ).length;
        const pkgs = new Set<PackageCode>(
          allUserPkgs.filter((x) => x.user_id === p.id).map((x) => x.package_code as PackageCode)
        );
        for (const gp of classInfo?.granted_packages || []) pkgs.add(gp);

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
          const pct = Math.round((val.correct / val.total) * 100);
          if (weakestPct === null || pct < weakestPct) {
            weakestPct = pct;
            weakestSec = st as SectionType;
          }
        }

        const avg =
          uSubmitted.length > 0
            ? Math.round(
                (uSubmitted.reduce((s, a) => s + Number(a.score_10), 0) / uSubmitted.length) * 100
              ) / 100
            : null;
        const best =
          uSubmitted.length > 0
            ? Math.max(...uSubmitted.map((a) => Number(a.score_10)))
            : null;

        return {
          student_id: mapped.id,
          full_name: mapped.name,
          email: mapped.email,
          target_score: mapped.target_score,
          current_streak: mapped.current_streak,
          longest_streak: mapped.longest_streak,
          practiced_today: mapped.practice_dates.includes(today),
          submitted_count: uSubmitted.length,
          in_progress_count: uInProg.length,
          avg_score: avg,
          best_score: best,
          last_submitted_at: uSubmitted[0]?.submitted_at || null,
          weakest_section: weakestSec,
          weakest_pct: weakestPct,
          mastered_vocab_count: masteredVocab,
          completed_lessons_count: completedLessons,
          unlocked_packages: Array.from(pkgs),
          recent_attempts: uAttempts.slice(0, 5).map((a) => ({
            id: a.id,
            title: a.title,
            status: a.status,
            score_10: Number(a.score_10),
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

      return {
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
    }

    return localRequest(`/api/teacher/analytics?classId=${encodeURIComponent(classId)}`);
  },

  async generateWrongReview(userId: string): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const [groups, logs] = await Promise.all([
        fetchSupabaseGroups(),
        fetchSupabaseAnswerLogs(userId),
      ]);
      const { sections, totalQuestions } = buildWrongReviewSections(groups, logs, 10);
      if (totalQuestions === 0) {
        throw new Error('Hiện bạn chưa có câu làm sai nào cần ôn lại');
      }
      const attempt: ExamAttempt = {
        id: makeAttemptId(),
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
      const { error } = await supabase.from('exam_attempts').insert(attempt);
      if (error) throw new Error(error.message);
      return { attempt };
    }

    return localRequest('/api/exams/practice-wrong', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  async getAttempts(userId: string): Promise<{
    attempts: ExamAttempt[];
    mastery: Record<string, { correct: number; total: number }>;
    wrongGroupCount: number;
    user: UserProfile | null;
  }> {
    if (isSupabaseConfigured && supabase) {
      const [attRes, logs, profRes] = await Promise.all([
        supabase
          .from('exam_attempts')
          .select('*')
          .eq('user_id', userId)
          .order('started_at', { ascending: false }),
        fetchSupabaseAnswerLogs(userId),
        supabase.from('profiles').select('*').eq('id', userId).single(),
      ]);
      if (attRes.error) throw new Error(attRes.error.message);

      const mastery: Record<string, { correct: number; total: number }> = {};
      for (const slot of EXAM_BLUEPRINT_2025) {
        mastery[slot.section_type] = { correct: 0, total: 0 };
      }
      for (const log of logs) {
        if (mastery[log.section_type]) {
          mastery[log.section_type].total += 1;
          if (log.is_correct) mastery[log.section_type].correct += 1;
        }
      }
      const wrongGroupIds = getActiveWrongGroupIds(logs);
      return {
        attempts: (attRes.data || []) as ExamAttempt[],
        mastery,
        wrongGroupCount: wrongGroupIds.size,
        user: profRes.data ? mapSupabaseProfile(profRes.data) : null,
      };
    }

    return localRequest(`/api/attempts?userId=${encodeURIComponent(userId)}`);
  },

  async getAttempt(attemptId: string): Promise<{ attempt: ExamAttempt }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('exam_attempts')
        .select('*')
        .eq('id', attemptId)
        .single();
      if (error || !data) throw new Error(error?.message || 'Không tìm thấy bài làm');
      return { attempt: data as ExamAttempt };
    }

    return localRequest(`/api/attempts/${encodeURIComponent(attemptId)}`);
  },

  async saveAttemptDraft(
    attemptId: string,
    answers: Record<string, OptionKey>,
    time_spent_seconds: number
  ): Promise<{ saved_at: string }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('exam_attempts')
        .update({ answers, time_spent_seconds })
        .eq('id', attemptId)
        .eq('status', 'in_progress');
      if (error) throw new Error(error.message);
      return { saved_at: new Date().toISOString() };
    }

    return localRequest(`/api/attempts/${encodeURIComponent(attemptId)}/answers`, {
      method: 'PATCH',
      body: JSON.stringify({ answers, time_spent_seconds }),
    });
  },

  async submitAttempt(
    attemptId: string,
    answers: Record<string, OptionKey>,
    time_spent_seconds: number
  ): Promise<{ attempt: ExamAttempt; user: UserProfile | null }> {
    if (isSupabaseConfigured && supabase) {
      const { attempt } = await this.getAttempt(attemptId);
      const graded = gradeAttempt(attempt, answers, time_spent_seconds);
      const updatedAttempt: ExamAttempt = {
        ...attempt,
        answers,
        status: 'submitted',
        correct_count: graded.correctCount,
        score_10: graded.score_10,
        section_stats: graded.sectionStats,
        time_spent_seconds: graded.time_spent_seconds,
        submitted_at: graded.submitted_at,
      };

      const { error: updErr } = await supabase
        .from('exam_attempts')
        .update({
          answers,
          status: 'submitted',
          correct_count: graded.correctCount,
          score_10: graded.score_10,
          section_stats: graded.sectionStats,
          time_spent_seconds: graded.time_spent_seconds,
          submitted_at: graded.submitted_at,
        })
        .eq('id', attemptId);
      if (updErr) throw new Error(updErr.message);

      if (graded.newLogs.length > 0) {
        const { error: logErr } = await supabase.from('attempt_answers').insert(graded.newLogs);
        if (logErr) console.error('Insert attempt_answers error:', logErr);
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', attempt.user_id)
        .single();
      let updatedUser: UserProfile | null = null;
      if (prof) {
        const dates: string[] = Array.isArray(prof.practice_dates) ? [...prof.practice_dates] : [];
        const today = getTodayISO();
        if (!dates.includes(today)) dates.push(today);
        const s = computeStreak(dates);
        const longest = Math.max(Number(prof.longest_streak) || 0, s.longest);
        await supabase
          .from('profiles')
          .update({
            practice_dates: dates,
            current_streak: s.current,
            longest_streak: longest,
          })
          .eq('id', attempt.user_id);
        updatedUser = mapSupabaseProfile({
          ...prof,
          practice_dates: dates,
          current_streak: s.current,
          longest_streak: longest,
        });
      }

      return { attempt: updatedAttempt, user: updatedUser };
    }

    return localRequest(`/api/attempts/${encodeURIComponent(attemptId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, time_spent_seconds }),
    });
  },

  async deleteGroup(groupId: string): Promise<{ deleted: string }> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('question_groups').delete().eq('id', groupId);
      if (error) throw new Error(error.message);
      invalidateSupabaseGroupsCache();
      return { deleted: groupId };
    }

    return localRequest(`/api/admin/groups/${encodeURIComponent(groupId)}`, {
      method: 'DELETE',
    });
  },

  async uploadMediaImage(file: File): Promise<{ url: string; fileName: string }> {
    if (isSupabaseConfigured && supabase) {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeBase =
        file.name
          .replace(/\.[^.]+$/, '')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-')
          .slice(0, 48) || 'media';
      const fileName = `${safeBase}-${Date.now().toString(36)}.${ext}`;
      const { error } = await supabase.storage.from('exam-media').upload(fileName, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from('exam-media').getPublicUrl(fileName);
      return { url: data.publicUrl, fileName };
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Không đọc được file ảnh'));
      reader.readAsDataURL(file);
    });
    return localRequest('/api/admin/upload-media', {
      method: 'POST',
      body: JSON.stringify({ fileName: file.name, dataUrl }),
    });
  },
};
