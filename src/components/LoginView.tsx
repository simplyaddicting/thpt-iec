import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Award, CheckCircle2, Flame, Moon, Sun, Target } from 'lucide-react';
import { api } from '../api/client';
import type { ThemeMode } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import type { UserProfile } from '../types/exam';

interface LoginViewProps {
  onSuccess: (user: UserProfile) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess, theme, onToggleTheme }) => {
  const [searchParams] = useSearchParams();
  const initialIsRegister = searchParams.get('mode') === 'register';
  const [mode, setMode] = useState<'login' | 'register'>(initialIsRegister ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(
    initialIsRegister || api.isCloudMode ? '' : 'hocsinh@eng10.vn'
  );
  const [password, setPassword] = useState(
    initialIsRegister || api.isCloudMode ? '' : '123456'
  );
  const [targetScore, setTargetScore] = useState(9.0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        onSuccess(res.user);
      } else {
        const res = await api.register({ name, email, password, target_score: targetScore });
        onSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.login(demoEmail, '123456');
      onSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Đăng nhập nhanh thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await api.loginWithGoogle();
    } catch (err: any) {
      setError(err.message || 'Không thể kết nối đăng nhập Google');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col lg:flex-row">
      {/* Left Side: Fresh Student Showcase & Live Interactive Specimen */}
      <div className="lg:w-7/12 bg-paper-card border-b lg:border-b-0 lg:border-r border-hairline px-6 py-8 sm:px-12 lg:px-16 lg:py-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3">
            <BrandLogo size="hero" />
            <Link
              to="/"
              className="h-9 px-3.5 rounded-full bg-paper hover:bg-paper-raised border border-hairline text-xs font-bold text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Về trang chủ</span>
            </Link>
          </div>

          <div className="mt-8 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent-soft text-accent text-xs font-bold">
            <Target size={14} strokeWidth={2} />
            <span>Chuẩn cấu trúc thi vào 10 · 40 câu · 60 phút</span>
          </div>

          <h1 className="mt-4 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.18] tracking-[-0.02em] text-ink max-w-xl">
            Trung tâm Ngoại ngữ IEC
          </h1>
          <p className="mt-2 text-base sm:text-lg font-bold text-pop">
            Nền tảng học &amp; luyện thi Tiếng Anh mỗi ngày
          </p>
          <p className="mt-3 text-sm sm:text-base text-ink-secondary leading-7 max-w-lg">
            Chia 16 bộ đề chuẩn hóa thành 11 kho dạng bài riêng. Mỗi lần bấm luyện đề, hệ thống lắp ngay đề mới 40 câu theo khung chuẩn và ưu tiên phần bạn cần cải thiện nhất.
          </p>

          {/* Compact Student Benefit Badges */}
          <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pop-soft text-pop">
              <Flame size={14} strokeWidth={2} /> Giữ chuỗi luyện mỗi ngày
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-semantic-correct-soft text-semantic-correct">
              <CheckCircle2 size={14} strokeWidth={2} /> Chấm điểm & giải thích ngay
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-soft text-accent">
              <Award size={14} strokeWidth={2} /> Mở khóa huy hiệu học tập
            </span>
          </div>
        </div>

        {/* Live Exam Preview Card */}
        <div className="mt-9 bg-paper rounded-3xl border border-hairline-strong shadow-paper p-6 max-w-xl">
          <div className="flex items-center justify-between pb-3.5 border-b border-hairline text-xs">
            <span className="font-mono font-semibold text-ink-secondary tabular-nums">
              Đề mẫu trực quan · 11 dạng bài
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct font-bold">
              640 câu sẵn sàng
            </span>
          </div>

          <div className="pt-4 pb-4 border-b border-hairline">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs font-bold text-accent bg-accent-soft px-2 py-0.5 rounded-lg tabular-nums shrink-0">
                01
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink-secondary leading-relaxed">
                  Chọn từ có phần gạch chân phát âm khác với ba từ còn lại
                </p>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                  {[
                    { k: 'A', html: 'typh<u>oo</u>n', active: false },
                    { k: 'B', html: 'ch<u>oo</u>se', active: false },
                    { k: 'C', html: 'fl<u>oo</u>d', active: true },
                    { k: 'D', html: 'sp<u>oo</u>n', active: false },
                  ].map((opt) => (
                    <div
                      key={opt.k}
                      className={`px-2.5 py-2 rounded-xl border flex items-center gap-2 ${
                        opt.active
                          ? 'bg-accent-soft border-accent/40 text-ink font-semibold'
                          : 'bg-paper-card border-hairline text-ink-secondary'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                          opt.active
                            ? 'bg-accent text-accent-fg'
                            : 'bg-paper-raised text-ink-muted'
                        }`}
                      >
                        {opt.k}
                      </span>
                      <span
                        className="rich-exam-text"
                        dangerouslySetInnerHTML={{ __html: opt.html }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between gap-3 text-xs text-ink-muted">
            <span className="font-medium text-ink-secondary">Tự lưu tiến độ · Ôn lại câu hay sai</span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {['01', '02', '03', '04', '05'].map((num, idx) => (
                <span
                  key={num}
                  className={`w-7 h-7 rounded-xl font-mono text-[11px] font-bold flex items-center justify-center tabular-nums ${
                    idx === 0 || idx === 2
                      ? 'bg-accent text-accent-fg'
                      : 'bg-paper-card border border-hairline text-ink-muted'
                  }`}
                >
                  {num}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 pt-5 border-t border-hairline text-xs text-ink-muted space-y-1">
          <div className="font-bold text-ink-secondary">
            TRUNG TÂM NGOẠI NGỮ IEC · Công ty TNHH Tư vấn giáo dục D.E.S
          </div>
          <div>MST: 0109277673 · Email: tuvandaotaodes@gmail.com</div>
          <div>Số 10 Ngõ 19 phố Đông Tác, Phường Kim Liên, Thành phố Hà Nội</div>
        </div>
      </div>

      {/* Right Side: Rounded Student Auth Card */}
      <div className="lg:w-5/12 flex flex-col justify-center px-6 py-8 sm:px-12 relative">
        <div className="flex justify-end mb-6 lg:mb-0 lg:absolute lg:top-6 lg:right-8">
          <button
            type="button"
            onClick={onToggleTheme}
            className="h-9 px-3.5 rounded-full bg-paper-card hover:bg-paper-raised border border-hairline text-xs font-semibold text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 shadow-paper transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <Sun size={15} strokeWidth={1.85} className="text-pop" />
            ) : (
              <Moon size={15} strokeWidth={1.85} className="text-accent" />
            )}
            <span>{theme === 'dark' ? 'Nền sáng' : 'Nền tối'}</span>
          </button>
        </div>

        <div className="w-full max-w-md mx-auto bg-paper-card rounded-3xl border border-hairline shadow-paper p-7 sm:p-8 animate-enter">
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-paper-raised mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`h-10 rounded-xl text-sm font-bold transition-colors duration-150 ${
                mode === 'login'
                  ? 'bg-paper-card text-accent shadow-paper'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`h-10 rounded-xl text-sm font-bold transition-colors duration-150 ${
                mode === 'register'
                  ? 'bg-paper-card text-accent shadow-paper'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Tạo tài khoản
            </button>
          </div>

          <h2 className="font-display text-2xl font-extrabold text-ink">
            {mode === 'login' ? 'Vào góc học tập' : 'Bắt đầu hành trình lớp 10'}
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">
            {mode === 'login'
              ? 'Đăng nhập để giữ chuỗi ngày học và xem lại kết quả các đề đã làm'
              : 'Chỉ mất 15 giây để tạo tài khoản và làm đề ngẫu nhiên đầu tiên'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                  Họ và tên của bạn
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Anh"
                  className="w-full h-11 px-4 rounded-xl bg-paper border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tenban@gmail.com"
                className="w-full h-11 px-4 rounded-xl bg-paper border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full h-11 px-4 rounded-xl bg-paper border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            {mode === 'register' && (
              <div className="p-3.5 rounded-2xl bg-paper-raised/70 border border-hairline">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-ink-secondary">Mục tiêu điểm Tiếng Anh vào 10</span>
                  <span className="font-mono font-bold text-accent px-2 py-0.5 rounded-full bg-accent-soft tabular-nums">
                    {targetScore.toFixed(1)} điểm
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={10}
                  step={0.5}
                  value={targetScore}
                  onChange={(e) => setTargetScore(Number(e.target.value))}
                  className="w-full accent-accent"
                />
              </div>
            )}

            {error && (
              <div className="px-4 py-3 rounded-xl bg-semantic-wrong-soft border border-semantic-wrong/25 text-semantic-wrong text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
            >
              {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập ngay' : 'Tạo tài khoản & học ngay'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full h-11 px-5 rounded-xl bg-paper hover:bg-paper-raised border border-hairline-strong text-ink text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors duration-150 disabled:opacity-60"
            >
              <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62Z"
                />
                <path
                  fill="currentColor"
                  d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z"
                />
                <path
                  fill="currentColor"
                  d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z"
                />
                <path
                  fill="currentColor"
                  d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59A8.96 8.96 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z"
                />
              </svg>
              <span>Tiếp tục với Google</span>
            </button>
          </form>

          {!api.isCloudMode ? (
            <div className="mt-6 pt-5 border-t border-hairline space-y-2">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span className="font-semibold">Vào nhanh để thử nghiệm</span>
                <span className="font-mono">Local</span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('hocsinh@eng10.vn')}
                className="w-full px-4 py-3 rounded-2xl bg-paper hover:bg-paper-raised border border-hairline flex items-center justify-between text-left transition-colors duration-150"
              >
                <div>
                  <div className="text-sm font-bold text-ink">Học sinh lớp 9A</div>
                  <div className="text-xs text-ink-muted">Làm đề ngẫu nhiên và theo dõi chuỗi ngày</div>
                </div>
                <ArrowRight size={16} strokeWidth={2} className="text-accent shrink-0" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('giaovien@eng10.vn')}
                className="w-full px-4 py-3 rounded-2xl bg-paper hover:bg-paper-raised border border-hairline flex items-center justify-between text-left transition-colors duration-150"
              >
                <div>
                  <div className="text-sm font-bold text-ink">Giáo viên quản trị</div>
                  <div className="text-xs text-ink-muted">Duyệt 11 kho đề và nhập file JSON</div>
                </div>
                <ArrowRight size={16} strokeWidth={2} className="text-pop shrink-0" />
              </button>
            </div>
          ) : (
            <div className="mt-6 pt-4 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
              <span>Đồng bộ dữ liệu học tập</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-semantic-correct">
                <span className="w-2 h-2 rounded-full bg-semantic-correct" />
                Cloud sẵn sàng
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
