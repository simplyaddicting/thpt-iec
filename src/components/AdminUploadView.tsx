import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  CreditCard,
  Download,
  FileJson,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import {
  AI_STANDARDIZATION_PROMPTS,
  DEFAULT_PAYMENT_SETTINGS,
  PACKAGE_LABELS,
  VIETNAM_BANKS,
  formatVnd,
  validateExamPackage,
  validateLessonPackage,
  validateVocabPackage,
  type BulkContentKind,
} from '../config/packages';
import type {
  ActivationCodeRecord,
  BankPaymentSettings,
  InteractiveLesson,
  OrderRecord,
  PackageCode,
  VocabDeck,
} from '../types/exam';

interface AdminUploadViewProps {
  onImportSuccess: () => void;
  onSettingsUpdated?: (settings: BankPaymentSettings) => void;
  onNotify?: (msg: string) => void;
}

interface QueuedFile {
  id: string;
  fileName: string;
  valid: boolean;
  summary: string;
  errors: string[];
  normalized?: any;
}

const ALL_PACKAGE_CODES: PackageCode[] = ['vocab_grammar', 'reading', 'exam_bank', 'combo'];

export const AdminUploadView: React.FC<AdminUploadViewProps> = ({
  onImportSuccess,
  onSettingsUpdated,
  onNotify,
}) => {
  const [adminTab, setAdminTab] = useState<'bulk' | 'commerce'>('bulk');

  // --- TAB 1: BULK UPLOAD & AI PROMPTS ---
  const [contentKind, setContentKind] = useState<BulkContentKind>('exam');
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [rawPaste, setRawPaste] = useState('');
  const [showPrompt, setShowPrompt] = useState(true);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Uploaded content library preview (vocab & lessons)
  const [existingDecks, setExistingDecks] = useState<VocabDeck[]>([]);
  const [existingLessons, setExistingLessons] = useState<InteractiveLesson[]>([]);

  // Sign / Notice Image uploader
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadedMedia, setUploadedMedia] = useState<Array<{ url: string; fileName: string }>>([]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // --- TAB 2: COMMERCE (ORDERS, VOUCHERS, STUDENT PACKAGES, PAYMENT SETTINGS) ---
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [vouchers, setVouchers] = useState<ActivationCodeRecord[]>([]);
  const [students, setStudents] = useState<
    Array<{ id: string; name: string; email: string; role: string; packages: PackageCode[] }>
  >([]);
  const [studentQuery, setStudentQuery] = useState('');
  const [settingsForm, setSettingsForm] = useState<BankPaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  // Voucher creation form
  const [vPkg, setVPkg] = useState<PackageCode>('combo');
  const [vMaxUses, setVMaxUses] = useState(1);
  const [vCount, setVCount] = useState(1);
  const [vCustomCode, setVCustomCode] = useState('');
  const [vNote, setVNote] = useState('');
  const [creatingVoucher, setCreatingVoucher] = useState(false);

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const loadLibrarySummary = async () => {
    try {
      const [vRes, lRes] = await Promise.all([
        api.getVocabDecks(),
        api.getInteractiveLessons(),
      ]);
      setExistingDecks(vRes.decks || []);
      setExistingLessons(lRes.lessons || []);
    } catch {
      // ignore if tables not migrated yet
    }
  };

  const loadCommerceData = async () => {
    try {
      const [ordRes, vouRes, stuRes, setRes] = await Promise.all([
        api.getAdminOrders(),
        api.getAdminVouchers(),
        api.getAdminStudentsWithPackages(),
        api.getPaymentSettings(),
      ]);
      setOrders(ordRes.orders || []);
      setVouchers(vouRes.vouchers || []);
      setStudents(stuRes.students || []);
      setSettingsForm(setRes.settings || DEFAULT_PAYMENT_SETTINGS);
    } catch (e: any) {
      notify(e?.message || 'Không tải được dữ liệu quản trị gói học');
    }
  };

  useEffect(() => {
    loadLibrarySummary();
  }, []);

  useEffect(() => {
    if (adminTab === 'commerce') {
      loadCommerceData();
    }
  }, [adminTab]);

  // Validate a single parsed JSON object based on active contentKind
  const validateForKind = (obj: any, kind: BulkContentKind) => {
    if (kind === 'exam') return validateExamPackage(obj);
    if (kind === 'vocab') return validateVocabPackage(obj);
    return validateLessonPackage(obj, kind === 'reading_strategy' ? 'reading_strategy' : 'grammar');
  };

  const handleMultiFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setImportFeedback(null);

    const parsedQueue: QueuedFile[] = [];
    for (const file of files) {
      try {
        const text = await file.text();
        const obj = JSON.parse(text);
        const res = validateForKind(obj, contentKind);
        parsedQueue.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          fileName: file.name,
          valid: res.valid,
          summary: res.summary,
          errors: res.errors,
          normalized: res.normalized,
        });
      } catch (err: any) {
        parsedQueue.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          fileName: file.name,
          valid: false,
          summary: 'Lỗi cú pháp JSON',
          errors: [err?.message || 'File không phải JSON hợp lệ'],
        });
      }
    }

    setQueuedFiles((prev) => [...prev, ...parsedQueue]);
    e.target.value = '';
  };

  const handleAddPastedJson = () => {
    if (!rawPaste.trim()) return;
    setImportFeedback(null);
    try {
      const obj = JSON.parse(rawPaste);
      const res = validateForKind(obj, contentKind);
      setQueuedFiles((prev) => [
        ...prev,
        {
          id: `paste-${Date.now()}`,
          fileName: `JSON dán trực tiếp #${prev.length + 1}`,
          valid: res.valid,
          summary: res.summary,
          errors: res.errors,
          normalized: res.normalized,
        },
      ]);
      if (res.valid) setRawPaste('');
    } catch (err: any) {
      setQueuedFiles((prev) => [
        ...prev,
        {
          id: `paste-${Date.now()}`,
          fileName: `JSON dán trực tiếp #${prev.length + 1}`,
          valid: false,
          summary: 'Lỗi cú pháp JSON',
          errors: [err?.message || 'JSON sai định dạng'],
        },
      ]);
    }
  };

  const handleBulkPublish = async () => {
    const validItems = queuedFiles.filter((f) => f.valid && f.normalized).map((f) => f.normalized);
    if (validItems.length === 0) return;

    setImporting(true);
    setImportFeedback(null);
    try {
      const apiType: 'exam' | 'vocab' | 'lesson' =
        contentKind === 'exam' ? 'exam' : contentKind === 'vocab' ? 'vocab' : 'lesson';
      const res = await api.bulkImportContent({
        content_type: apiType,
        items: validItems,
      });
      setImportFeedback({ ok: true, text: res.message });
      notify(res.message);
      // Keep only failed files in queue so Admin can inspect & fix them
      setQueuedFiles((prev) => prev.filter((f) => !f.valid));
      onImportSuccess();
      await loadLibrarySummary();
    } catch (err: any) {
      setImportFeedback({ ok: false, text: err?.message || 'Đăng hàng loạt thất bại' });
    } finally {
      setImporting(false);
    }
  };

  const handleCopyPrompt = () => {
    const text = AI_STANDARDIZATION_PROMPTS[contentKind].prompt;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedPrompt(true);
    notify('Đã sao chép Prompt AI chuẩn hóa!');
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleDownloadSample = () => {
    const meta = AI_STANDARDIZATION_PROMPTS[contentKind];
    const blob = new Blob([JSON.stringify(meta.sampleJson, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = meta.fileHint;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSampleToPaste = () => {
    const meta = AI_STANDARDIZATION_PROMPTS[contentKind];
    setRawPaste(JSON.stringify(meta.sampleJson, null, 2));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await api.uploadMediaImage(file);
      setUploadedMedia((prev) => [res, ...prev]);
      notify(`Đã tải ảnh ${res.fileName}`);
    } catch (err: any) {
      notify(err?.message || 'Tải ảnh thất bại');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleApproveOrder = async (order: OrderRecord) => {
    try {
      await api.approveOrder(order.id);
      notify(`Đã duyệt đơn ${order.order_code} & mở ${PACKAGE_LABELS[order.package_code]}`);
      await loadCommerceData();
    } catch (err: any) {
      notify(err?.message || 'Duyệt đơn thất bại');
    }
  };

  const handleCancelOrder = async (order: OrderRecord) => {
    if (!window.confirm(`Hủy đơn hàng ${order.order_code}?`)) return;
    try {
      await api.cancelOrder(order.id);
      notify(`Đã hủy đơn ${order.order_code}`);
      await loadCommerceData();
    } catch (err: any) {
      notify(err?.message || 'Hủy đơn thất bại');
    }
  };

  const handleCreateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingVoucher(true);
    try {
      const res = await api.createAdminVouchers({
        package_code: vPkg,
        max_uses: vMaxUses,
        count: vCount,
        custom_code: vCount === 1 ? vCustomCode : undefined,
        note: vNote,
      });
      setVCustomCode('');
      setVNote('');
      notify(`Đã tạo thành công ${res.vouchers.length} mã kích hoạt!`);
      await loadCommerceData();
    } catch (err: any) {
      notify(err?.message || 'Tạo mã thất bại');
    } finally {
      setCreatingVoucher(false);
    }
  };

  const handleDeleteVoucher = async (code: string) => {
    if (!window.confirm(`Xóa mã kích hoạt ${code}?`)) return;
    try {
      await api.deleteAdminVoucher(code);
      notify(`Đã xóa mã ${code}`);
      await loadCommerceData();
    } catch (err: any) {
      notify(err?.message || 'Xóa mã thất bại');
    }
  };

  const handleToggleStudentPkg = async (
    studentId: string,
    pkgCode: PackageCode,
    currentlyHas: boolean
  ) => {
    try {
      await api.setStudentPackage(studentId, pkgCode, !currentlyHas);
      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId
            ? {
                ...s,
                packages: !currentlyHas
                  ? Array.from(new Set([...s.packages, pkgCode]))
                  : s.packages.filter((p) => p !== pkgCode),
              }
            : s
        )
      );
      notify(
        !currentlyHas
          ? `Đã mở ${PACKAGE_LABELS[pkgCode]} cho học sinh`
          : `Đã thu hồi ${PACKAGE_LABELS[pkgCode]}`
      );
    } catch (err: any) {
      notify(err?.message || 'Cập nhật gói học thất bại');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await api.savePaymentSettings(settingsForm);
      setSettingsForm(res.settings);
      onSettingsUpdated?.(res.settings);
      notify('Đã lưu cấu hình bảng giá & tài khoản VietQR!');
    } catch (err: any) {
      notify(err?.message || 'Lưu cấu hình thất bại');
    } finally {
      setSavingSettings(false);
    }
  };

  const validQueuedCount = queuedFiles.filter((f) => f.valid).length;
  const promptMeta = AI_STANDARDIZATION_PROMPTS[contentKind];
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const filteredStudents = students.filter((s) => {
    if (!studentQuery.trim()) return true;
    const q = studentQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6 animate-enter">
      {/* Studio Header */}
      <header className="bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pop-soft text-pop text-xs font-bold">
            <Sparkles size={13} />
            Trung tâm Quản trị IEC Studio
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-ink">
            Bulk Upload Học liệu &amp; Quản trị Gói học
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Chuẩn hóa nội dung bằng AI không lỗi file, đăng hàng loạt lên 4 gói học và duyệt đơn hàng VietQR / mã kích hoạt.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-paper-raised border border-hairline self-start">
          <button
            type="button"
            onClick={() => setAdminTab('bulk')}
            className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              adminTab === 'bulk'
                ? 'bg-accent text-accent-fg shadow-paper'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Upload size={15} />
            <span>Bulk Upload &amp; Chuẩn hóa AI</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('commerce')}
            className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              adminTab === 'commerce'
                ? 'bg-pop text-white shadow-paper'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <CreditCard size={15} />
            <span>Gói học, Đơn hàng &amp; Giá</span>
            {pendingOrdersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[11px] font-mono">
                {pendingOrdersCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* TAB 1: BULK UPLOAD & AI STANDARDIZATION                              */}
      {/* ==================================================================== */}
      {adminTab === 'bulk' && (
        <div className="space-y-6">
          {/* Content Kind Selector */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  kind: 'exam' as BulkContentKind,
                  label: 'Đề thi 11 dạng',
                  desc: 'Kho đề & Bài đọc thực hành',
                  icon: Layers,
                },
                {
                  kind: 'vocab' as BulkContentKind,
                  label: 'Từ vựng Flashcard',
                  desc: 'Gói Từ vựng + Ngữ pháp',
                  icon: Sparkles,
                },
                {
                  kind: 'grammar' as BulkContentKind,
                  label: 'Ngữ pháp Interactive',
                  desc: 'Bài giảng có câu hỏi nhanh',
                  icon: BookOpen,
                },
                {
                  kind: 'reading_strategy' as BulkContentKind,
                  label: 'Chiến thuật Đọc hiểu',
                  desc: 'Lý thuyết & mẹo gói Đọc hiểu',
                  icon: Code2,
                },
              ]
            ).map((opt) => {
              const active = contentKind === opt.kind;
              return (
                <button
                  key={opt.kind}
                  type="button"
                  onClick={() => {
                    setContentKind(opt.kind);
                    setQueuedFiles([]);
                    setRawPaste('');
                    setImportFeedback(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    active
                      ? 'bg-accent-soft border-accent text-ink shadow-paper'
                      : 'bg-paper-card border-hairline text-ink-secondary hover:border-hairline-strong'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <opt.icon
                      size={17}
                      className={active ? 'text-accent' : 'text-ink-muted'}
                    />
                    <span className="font-display text-sm font-extrabold text-ink">
                      {opt.label}
                    </span>
                  </div>
                  <div className="text-xs text-ink-muted mt-1">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {/* AI Standardization Prompt Box */}
          <div className="rounded-3xl bg-paper-card border border-hairline p-5 sm:p-6 shadow-paper space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-ink">
                  Prompt AI chuẩn hóa cho: {promptMeta.title}
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">{promptMeta.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="h-9 px-3.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedPrompt ? 'Đã chép Prompt' : 'Chép Prompt AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className="h-9 px-3.5 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>Tải file mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrompt((v) => !v)}
                  className="h-9 px-3 rounded-xl border border-hairline text-xs font-semibold text-ink-secondary"
                >
                  {showPrompt ? 'Thu gọn' : 'Xem Prompt'}
                </button>
              </div>
            </div>

            {showPrompt && (
              <pre className="p-4 rounded-2xl bg-paper-raised border border-hairline text-xs font-mono text-ink-secondary whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed">
                {promptMeta.prompt}
              </pre>
            )}
          </div>

          {/* 2-Column Bulk Dropzone + Validation Queue */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Multi-file Drop + Raw Paste */}
            <div className="lg:col-span-6 bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper space-y-5">
              <label className="flex flex-col items-center justify-center p-7 rounded-2xl border-2 border-dashed border-accent/35 bg-accent-soft/35 hover:bg-accent-soft/60 cursor-pointer transition-colors text-center">
                <Upload size={22} className="text-accent mb-2" />
                <span className="text-sm font-bold text-ink">
                  Chọn 1 hoặc NHIỀU file .json cùng lúc (Bulk Upload)
                </span>
                <span className="text-xs text-ink-muted mt-1">
                  Hệ thống tự kiểm tra schema từng file độc lập — file lỗi được báo chi tiết, không làm hỏng file hợp lệ
                </span>
                <input
                  type="file"
                  multiple
                  accept=".json,application/json"
                  onChange={handleMultiFileSelect}
                  className="hidden"
                />
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-ink-secondary">
                    Hoặc dán JSON do AI tạo ra
                  </label>
                  <button
                    type="button"
                    onClick={handleLoadSampleToPaste}
                    className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
                  >
                    <FileJson size={13} /> Điền nhanh JSON mẫu
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={rawPaste}
                  onChange={(e) => setRawPaste(e.target.value)}
                  placeholder="Dán khối JSON từ ChatGPT / Gemini / Claude vào đây..."
                  className="w-full p-3.5 rounded-2xl bg-paper border border-hairline-strong font-mono text-xs text-ink focus:border-accent"
                />
                <button
                  type="button"
                  disabled={!rawPaste.trim()}
                  onClick={handleAddPastedJson}
                  className="h-9 px-4 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-xs font-bold disabled:opacity-40"
                >
                  + Kiểm tra &amp; thêm vào hàng chờ đăng
                </button>
              </div>

              {/* Sign / Notice Image Uploader */}
              <div className="pt-4 border-t border-hairline space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-ink">
                      Tải ảnh biển báo / thông báo (Câu 29–30)
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      Tải ảnh lên {api.isCloudMode ? 'Supabase Storage' : 'public/exam-media'} rồi dán vào media_url
                    </div>
                  </div>
                  <label className="h-9 px-3.5 rounded-xl bg-paper hover:bg-paper-raised border border-hairline-strong text-xs font-bold text-ink inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <ImageIcon size={14} />
                    <span>{uploadingImg ? 'Đang tải...' : 'Chọn ảnh'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {uploadedMedia.length > 0 && (
                  <div className="space-y-2">
                    {uploadedMedia.map((m) => (
                      <div
                        key={m.url}
                        className="p-2.5 rounded-xl bg-paper border border-hairline flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={m.url}
                            alt={m.fileName}
                            className="w-9 h-9 rounded object-contain bg-paper-card border border-hairline shrink-0"
                          />
                          <code className="font-mono text-xs text-ink truncate">{m.url}</code>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(m.url);
                            setCopiedUrl(m.url);
                            window.setTimeout(() => setCopiedUrl(null), 1800);
                          }}
                          className="h-7 px-2.5 rounded-lg bg-paper-card border border-hairline text-xs font-semibold shrink-0"
                        >
                          {copiedUrl === m.url ? 'Đã chép' : 'Chép URL'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Per-File Validation Queue & Publish */}
            <div className="lg:col-span-6 bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline">
                <h2 className="font-display text-base font-extrabold text-ink">
                  Hàng chờ kiểm duyệt ({queuedFiles.length} mục)
                </h2>
                {queuedFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    className="text-xs font-semibold text-ink-muted hover:text-semantic-wrong"
                  >
                    Xóa hết
                  </button>
                )}
              </div>

              {importFeedback && (
                <div
                  className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                    importFeedback.ok
                      ? 'bg-semantic-correct-soft text-semantic-correct border border-semantic-correct/25'
                      : 'bg-semantic-wrong-soft text-semantic-wrong border border-semantic-wrong/25'
                  }`}
                >
                  {importFeedback.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{importFeedback.text}</span>
                </div>
              )}

              {queuedFiles.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-hairline-strong text-sm text-ink-muted">
                  Chưa có file nào trong hàng chờ. Hãy chọn nhiều file .json bên trái để kiểm tra tự động trước khi đăng.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {queuedFiles.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border space-y-1.5 ${
                        item.valid
                          ? 'bg-semantic-correct-soft/45 border-semantic-correct/30'
                          : 'bg-semantic-wrong-soft/50 border-semantic-wrong/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.valid ? (
                            <CheckCircle2
                              size={16}
                              className="text-semantic-correct shrink-0"
                            />
                          ) : (
                            <AlertCircle size={16} className="text-semantic-wrong shrink-0" />
                          )}
                          <span className="text-xs font-bold text-ink truncate">
                            {item.fileName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((f) => f.id !== item.id))
                          }
                          className="text-ink-muted hover:text-semantic-wrong"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div
                        className={`text-xs font-semibold ${
                          item.valid ? 'text-semantic-correct' : 'text-semantic-wrong'
                        }`}
                      >
                        {item.summary}
                      </div>

                      {item.errors.length > 0 && (
                        <ul className="list-disc pl-5 text-[11px] text-semantic-wrong space-y-0.5">
                          {item.errors.slice(0, 6).map((err, idx) => (
                            <li key={idx}>{err}</li>
                          ))}
                          {item.errors.length > 6 && (
                            <li>...và {item.errors.length - 6} lỗi khác</li>
                          )}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={importing || validQueuedCount === 0}
                onClick={handleBulkPublish}
                className="w-full h-12 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold shadow-paper transition-colors disabled:opacity-45"
              >
                {importing
                  ? 'Đang đăng hàng loạt...'
                  : `Đăng hàng loạt ${validQueuedCount} file hợp lệ`}
              </button>
            </div>
          </div>

          {/* Existing Vocab & Interactive Lessons Manager */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="rounded-3xl bg-paper-card border border-hairline p-5 shadow-paper space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold text-ink">
                  Bộ Flashcard Từ vựng hiện có ({existingDecks.length})
                </h3>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {existingDecks.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-paper border border-hairline flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-ink truncate">{d.title}</div>
                      <div className="text-ink-muted font-mono">
                        {d.cards.length} thẻ · {d.is_free_preview ? 'Miễn phí' : 'Trả phí'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Xóa bộ từ vựng "${d.title}"?`)) return;
                        await api.deleteVocabDeck(d.id);
                        await loadLibrarySummary();
                        notify(`Đã xóa ${d.title}`);
                      }}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-paper-card border border-hairline p-5 shadow-paper space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold text-ink">
                  Bài học Interactive hiện có ({existingLessons.length})
                </h3>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {existingLessons.map((l) => (
                  <div
                    key={l.id}
                    className="p-3 rounded-xl bg-paper border border-hairline flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-ink truncate">{l.title}</div>
                      <div className="text-ink-muted font-mono">
                        {l.category === 'grammar' ? 'Ngữ pháp' : 'Đọc hiểu'} · {l.blocks.length} khối ·{' '}
                        {l.is_free_preview ? 'Miễn phí' : 'Trả phí'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Xóa bài học "${l.title}"?`)) return;
                        await api.deleteInteractiveLesson(l.id);
                        await loadLibrarySummary();
                        notify(`Đã xóa ${l.title}`);
                      }}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: ORDERS, VOUCHERS, STUDENT PACKAGES & PAYMENT SETTINGS         */}
      {/* ==================================================================== */}
      {adminTab === 'commerce' && (
        <div className="space-y-6">
          {/* 1. Orders Approval Table */}
          <section className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-extrabold text-ink">
                  Đơn hàng đăng ký gói ({orders.length})
                </h2>
                <p className="text-xs text-ink-secondary">
                  Kiểm tra tiền về tài khoản khớp mã đơn rồi bấm “Duyệt &amp; Mở gói” (hoặc cài PayOS / SePay trên Vercel để tự động duyệt 24/7).
                </p>
              </div>
              <button
                type="button"
                onClick={loadCommerceData}
                className="h-9 px-3.5 rounded-xl bg-paper-raised text-xs font-bold text-ink hover:bg-paper-hover"
              >
                Làm mới
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-muted rounded-2xl border border-dashed border-hairline-strong">
                Chưa có đơn hàng nào. Khi học sinh bấm Mua gói qua VietQR ở trang /goi-hoc, đơn sẽ xuất hiện tại đây.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-hairline text-xs text-ink-muted">
                      <th className="py-2.5 pr-3">Mã đơn</th>
                      <th className="py-2.5 pr-3">Học sinh</th>
                      <th className="py-2.5 pr-3">Gói học</th>
                      <th className="py-2.5 pr-3">Số tiền</th>
                      <th className="py-2.5 pr-3">Trạng thái</th>
                      <th className="py-2.5 text-right">Duyệt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 pr-3 font-mono font-bold text-accent">{o.order_code}</td>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-ink">{o.user_name || 'Học sinh'}</div>
                          <div className="text-xs text-ink-muted">{o.user_email}</div>
                        </td>
                        <td className="py-3 pr-3 font-semibold text-ink">
                          {PACKAGE_LABELS[o.package_code]}
                        </td>
                        <td className="py-3 pr-3 font-mono font-bold text-ink tabular-nums">
                          {formatVnd(o.amount_vnd)}
                        </td>
                        <td className="py-3 pr-3">
                          {o.status === 'paid' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-xs font-bold">
                              Đã duyệt
                            </span>
                          )}
                          {o.status === 'pending' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-semantic-flag-soft text-semantic-flag text-xs font-bold">
                              Chờ duyệt
                            </span>
                          )}
                          {o.status === 'cancelled' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-semantic-wrong-soft text-semantic-wrong text-xs font-bold">
                              Đã hủy
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {o.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproveOrder(o)}
                                className="h-8 px-3 rounded-xl bg-semantic-correct text-white text-xs font-bold hover:opacity-95"
                              >
                                Duyệt &amp; Mở gói
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(o)}
                                className="h-8 px-2.5 rounded-xl bg-paper-raised text-ink-muted hover:text-semantic-wrong text-xs font-semibold"
                              >
                                Hủy
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. Vouchers Generator & List */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleCreateVouchers}
              className="lg:col-span-5 rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-4"
            >
              <div className="flex items-center gap-2">
                <KeyRound size={18} className="text-accent" />
                <h3 className="font-display text-base font-extrabold text-ink">
                  Tạo mã kích hoạt (Voucher)
                </h3>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-bold text-ink-secondary mb-1">
                    Gói học được mở
                  </label>
                  <select
                    value={vPkg}
                    onChange={(e) => setVPkg(e.target.value as PackageCode)}
                    className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong text-sm text-ink"
                  >
                    {ALL_PACKAGE_CODES.map((code) => (
                      <option key={code} value={code}>
                        {PACKAGE_LABELS[code]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary mb-1">
                      Số lượng mã tạo
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={vCount}
                      onChange={(e) => setVCount(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary mb-1">
                      Số lượt nhập / mã
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={vMaxUses}
                      onChange={(e) => setVMaxUses(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm"
                    />
                  </div>
                </div>

                {vCount === 1 && (
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary mb-1">
                      Mã tùy chọn (để trống để tự sinh)
                    </label>
                    <input
                      type="text"
                      value={vCustomCode}
                      onChange={(e) => setVCustomCode(e.target.value.toUpperCase())}
                      placeholder="VD: IEC-K9-VIP"
                      className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm uppercase"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-ink-secondary mb-1">
                    Ghi chú
                  </label>
                  <input
                    type="text"
                    value={vNote}
                    onChange={(e) => setVNote(e.target.value)}
                    placeholder="VD: Tặng học sinh lớp 9A1"
                    className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingVoucher}
                className="w-full h-11 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus size={16} />
                <span>{creatingVoucher ? 'Đang tạo mã...' : 'Tạo mã kích hoạt'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-3">
              <h3 className="font-display text-base font-extrabold text-ink">
                Danh sách mã kích hoạt ({vouchers.length})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {vouchers.length === 0 ? (
                  <div className="py-8 text-center text-xs text-ink-muted">Chưa có mã kích hoạt nào.</div>
                ) : (
                  vouchers.map((v) => (
                    <div
                      key={v.code}
                      className="p-3.5 rounded-2xl bg-paper border border-hairline flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <code className="font-mono text-sm font-extrabold text-accent">
                            {v.code}
                          </code>
                          <span className="px-2 py-0.5 rounded-full bg-paper-raised text-[11px] font-bold text-ink-secondary">
                            {PACKAGE_LABELS[v.package_code]}
                          </span>
                        </div>
                        <div className="text-xs text-ink-muted mt-0.5">
                          Đã dùng {v.used_count}/{v.max_uses} lượt {v.note ? `· ${v.note}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(v.code);
                            notify(`Đã chép mã ${v.code}`);
                          }}
                          className="h-8 px-2.5 rounded-xl bg-paper-card border border-hairline text-xs font-semibold hover:border-accent"
                        >
                          Chép
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVoucher(v.code)}
                          className="p-2 rounded-xl text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 3. Direct Student Package Access Control */}
          <section className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-accent" />
                <div>
                  <h3 className="font-display text-base font-extrabold text-ink">
                    Cấp / Thu hồi gói trực tiếp cho học sinh
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    Bật hoặc tắt quyền truy cập gói học cho từng học sinh ngay lập tức.
                  </p>
                </div>
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Tìm tên hoặc email..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-paper border border-hairline-strong text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-hairline text-xs text-ink-muted">
                    <th className="py-2 pr-3">Học sinh</th>
                    {ALL_PACKAGE_CODES.map((code) => (
                      <th key={code} className="py-2 px-2 text-center">
                        {PACKAGE_LABELS[code]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-ink">{s.name}</div>
                        <div className="text-xs text-ink-muted">{s.email}</div>
                      </td>
                      {ALL_PACKAGE_CODES.map((code) => {
                        const has = s.packages.includes(code);
                        return (
                          <td key={code} className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleStudentPkg(s.id, code, has)}
                              className={`h-7 px-3 rounded-full text-xs font-bold transition-colors ${
                                has
                                  ? 'bg-semantic-correct-soft text-semantic-correct'
                                  : 'bg-paper-raised text-ink-muted hover:text-ink'
                              }`}
                            >
                              {has ? 'Đang mở' : 'Tắt'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Pricing & Bank VietQR Settings */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-5"
          >
            <div>
              <h3 className="font-display text-lg font-extrabold text-ink">
                Cấu hình bảng giá gói &amp; Tài khoản nhận VietQR
              </h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                Mọi thay đổi về giá bán hoặc số tài khoản sẽ tự cập nhật trên Trang chủ và Mã VietQR của học sinh ngay lập tức.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_PACKAGE_CODES.map((code) => (
                <div key={code}>
                  <label className="block text-xs font-bold text-ink-secondary mb-1">
                    Giá {PACKAGE_LABELS[code]} (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={settingsForm.prices[code]}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        prices: { ...prev.prices, [code]: Number(e.target.value) || 0 },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm"
                  />
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">
                  Ngân hàng VietQR
                </label>
                <select
                  value={settingsForm.bank_code}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, bank_code: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong text-sm"
                >
                  {VIETNAM_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">
                  Số tài khoản
                </label>
                <input
                  type="text"
                  value={settingsForm.account_number}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, account_number: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">
                  Tên chủ tài khoản (Không dấu)
                </label>
                <input
                  type="text"
                  value={settingsForm.account_name}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      account_name: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">
                  Zalo hỗ trợ kích hoạt
                </label>
                <input
                  type="text"
                  value={settingsForm.zalo_contact}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, zalo_contact: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong font-mono text-sm"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-accent-soft/50 border border-accent/20 text-xs text-ink-secondary leading-relaxed">
              <strong className="text-accent">Thanh toán tự động 24/7 (PayOS / SePay):</strong> Hệ
              thống đã tích hợp sẵn 3 Vercel Serverless APIs tại{' '}
              <code className="font-mono text-ink">/api/payment/create-payos</code>,{' '}
              <code className="font-mono text-ink">/api/payment/payos-webhook</code> và{' '}
              <code className="font-mono text-ink">/api/payment/sepay-webhook</code>. Khi nào bạn
              muốn bật tự động duyệt không cần bấm tay, chỉ cần thêm các khóa bí mật PayOS/SePay và{' '}
              <code className="font-mono text-ink">SUPABASE_SERVICE_ROLE_KEY</code> vào Vercel
              Environment Variables (Type = Secret).
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="h-11 px-6 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center gap-2"
              >
                <Save size={16} />
                <span>{savingSettings ? 'Đang lưu...' : 'Lưu bảng giá & tài khoản'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
