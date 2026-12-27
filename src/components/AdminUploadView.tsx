import React, { useState } from 'react';
import { Check, Code2, Copy, Download, FileJson, Image as ImageIcon, Upload } from 'lucide-react';
import { api } from '../api/client';
import { SECTION_MAP } from '../config/blueprint';
import type { StandardizedExamPackage } from '../types/exam';

interface AdminUploadViewProps {
  onImportSuccess: () => void;
}

export const AdminUploadView: React.FC<AdminUploadViewProps> = ({ onImportSuccess }) => {
  const [rawJson, setRawJson] = useState('');
  const [parsed, setParsed] = useState<StandardizedExamPackage | null>(null);
  const [parseError, setParseError] = useState('');
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [showSchemaGuide, setShowSchemaGuide] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadedMedia, setUploadedMedia] = useState<Array<{ url: string; fileName: string }>>([]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setParseError('');
    try {
      const res = await api.uploadMediaImage(file);
      setUploadedMedia((prev) => [res, ...prev]);
    } catch (err: any) {
      setParseError(err.message || 'Tải ảnh thất bại');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const copyMediaUrl = (url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(url);
    window.setTimeout(() => setCopiedUrl(null), 2000);
  };

  const validateAndParse = (text: string) => {
    setRawJson(text);
    setSuccessMsg('');
    setServerErrors([]);
    if (!text.trim()) {
      setParsed(null);
      setParseError('');
      return;
    }
    try {
      const obj = JSON.parse(text) as StandardizedExamPackage;
      if (!obj || !Array.isArray(obj.groups)) {
        setParsed(null);
        setParseError('Thiếu mảng "groups" theo chuẩn schema');
        return;
      }
      setParsed(obj);
      setParseError('');
    } catch (e: any) {
      setParsed(null);
      setParseError(`Lỗi cú pháp JSON: ${e.message}`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => validateAndParse(String(reader.result || ''));
    reader.readAsText(file, 'utf-8');
  };

  const handleLoadSample = async () => {
    try {
      const sample = await api.getSampleUpload();
      validateAndParse(JSON.stringify(sample, null, 2));
    } catch (e: any) {
      setParseError(e.message);
    }
  };

  const handleDownloadSample = async () => {
    try {
      const sample = await api.getSampleUpload();
      const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample-standardized-pt4.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setParseError(e.message);
    }
  };

  const handleImport = async () => {
    if (!parsed) return;
    setImporting(true);
    setParseError('');
    setServerErrors([]);
    setSuccessMsg('');
    try {
      const res = await api.importStandardizedExam(parsed);
      setSuccessMsg(`${res.message} (${res.totalQuestionsAdded} câu sẵn sàng lắp đề)`);
      onImportSuccess();
    } catch (err: any) {
      setParseError(err.message || 'Nạp dữ liệu thất bại');
      if (Array.isArray(err.details)) setServerErrors(err.details);
    } finally {
      setImporting(false);
    }
  };

  const previewBreakdown = parsed
    ? parsed.groups.reduce<Record<string, { groups: number; questions: number }>>((acc, g) => {
        if (!acc[g.section_type]) acc[g.section_type] = { groups: 0, questions: 0 };
        acc[g.section_type].groups += 1;
        acc[g.section_type].questions += g.questions?.length || 0;
        return acc;
      }, {})
    : {};

  return (
    <div className="space-y-6 animate-enter">
      {/* Page Header */}
      <header className="bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-pop-soft text-pop text-xs font-bold">
            Quản trị kho đề · Tự động chia vào 11 dạng bài
          </span>
          <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink leading-snug">
            Nhập đề chuẩn hóa (JSON)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="h-10 px-4 rounded-xl bg-paper hover:bg-paper-raised border border-hairline-strong text-ink text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <FileJson size={16} strokeWidth={1.85} className="text-accent" />
            <span>Nạp gói mẫu</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="h-10 px-4 rounded-xl bg-paper hover:bg-paper-raised border border-hairline-strong text-ink text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <Download size={16} strokeWidth={1.85} className="text-ink-muted" />
            <span>Tải file mẫu</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSchemaGuide((v) => !v)}
            className="h-10 px-4 rounded-xl bg-paper-raised hover:bg-paper-hover text-ink text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <Code2 size={16} strokeWidth={1.85} className="text-ink-muted" />
            <span>{showSchemaGuide ? 'Ẩn quy ước' : 'Xem quy ước'}</span>
          </button>
        </div>
      </header>

      {/* Collapsible Schema Guide */}
      {showSchemaGuide && (
        <div className="bg-ink text-paper rounded-2xl p-5 text-xs space-y-2 overflow-x-auto">
          <div className="text-paper/80">
            Cấu trúc JSON chuẩn (dùng placeholder động {'{{1}}'}..{'{{N}}'} và thẻ &lt;u&gt; cho phần gạch chân)
          </div>
          <pre className="font-mono leading-relaxed text-paper/90">{`{
  "schema_version": "1.0",
  "exam_code": "PT4",
  "exam_title": "Practice Test 4",
  "groups": [
    {
      "id": "pt4-pron-1",
      "section_type": "pronunciation",
      "sub_type": null,
      "source_exam": "Practice Test 4",
      "media_url": null,
      "notice_box": null,
      "passage_html": null,
      "shared_options": null,
      "questions": [
        {
          "id": "pt4-pron-1-q1",
          "order_in_group": 1,
          "prompt": "Choose the word whose underlined part differs...",
          "options": { "A": "sust<u>ai</u>n", "B": "maint<u>ai</u>n", "C": "cert<u>ai</u>n", "D": "merm<u>ai</u>d" },
          "correct_answer": "C",
          "explanation": "Giải thích đáp án",
          "shuffle_options": true
        }
      ]
    }
  ]
}`}</pre>
        </div>
      )}

      {/* 2-Column Upload + Preview */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input */}
        <div className="lg:col-span-6 bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper space-y-4">
          <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-accent/30 bg-accent-soft/40 hover:bg-accent-soft/70 cursor-pointer transition-colors duration-150 text-center">
            <Upload size={18} strokeWidth={1.5} className="text-ink-muted mb-2" />
            <span className="text-sm font-medium text-ink">Chọn file .json chuẩn hóa từ máy</span>
            <span className="text-xs text-ink-muted mt-1">
              Hoặc dán trực tiếp nội dung JSON vào khung bên dưới
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-ink-secondary">Nội dung JSON</label>
              {rawJson && (
                <button
                  type="button"
                  onClick={() => validateAndParse('')}
                  className="text-xs text-ink-muted hover:text-semantic-wrong transition-colors duration-150"
                >
                  Xóa nội dung
                </button>
              )}
            </div>
            <textarea
              rows={14}
              value={rawJson}
              onChange={(e) => validateAndParse(e.target.value)}
              placeholder='Dán JSON hoặc chọn "Nạp gói mẫu PT4"'
              className="w-full p-3.5 rounded-xl bg-paper border border-hairline-strong font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          {parseError && (
            <div className="p-3.5 rounded-lg bg-semantic-wrong-soft border border-semantic-wrong/25 text-semantic-wrong text-xs space-y-1">
              <div className="font-medium">{parseError}</div>
              {serverErrors.length > 0 && (
                <ul className="list-disc pl-5 space-y-0.5">
                  {serverErrors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-lg bg-semantic-correct-soft border border-semantic-correct/25 text-semantic-correct text-xs font-medium">
              {successMsg}
            </div>
          )}

          {/* Sign / Notice Image Uploader */}
          <div className="pt-4 border-t border-hairline space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-ink">
                  Tải ảnh biển báo / thông báo (Câu 29–30)
                </div>
                <div className="text-xs text-ink-muted">
                  Tải ảnh lên {api.isCloudMode ? 'Supabase Storage' : 'public/exam-media'} rồi sao chép đường dẫn vào trường media_url
                </div>
              </div>
              <label className="h-8 px-3 rounded-lg bg-paper hover:bg-paper-raised border border-hairline-strong text-xs font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150 shrink-0">
                <ImageIcon size={14} strokeWidth={1.5} className="text-ink-muted" />
                <span>{uploadingImg ? 'Đang tải' : 'Chọn ảnh'}</span>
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
                    className="p-2.5 rounded-lg bg-paper border border-hairline flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={m.url}
                        alt={m.fileName}
                        className="w-10 h-10 rounded object-contain bg-paper-card border border-hairline shrink-0"
                      />
                      <code className="font-mono text-xs text-ink truncate">{m.url}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyMediaUrl(m.url)}
                      className="h-7 px-2.5 rounded-md bg-paper-card hover:bg-paper-raised border border-hairline-strong text-xs text-ink inline-flex items-center gap-1 shrink-0 transition-colors duration-150"
                    >
                      {copiedUrl === m.url ? (
                        <>
                          <Check size={13} strokeWidth={1.5} className="text-semantic-correct" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} strokeWidth={1.5} className="text-ink-muted" />
                          <span>Chép URL</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Distribution Preview */}
        <div className="lg:col-span-6 bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper space-y-4">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-hairline">
            <h2 className="font-display text-base font-bold text-ink">Xem trước phân bổ vào 11 kho</h2>
            {parsed && (
              <span className="font-mono text-xs text-semantic-correct tabular-nums">
                Hợp lệ · {parsed.groups.length} nhóm
              </span>
            )}
          </div>

          {!parsed ? (
            <div className="py-12 px-4 text-center rounded-xl border border-dashed border-hairline-strong text-ink-muted text-sm">
              Chưa có dữ liệu. Chọn file JSON hoặc bấm Nạp gói mẫu PT4 để kiểm tra.
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-lg bg-paper border border-hairline text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Gói đề</span>
                  <span className="font-medium text-ink">
                    {parsed.exam_title || parsed.exam_code}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Tổng số lượng nạp</span>
                  <span className="font-mono text-accent font-medium tabular-nums">
                    {parsed.groups.length} nhóm ·{' '}
                    {parsed.groups.reduce((s, g) => s + (g.questions?.length || 0), 0)} câu
                  </span>
                </div>
              </div>

              <div className="divide-y divide-hairline border-y border-hairline">
                {Object.entries(previewBreakdown).map(([sec, stat]) => {
                  const meta = SECTION_MAP[sec as keyof typeof SECTION_MAP];
                  return (
                    <div
                      key={sec}
                      className="h-10 px-1 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-ink-muted tabular-nums w-5">
                          {meta ? String(meta.part_number).padStart(2, '0') : '—'}
                        </span>
                        <span className="text-ink truncate">{meta?.title_vi || sec}</span>
                      </div>
                      <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                        +{stat.groups} nhóm ({stat.questions} câu)
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Specimen preview */}
              <div className="space-y-2">
                <div className="text-xs text-ink-muted">Mẫu hiển thị sau khi nạp</div>
                {parsed.groups.slice(0, 2).map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-lg bg-paper border border-hairline text-xs space-y-1.5"
                  >
                    <div className="font-mono text-accent">{g.id}</div>
                    {g.questions[0] && (
                      <>
                        <div
                          className="rich-exam-text text-ink font-medium"
                          dangerouslySetInnerHTML={{ __html: g.questions[0].prompt }}
                        />
                        {g.questions[0].options && (
                          <div className="grid grid-cols-2 gap-1 text-ink-secondary">
                            {(['A', 'B', 'C', 'D'] as const).map((k) => (
                              <div key={k} className="rich-exam-text">
                                <span className="font-mono">{k}.</span>{' '}
                                <span
                                  dangerouslySetInnerHTML={{ __html: g.questions[0].options![k] }}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={importing}
                onClick={handleImport}
                className="w-full h-11 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                {importing ? 'Đang lưu vào kho...' : 'Xác nhận nạp vào 11 kho dạng bài'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
