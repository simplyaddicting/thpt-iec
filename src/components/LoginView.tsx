import React, { useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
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
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('hocsinh@eng10.vn');
  const [password, setPassword] = useState('123456');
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
      {/* Left Side: Editorial Desk & Real Printed Exam Specimen */}
      <div className="lg:w-7/12 bg-paper-sidebar border-b lg:border-b-0 lg:border-r border-hairline px-6 py-8 sm:px-12 lg:px-16 lg:py-12 flex flex-col justify-between">
        <div>
          <BrandLogo size="hero" />

          <h1 className="mt-8 lg:mt-10 font-serif text-3xl sm:text-4xl lg:text-[44px] font-normal leading-[1.12] tracking-[-0.02em] text-ink max-w-xl">
            Ôn thi vào 10 Cô Hòa
          </h1>
          <p className="mt-2 text-base font-medium text-accent">
            Kho đề luyện thi vào 10 Tiếng Anh
          </p>
          <p className="mt-3 text-sm sm:text-base text-ink-secondary leading-relaxed max-w-lg">
            Chia bộ đề ôn luyện thành 11 kho dạng bài độc lập. Mỗi lần bấm tạo đề, hệ thống lắp ghép ngẫu nhiên đúng khung 40 câu trong 60 phút, ưu tiên phần bạn chưa làm hoặc từng sai.
          </p>
        </div>

        {/* The Moment: Real Coded Printed Exam Sheet Specimen */}
        <div className="mt-10 lg:mt-12 bg-paper-card rounded-2xl border border-hairline-strong shadow-float p-6 max-w-xl">
          <div className="flex items-center justify-between pb-3 border-b border-hairline text-xs text-ink-muted">
            <span className="font-mono tabular-nums">Khung chuẩn 2025 · 40 câu · 60 phút</span>
            <span className="font-mono text-accent">Đề lắp ngẫu nhiên</span>
          </div>

          {/* Sample Question 01 (Pronunciation — Signature underline) */}
          <div className="pt-4 pb-4 border-b border-hairline">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">01</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-ink-secondary">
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
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-2 ${
                        opt.active
                          ? 'bg-accent-soft border-accent/40 text-ink'
                          : 'bg-paper border-hairline text-ink-secondary'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full font-mono text-xs flex items-center justify-center shrink-0 ${
                          opt.active
                            ? 'bg-accent text-accent-fg'
                            : 'border border-hairline-strong text-ink-muted'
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

          {/* Sample Question 13 (Short Cloze dynamic blank) */}
          <div className="pt-4 pb-4 border-b border-hairline">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">13</span>
              <p className="text-sm text-ink leading-relaxed">
                Make sure your loved ones are fine; check to see if there is{' '}
                <span className="exam-blank-badge">(13) ______</span> damage after the storm.
              </p>
            </div>
          </div>

          {/* Sample OMR Answer Strip */}
          <div className="pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span>11 kho dạng bài</span>
              <span>·</span>
              <span>Lưu lịch sử từng đề</span>
            </div>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {['01', '02', '03', '04', '05'].map((num, idx) => (
                <span
                  key={num}
                  className={`w-6 h-6 rounded-md font-mono text-[11px] flex items-center justify-center tabular-nums ${
                    idx === 0 || idx === 2
                      ? 'bg-accent text-accent-fg'
                      : 'bg-paper-raised text-ink-muted'
                  }`}
                >
                  {num}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 text-xs text-ink-muted">
          Cấu trúc 40 câu theo chương trình Tiếng Anh THCS 2018 · Hà Nội 2025
        </div>
      </div>

      {/* Right Side: Quiet Auth Form */}
      <div className="lg:w-5/12 flex flex-col justify-center px-6 py-8 sm:px-12 relative">
        <div className="flex justify-end mb-6 lg:mb-0 lg:absolute lg:top-6 lg:right-8">
          <button
            type="button"
            onClick={onToggleTheme}
            className="h-8 px-3 rounded-lg bg-paper-card hover:bg-paper-raised border border-hairline text-xs text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <Sun size={14} strokeWidth={1.5} />
            ) : (
              <Moon size={14} strokeWidth={1.5} />
            )}
            <span>{theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}</span>
          </button>
        </div>

        <div className="w-full max-w-sm mx-auto animate-enter">
          <div className="flex items-center gap-6 border-b border-hairline mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`pb-3 text-sm font-medium border-b-2 -mb-px transition-colors duration-150 ${
                mode === 'login'
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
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
              className={`pb-3 text-sm font-medium border-b-2 -mb-px transition-colors duration-150 ${
                mode === 'register'
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              Tạo tài khoản
            </button>
          </div>

          <h2 className="text-xl font-medium text-ink">
            {mode === 'login' ? 'Đăng nhập vào bàn học' : 'Tạo tài khoản học sinh'}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === 'login'
              ? 'Lưu kết quả làm bài, lịch sử đề và chuỗi ngày ôn tập'
              : 'Bắt đầu làm đề ngẫu nhiên và theo dõi tiến độ 11 dạng bài'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs text-ink-secondary mb-1.5">Họ và tên</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Trần Gia Bảo"
                  className="w-full h-10 px-3 rounded-lg bg-paper-card border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-ink-secondary mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hocsinh@eng10.vn"
                className="w-full h-10 px-3 rounded-lg bg-paper-card border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs text-ink-secondary mb-1.5">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full h-10 px-3 rounded-lg bg-paper-card border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>

            {mode === 'register' && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-ink-secondary">Mục tiêu điểm vào 10</span>
                  <span className="font-mono font-medium text-accent tabular-nums">
                    {targetScore.toFixed(1)}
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
              <div className="px-3 py-2.5 rounded-lg bg-semantic-wrong-soft border border-semantic-wrong/25 text-semantic-wrong text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium shadow-paper transition-colors duration-150 active:scale-[0.98] disabled:opacity-60"
            >
              {loading ? 'Đang xử lý' : mode === 'login' ? 'Tiếp tục' : 'Tạo tài khoản'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full h-10 px-4 rounded-lg bg-paper-card hover:bg-paper-raised border border-hairline-strong text-ink text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-60"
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

          {/* Demo Accounts (Local Mode only) */}
          {!api.isCloudMode ? (
            <div className="mt-8 pt-6 border-t border-hairline space-y-2">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>Tài khoản dùng thử</span>
                <span className="font-mono">Chế độ cục bộ</span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('hocsinh@eng10.vn')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-paper-card hover:bg-paper-raised border border-hairline flex items-center justify-between text-left transition-colors duration-150"
              >
                <div>
                  <div className="text-sm font-medium text-ink">Học sinh lớp 9A</div>
                  <div className="text-xs text-ink-muted">Làm đề ngẫu nhiên và xem lịch sử</div>
                </div>
                <ArrowRight size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('giaovien@eng10.vn')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-paper-card hover:bg-paper-raised border border-hairline flex items-center justify-between text-left transition-colors duration-150"
              >
                <div>
                  <div className="text-sm font-medium text-ink">Giáo viên quản trị</div>
                  <div className="text-xs text-ink-muted">Duyệt 11 kho đề và nhập file JSON</div>
                </div>
                <ArrowRight size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
              </button>
            </div>
          ) : (
            <div className="mt-6 pt-4 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
              <span>Xác thực Supabase</span>
              <span className="font-mono text-accent">Cloud đang bật</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
