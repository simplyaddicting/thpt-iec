import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Flame,
  Plus,
  Search,
  Trash2,
  Trophy,
  UserMinus,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { EDUCATION_LEVELS, SECTION_MAP } from '../config/blueprint';
import { PACKAGE_LABELS } from '../config/packages';
import type {
  ClassAnalyticsResponse,
  Classroom,
  EducationLevel,
  PackageCode,
  StudentProgressRow,
  UserProfile,
} from '../types/exam';

const CLASS_PACKAGE_OPTIONS: PackageCode[] = ['combo', 'vocab_grammar', 'reading', 'exam_bank'];

interface TeacherClassesViewProps {
  user: UserProfile;
  onInspectAttempt: (attemptId: string) => void;
  onNotify: (msg: string) => void;
}

export const TeacherClassesView: React.FC<TeacherClassesViewProps> = ({
  user,
  onInspectAttempt,
  onNotify,
}) => {
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [analytics, setAnalytics] = useState<ClassAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [schemaNotice, setSchemaNotice] = useState('');

  // Create class form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [clsName, setClsName] = useState('');
  const [clsLevel, setClsLevel] = useState<EducationLevel>('thcs');
  const [clsDesc, setClsDesc] = useState('');
  const [clsCode, setClsCode] = useState('');
  const [clsGrantedPkgs, setClsGrantedPkgs] = useState<PackageCode[]>(['combo']);
  const [creating, setCreating] = useState(false);

  // Filters & UI helpers
  const [searchTerm, setSearchTerm] = useState('');
  const [todayFilter, setTodayFilter] = useState<'all' | 'done' | 'not_done'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    try {
      const res = await api.getTeacherClasses();
      setClasses(res.classes);
      setSchemaNotice('');
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (msg.includes('classes') || msg.includes('does not exist') || msg.includes('42P01')) {
        setSchemaNotice(
          'Cần chạy file supabase/migration_v2_classes_levels.sql trong Supabase SQL Editor để kích hoạt bảng Lớp học.'
        );
      } else {
        onNotify(msg || 'Không tải được danh sách lớp học');
      }
    }
  }, [onNotify]);

  const loadAnalytics = useCallback(
    async (cid: string) => {
      setLoading(true);
      try {
        const res = await api.getClassAnalytics(cid);
        setAnalytics(res);
      } catch (e: any) {
        onNotify(e?.message || 'Không tải được thống kê học sinh');
      } finally {
        setLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    loadAnalytics(selectedClassId);
  }, [selectedClassId, loadAnalytics]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    setCreating(true);
    try {
      const res = await api.createClass({
        name: clsName,
        level: clsLevel,
        description: clsDesc,
        join_code: clsCode,
        granted_packages: clsGrantedPkgs,
        teacher_id: user.id,
      });
      setClsName('');
      setClsDesc('');
      setClsCode('');
      setClsGrantedPkgs(['combo']);
      setShowCreateForm(false);
      await loadClasses();
      setSelectedClassId(res.classroom.id);
      onNotify(`Đã tạo lớp "${res.classroom.name}" — Mã tham gia: ${res.classroom.join_code}`);
    } catch (err: any) {
      onNotify(err.message || 'Tạo lớp thất bại');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleClassPackage = async (cls: Classroom, pkg: PackageCode) => {
    const current = cls.granted_packages || [];
    const next = current.includes(pkg)
      ? current.filter((p) => p !== pkg)
      : [...current, pkg];
    try {
      await api.updateClassGrantedPackages(cls.id, next);
      await Promise.all([loadClasses(), loadAnalytics(selectedClassId)]);
      onNotify(`Đã cập nhật gói tự động cấp cho lớp ${cls.name}`);
    } catch (err: any) {
      onNotify(err?.message || 'Cập nhật gói lớp học thất bại');
    }
  };

  const handleDeleteClass = async (cls: Classroom) => {
    if (!window.confirm(`Xóa lớp "${cls.name}"? (Điểm và lịch sử làm bài của học sinh vẫn được giữ nguyên)`)) {
      return;
    }
    try {
      await api.deleteClass(cls.id);
      await loadClasses();
      if (selectedClassId === cls.id) setSelectedClassId('ALL');
      onNotify(`Đã xóa lớp ${cls.name}`);
    } catch (err: any) {
      onNotify(err.message || 'Xóa lớp thất bại');
    }
  };

  const handleRemoveStudent = async (student: StudentProgressRow) => {
    if (selectedClassId === 'ALL') return;
    if (!window.confirm(`Xóa "${student.full_name}" khỏi lớp hiện tại?`)) return;
    try {
      await api.removeStudentFromClass(selectedClassId, student.student_id);
      await Promise.all([loadClasses(), loadAnalytics(selectedClassId)]);
      onNotify(`Đã xóa ${student.full_name} khỏi lớp`);
    } catch (err: any) {
      onNotify(err.message || 'Không thể xóa học sinh khỏi lớp');
    }
  };

  const copyJoinCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    onNotify(`Đã sao chép mã lớp ${code}`);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const filteredStudents = useMemo(() => {
    const list = analytics?.students || [];
    return list.filter((s) => {
      if (todayFilter === 'done' && !s.practiced_today) return false;
      if (todayFilter === 'not_done' && s.practiced_today) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          s.full_name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analytics, searchTerm, todayFilter]);

  const exportCsvReport = () => {
    if (!analytics || filteredStudents.length === 0) {
      onNotify('Chưa có dữ liệu học sinh để xuất báo cáo');
      return;
    }
    const headers = [
      'Họ và tên',
      'Email',
      'Trạng thái hôm nay',
      'Chuỗi ngày học',
      'Từ vựng đã thuộc',
      'Bài Interactive xong',
      'Số đề đã nộp',
      'Đề đang làm dở',
      'Điểm trung bình',
      'Điểm cao nhất',
      'Mục tiêu',
      'Dạng bài yếu nhất',
    ];
    const esc = (v: string | number | null | undefined) => {
      const s = v === null || v === undefined ? '' : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filteredStudents.map((s) => {
      const weakLabel = s.weakest_section
        ? `${SECTION_MAP[s.weakest_section]?.title_vi || s.weakest_section} (${s.weakest_pct}%)`
        : 'Chưa có dữ liệu';
      return [
        s.full_name,
        s.email,
        s.practiced_today ? 'Đã luyện hôm nay' : 'Chưa làm hôm nay',
        s.current_streak,
        s.mastered_vocab_count ?? 0,
        s.completed_lessons_count ?? 0,
        s.submitted_count,
        s.in_progress_count,
        s.avg_score !== null ? s.avg_score.toFixed(2) : '',
        s.best_score !== null ? s.best_score.toFixed(2) : '',
        s.target_score.toFixed(1),
        weakLabel,
      ]
        .map(esc)
        .join(',');
    });

    // UTF-8 BOM so Excel opens Vietnamese characters perfectly
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (analytics.class_info?.join_code || 'tat-ca-hoc-sinh').toLowerCase();
    const todayStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bao-cao-iec-${slug}-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Đã tải xuống báo cáo Excel (.csv)');
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Page Header */}
      <header className="bg-paper-card rounded-3xl border border-hairline p-6 shadow-paper flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent text-xs font-bold">
            <Users size={13} strokeWidth={2.2} />
            Cổng Giáo viên & Quản trị IEC
          </span>
          <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink leading-snug">
            Quản lý lớp học & Theo dõi học sinh
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Tạo mã lớp cho học sinh tham gia, theo dõi tình hình luyện đề hằng ngày và xuất báo cáo gửi phụ huynh.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="h-11 px-5 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center gap-2 shadow-paper transition-colors duration-150 self-start sm:self-center shrink-0"
        >
          <Plus size={17} strokeWidth={2.2} />
          <span>Tạo lớp mới</span>
        </button>
      </header>

      {schemaNotice && (
        <div className="p-4 rounded-2xl bg-semantic-flag-soft border border-semantic-flag/30 text-semantic-flag text-xs font-semibold flex items-start gap-2.5">
          <AlertTriangle size={16} strokeWidth={2} className="shrink-0 mt-0.5" />
          <span>{schemaNotice}</span>
        </div>
      )}

      {/* Create New Class Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateClass}
          className="bg-paper-card rounded-3xl border border-accent/30 p-6 shadow-paper space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-ink">Tạo lớp học mới</h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs font-semibold text-ink-muted hover:text-ink"
            >
              Đóng
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Tên lớp học
              </label>
              <input
                type="text"
                required
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="VD: Lớp 9A1 — Cơ sở Đông Tác"
                className="w-full h-10 px-3.5 rounded-xl bg-paper border border-hairline-strong text-sm text-ink focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Cấp học
              </label>
              <select
                value={clsLevel}
                onChange={(e) => setClsLevel(e.target.value as EducationLevel)}
                className="w-full h-10 px-3 rounded-xl bg-paper border border-hairline-strong text-sm text-ink focus:border-accent"
              >
                {EDUCATION_LEVELS.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {lv.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Mã lớp (để trống để tự sinh)
              </label>
              <input
                type="text"
                value={clsCode}
                onChange={(e) => setClsCode(e.target.value.toUpperCase())}
                placeholder="VD: IEC9A2"
                maxLength={12}
                className="w-full h-10 px-3.5 rounded-xl bg-paper border border-hairline-strong font-mono text-sm text-ink uppercase focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
              Mô tả / Lịch học (tùy chọn)
            </label>
            <input
              type="text"
              value={clsDesc}
              onChange={(e) => setClsDesc(e.target.value)}
              placeholder="VD: Học thứ 3 & thứ 6 lúc 18h30 — Mục tiêu thi vào 10 đạt 8.5+"
              className="w-full h-10 px-3.5 rounded-xl bg-paper border border-hairline-strong text-sm text-ink focus:border-accent"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-ink-secondary">
              Tự động mở gói học cho học sinh khi nhập mã lớp này:
            </label>
            <div className="flex flex-wrap gap-2">
              {CLASS_PACKAGE_OPTIONS.map((pkg) => {
                const checked = clsGrantedPkgs.includes(pkg);
                return (
                  <button
                    key={pkg}
                    type="button"
                    onClick={() =>
                      setClsGrantedPkgs((prev) =>
                        prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]
                      )
                    }
                    className={`h-8 px-3 rounded-full text-xs font-bold border transition-colors ${
                      checked
                        ? 'bg-semantic-correct-soft border-semantic-correct text-semantic-correct'
                        : 'bg-paper border-hairline text-ink-secondary'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {PACKAGE_LABELS[pkg]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="h-10 px-4 rounded-xl border border-hairline-strong bg-paper text-sm font-semibold text-ink"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={creating}
              className="h-10 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold disabled:opacity-60"
            >
              {creating ? 'Đang tạo...' : 'Tạo lớp & lấy mã'}
            </button>
          </div>
        </form>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 4 cols: Class List */}
        <aside className="lg:col-span-4 bg-paper-card rounded-3xl border border-hairline p-3 shadow-paper space-y-1.5">
          <div className="px-3 py-2 text-xs font-bold text-ink-muted border-b border-hairline">
            Danh sách lớp ({classes.length})
          </div>

          <button
            type="button"
            onClick={() => setSelectedClassId('ALL')}
            className={`w-full text-left px-3.5 py-3 rounded-2xl transition-colors duration-150 flex items-center justify-between ${
              selectedClassId === 'ALL'
                ? 'bg-accent-soft text-accent'
                : 'text-ink-secondary hover:bg-paper-raised/70 hover:text-ink'
            }`}
          >
            <div>
              <div className={`text-sm ${selectedClassId === 'ALL' ? 'font-bold text-ink' : 'font-semibold'}`}>
                Tất cả học sinh hệ thống
              </div>
              <div className="text-xs text-ink-muted mt-0.5">Toàn bộ tài khoản học sinh đã đăng ký</div>
            </div>
            <Users size={16} strokeWidth={2} className="shrink-0" />
          </button>

          {classes.map((cls) => {
            const active = selectedClassId === cls.id;
            return (
              <div
                key={cls.id}
                onClick={() => setSelectedClassId(cls.id)}
                className={`p-3.5 rounded-2xl cursor-pointer border transition-colors duration-150 ${
                  active
                    ? 'bg-accent-soft border-accent/30'
                    : 'bg-paper border-hairline hover:bg-paper-raised/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-ink truncate">{cls.name}</div>
                    {cls.description && (
                      <div className="text-xs text-ink-muted truncate mt-0.5">{cls.description}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClass(cls);
                    }}
                    title="Xóa lớp"
                    className="p-1.5 rounded-lg text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft transition-colors duration-150 shrink-0"
                  >
                    <Trash2 size={14} strokeWidth={1.85} />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyJoinCode(cls.join_code);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-paper-card border border-hairline font-mono text-xs font-bold text-accent hover:border-accent transition-colors duration-150"
                  >
                    <span>Mã: {cls.join_code}</span>
                    {copiedCode === cls.join_code ? (
                      <Check size={12} strokeWidth={2.2} className="text-semantic-correct" />
                    ) : (
                      <Copy size={12} strokeWidth={2} />
                    )}
                  </button>
                  <span className="font-mono text-xs font-semibold text-ink-secondary tabular-nums">
                    {cls.member_count ?? 0} HS
                  </span>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Right 8 cols: Analytics & Student Roster */}
        <section className="lg:col-span-8 space-y-5">
          {/* Class Action Header */}
          <div className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  {analytics?.class_info ? analytics.class_info.name : 'Toàn bộ học sinh IEC'}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {analytics?.class_info
                    ? `Gửi mã ${analytics.class_info.join_code} vào nhóm Zalo để học sinh nhập và tự động vào lớp.`
                    : 'Theo dõi kết quả học tập, chuỗi ngày và dạng bài yếu của từng học sinh.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {analytics?.class_info && (
                  <button
                    type="button"
                    onClick={() => copyJoinCode(analytics.class_info!.join_code)}
                    className="h-9 px-3.5 rounded-xl bg-accent-soft text-accent text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Copy size={14} strokeWidth={2} />
                    <span>Chép mã {analytics.class_info.join_code}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={exportCsvReport}
                  className="h-9 px-4 rounded-xl bg-semantic-correct-soft hover:bg-semantic-correct hover:text-white text-semantic-correct text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
                >
                  <Download size={14} strokeWidth={2} />
                  <span>Xuất Excel (.csv)</span>
                </button>
              </div>
            </div>

            {analytics?.class_info && (
              <div className="pt-3 border-t border-hairline flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-ink-secondary">
                  Gói cấp tự động theo lớp:
                </span>
                {CLASS_PACKAGE_OPTIONS.map((pkg) => {
                  const active = (analytics.class_info?.granted_packages || []).includes(pkg);
                  return (
                    <button
                      key={pkg}
                      type="button"
                      onClick={() => handleToggleClassPackage(analytics.class_info!, pkg)}
                      className={`h-7 px-3 rounded-full text-xs font-bold border transition-colors ${
                        active
                          ? 'bg-semantic-correct-soft border-semantic-correct text-semantic-correct'
                          : 'bg-paper border-hairline text-ink-muted hover:text-ink'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {PACKAGE_LABELS[pkg]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4 Class KPI Cards */}
          {analytics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                {
                  label: 'Sĩ số',
                  value: String(analytics.summary.total_students),
                  sub: 'Học sinh',
                  icon: Users,
                  cls: 'bg-accent-soft text-accent',
                },
                {
                  label: 'Đã luyện hôm nay',
                  value: `${analytics.summary.practiced_today_count}/${analytics.summary.total_students}`,
                  sub: 'Chăm chỉ trong ngày',
                  icon: Flame,
                  cls: 'bg-pop-soft text-pop',
                },
                {
                  label: 'Điểm TB cả lớp',
                  value:
                    analytics.summary.avg_class_score !== null
                      ? analytics.summary.avg_class_score.toFixed(2)
                      : '—',
                  sub: 'Thang điểm 10',
                  icon: Trophy,
                  cls: 'bg-semantic-correct-soft text-semantic-correct',
                },
                {
                  label: 'Tổng bài đã nộp',
                  value: String(analytics.summary.total_submitted_attempts),
                  sub: 'Lượt làm đề',
                  icon: CheckCircle2,
                  cls: 'bg-semantic-flag-soft text-semantic-flag',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-paper-card rounded-2xl border border-hairline p-4 shadow-paper"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-secondary">{card.label}</span>
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.cls}`}>
                      <card.icon size={15} strokeWidth={2} />
                    </span>
                  </div>
                  <div className="mt-2.5 font-mono text-2xl font-bold text-ink tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-[11px] text-ink-muted mt-1">{card.sub}</div>
                </div>
              ))}
            </div>
          )}

          {/* Class Weakest Sections Summary */}
          {analytics && analytics.summary.weakest_sections.length > 0 && (
            <div className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper">
              <h3 className="font-display text-sm font-bold text-ink">
                Top 3 dạng bài cả lớp hay sai nhất (gợi ý ôn tập buổi tới)
              </h3>
              <div className="mt-3 grid sm:grid-cols-3 gap-3">
                {analytics.summary.weakest_sections.slice(0, 3).map((ws) => (
                  <div
                    key={ws.section_type}
                    className="p-3.5 rounded-2xl bg-paper border border-hairline space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-ink truncate">
                        {SECTION_MAP[ws.section_type]?.short_label || ws.section_type}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          ws.pct < 60 ? 'text-semantic-wrong' : 'text-pop'
                        }`}
                      >
                        {ws.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-raised overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ws.pct < 60 ? 'bg-semantic-wrong' : 'bg-pop'
                        }`}
                        style={{ width: `${ws.pct}%` }}
                      />
                    </div>
                    <div className="font-mono text-[11px] text-ink-muted tabular-nums">
                      Đúng {ws.correct}/{ws.total} lượt trả lời
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Student Progress Table */}
          <div className="bg-paper-card rounded-3xl border border-hairline p-5 shadow-paper space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search
                  size={15}
                  strokeWidth={2}
                  className="text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm tên hoặc email học sinh..."
                  className="w-full h-9 pl-9 pr-3.5 rounded-xl bg-paper border border-hairline-strong text-xs text-ink focus:border-accent"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { id: 'all' as const, label: 'Tất cả' },
                  { id: 'done' as const, label: 'Đã làm hôm nay' },
                  { id: 'not_done' as const, label: 'Chưa làm hôm nay' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTodayFilter(tab.id)}
                    className={`h-8 px-3 rounded-full text-xs font-semibold transition-colors duration-150 ${
                      todayFilter === tab.id
                        ? 'bg-accent text-accent-fg'
                        : 'bg-paper text-ink-secondary hover:bg-paper-raised'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-ink-muted">
                Đang tải dữ liệu học sinh...
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="py-10 text-center rounded-2xl border border-dashed border-hairline-strong text-sm text-ink-muted">
                Chưa có học sinh nào khớp bộ lọc.
                {analytics?.class_info && (
                  <div className="mt-1 text-xs">
                    Hãy gửi mã <strong className="font-mono text-accent">{analytics.class_info.join_code}</strong> cho học sinh nhập ở Góc học tập.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredStudents.map((st) => {
                  const isOpen = expandedStudentId === st.student_id;
                  return (
                    <div
                      key={st.student_id}
                      className="rounded-2xl border border-hairline bg-paper overflow-hidden"
                    >
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink">{st.full_name}</span>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                st.practiced_today
                                  ? 'bg-semantic-correct-soft text-semantic-correct'
                                  : 'bg-semantic-flag-soft text-semantic-flag'
                              }`}
                            >
                              {st.practiced_today ? 'Đã luyện hôm nay' : 'Chưa làm hôm nay'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-pop">
                              <Flame size={13} strokeWidth={2} /> {st.current_streak}d
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span>{st.email}</span>
                            <span className="text-accent font-semibold">
                              Từ vựng thuộc: {st.mastered_vocab_count ?? 0}
                            </span>
                            <span className="text-semantic-correct font-semibold">
                              Bài học xong: {st.completed_lessons_count ?? 0}
                            </span>
                            {st.weakest_section && (
                              <span className="text-semantic-wrong font-medium">
                                Yếu nhất: {SECTION_MAP[st.weakest_section]?.short_label} ({st.weakest_pct}%)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="font-mono text-base font-bold text-ink tabular-nums">
                              {st.avg_score !== null ? st.avg_score.toFixed(2) : '—'}
                            </div>
                            <div className="font-mono text-[11px] text-ink-muted tabular-nums">
                              {st.submitted_count} bài nộp
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedStudentId(isOpen ? null : st.student_id)
                            }
                            className="h-8 px-3 rounded-xl bg-paper-card hover:bg-paper-raised border border-hairline-strong text-xs font-semibold text-ink inline-flex items-center gap-1.5"
                          >
                            <Eye size={14} strokeWidth={1.85} />
                            <span>{isOpen ? 'Thu gọn' : 'Chi tiết'}</span>
                          </button>

                          {selectedClassId !== 'ALL' && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStudent(st)}
                              title="Xóa học sinh khỏi lớp"
                              className="w-8 h-8 rounded-xl flex items-center justify-center text-ink-muted hover:text-semantic-wrong hover:bg-semantic-wrong-soft transition-colors duration-150"
                            >
                              <UserMinus size={15} strokeWidth={1.85} />
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-3 border-t border-hairline bg-paper-card/70 space-y-2">
                          <div className="text-xs font-bold text-ink-secondary">
                            Các bài làm gần nhất của {st.full_name}
                          </div>
                          {st.recent_attempts.length === 0 ? (
                            <p className="text-xs text-ink-muted">Học sinh chưa bắt đầu bài làm nào.</p>
                          ) : (
                            <div className="grid sm:grid-cols-2 gap-2">
                              {st.recent_attempts.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() => onInspectAttempt(att.id)}
                                  className="p-3 rounded-xl bg-paper hover:bg-paper-raised border border-hairline flex items-center justify-between gap-2 text-left transition-colors duration-150"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-ink truncate">
                                      {att.title}
                                    </div>
                                    <div className="font-mono text-[11px] text-ink-muted tabular-nums">
                                      {new Date(att.started_at).toLocaleDateString('vi-VN')} ·{' '}
                                      {att.status === 'submitted'
                                        ? `${att.correct_count}/${att.total_questions} câu đúng`
                                        : 'Đang làm dở'}
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                      att.status === 'submitted'
                                        ? att.score_10 >= 8
                                          ? 'bg-semantic-correct-soft text-semantic-correct'
                                          : 'bg-accent-soft text-accent'
                                        : 'bg-semantic-flag-soft text-semantic-flag'
                                    }`}
                                  >
                                    {att.status === 'submitted' ? att.score_10.toFixed(2) : 'Đang làm'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
