import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  KeyRound,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import {
  PACKAGES_CATALOG,
  PACKAGE_LABELS,
  buildVietQrUrl,
  formatVnd,
  getPackagePrice,
} from '../config/packages';
import type {
  BankPaymentSettings,
  OrderRecord,
  PackageCode,
  UserEntitlements,
  UserProfile,
} from '../types/exam';

interface PackagesStoreViewProps {
  user: UserProfile | null;
  entitlements: UserEntitlements;
  paymentSettings: BankPaymentSettings;
  onRefreshEntitlements: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const PackagesStoreView: React.FC<PackagesStoreViewProps> = ({
  user,
  entitlements,
  paymentSettings,
  onRefreshEntitlements,
  onNotify,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [voucherCode, setVoucherCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [creatingPkg, setCreatingPkg] = useState<PackageCode | null>(null);

  // Active checkout modal state
  const [checkoutOrder, setCheckoutOrder] = useState<OrderRecord | null>(null);
  const [payosInfo, setPayosInfo] = useState<{
    configured: boolean;
    checkoutUrl?: string;
    qrCode?: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const res = await api.getMyOrders(user.id);
      setOrders(res.orders || []);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [user?.id]);

  // If returning from PayOS ?paid=...
  useEffect(() => {
    const paidCode = searchParams.get('paid');
    if (paidCode && user) {
      onRefreshEntitlements();
      loadOrders();
      onNotify(`Đơn hàng ${paidCode} đã hoàn tất thanh toán!`);
    }
  }, [searchParams, user?.id]);

  const highlightedPkg = (searchParams.get('pkg') || '') as PackageCode | '';

  const isOwned = (code: PackageCode) => {
    if (code === 'combo') return entitlements.has_combo;
    if (code === 'vocab_grammar') return entitlements.has_vocab_grammar;
    if (code === 'reading') return entitlements.has_reading;
    return entitlements.has_exam_bank;
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNotify('Hãy đăng nhập trước khi nhập mã kích hoạt nhé!');
      navigate('/dang-nhap');
      return;
    }
    if (!voucherCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await api.redeemVoucher(user.id, voucherCode);
      setVoucherCode('');
      await onRefreshEntitlements();
      onNotify(`Kích hoạt thành công ${PACKAGE_LABELS[res.package_code]}!`);
    } catch (err: any) {
      onNotify(err?.message || 'Mã kích hoạt không hợp lệ');
    } finally {
      setRedeeming(false);
    }
  };

  const handleBuyPackage = async (pkgCode: PackageCode) => {
    if (!user) {
      onNotify('Vui lòng đăng nhập để tạo đơn hàng và kích hoạt gói học');
      navigate('/dang-nhap');
      return;
    }
    setCreatingPkg(pkgCode);
    try {
      const res = await api.createOrder({ user, package_code: pkgCode });
      setCheckoutOrder(res.order);
      setPayosInfo(null);
      await loadOrders();

      // Tự động kiểm tra xem PayOS đã được cấu hình trên Vercel chưa
      const payos = await api.tryPayosCheckout(res.order);
      setPayosInfo(payos);
    } catch (err: any) {
      onNotify(err?.message || 'Không tạo được đơn hàng');
    } finally {
      setCreatingPkg(null);
    }
  };

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    onNotify(`Đã sao chép ${label}`);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="space-y-7 animate-enter">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pop">
            <Crown size={15} />
            <span>GÓI HỌC &amp; KÍCH HOẠT TÀI KHOẢN IEC</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink mt-1">
            Chọn gói ôn thi vào 10 phù hợp với bạn
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Thanh toán chuyển khoản nhanh qua VietQR hoặc nhập mã kích hoạt do Trung tâm IEC cấp.
          </p>
        </div>

        {!user && (
          <Link
            to="/dang-nhap"
            className="h-10 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold inline-flex items-center gap-2 self-start"
          >
            <span>Đăng nhập để mua gói</span>
            <ArrowRight size={15} />
          </Link>
        )}
      </div>

      {/* Active Entitlements Banner */}
      {user && (
        <div className="rounded-3xl bg-paper-card border border-hairline p-5 sm:p-6 shadow-paper flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <ShieldCheck size={18} className="text-semantic-correct" />
              <span>Quyền truy cập hiện tại của {user.name}</span>
            </div>
            {entitlements.unlocked.length === 0 ? (
              <p className="text-xs sm:text-sm text-ink-secondary">
                Bạn đang dùng chế độ <strong className="text-ink">Học thử miễn phí</strong> (mở sẵn
                1 bộ Flashcard, 1 bài Ngữ pháp, 1 bài Đọc hiểu và 1 đề thi thử). Hãy chọn gói hoặc
                nhập mã kích hoạt bên cạnh để mở toàn bộ kho học liệu!
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {entitlements.sources.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-semantic-correct-soft text-semantic-correct text-xs font-semibold"
                  >
                    <CheckCircle2 size={13} />
                    <span>
                      {PACKAGE_LABELS[s.package_code]} · {s.label}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Voucher Redemption Form */}
          <form onSubmit={handleRedeem} className="flex flex-col sm:flex-row gap-2 shrink-0">
            <div className="relative">
              <KeyRound
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã kích hoạt (VD: IEC-...)"
                className="h-10 pl-9 pr-3 w-full sm:w-64 rounded-xl bg-paper-raised border border-hairline text-sm font-mono uppercase text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>
            <button
              type="submit"
              disabled={redeeming || !voucherCode.trim()}
              className="h-10 px-4 rounded-xl bg-ink text-paper-card text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {redeeming ? 'Đang mở...' : 'Kích hoạt ngay'}
            </button>
          </form>
        </div>
      )}

      {!api.isCloudMode && user && entitlements.unlocked.length === 0 && (
        <div className="px-4 py-3 rounded-2xl bg-accent-soft border border-accent/20 text-xs text-accent flex flex-wrap items-center justify-between gap-2">
          <span>
            <Sparkles size={14} className="inline mr-1" />
            <strong>Mẹo test nhanh chế độ Local:</strong> Bạn có thể nhập mã{' '}
            <code className="font-mono font-bold px-1.5 py-0.5 rounded bg-paper-card">
              IEC-DEMO-COMBO
            </code>{' '}
            ở ô trên để thử kích hoạt toàn bộ gói Combo ngay lập tức!
          </span>
        </div>
      )}

      {/* 4 Package Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {PACKAGES_CATALOG.map((pkg) => {
          const price = getPackagePrice(pkg.code, paymentSettings);
          const owned = isOwned(pkg.code);
          const isCombo = pkg.code === 'combo';
          const isHighlighted = highlightedPkg === pkg.code;

          return (
            <div
              key={pkg.code}
              className={`rounded-3xl p-6 flex flex-col justify-between border transition-all ${
                isHighlighted
                  ? 'bg-paper-card border-accent shadow-float ring-2 ring-accent/30'
                  : isCombo
                    ? 'bg-paper-card border-pop/50 shadow-float ring-1 ring-pop/20'
                    : 'bg-paper-card border-hairline shadow-paper'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {isCombo && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pop text-white text-[11px] font-bold mb-2">
                        <Crown size={12} />
                        TIẾT KIỆM NHẤT · MỞ TẤT CẢ
                      </span>
                    )}
                    <h2 className="font-display text-xl font-extrabold text-ink">{pkg.name}</h2>
                    <p className="text-xs sm:text-sm text-ink-secondary mt-1">{pkg.tagline}</p>
                  </div>
                  {owned && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-semantic-correct-soft text-semantic-correct text-xs font-bold shrink-0">
                      <CheckCircle2 size={14} />
                      Đang mở
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-2.5">
                  <span className="font-mono text-3xl font-extrabold text-ink tabular-nums">
                    {formatVnd(price)}
                  </span>
                  {pkg.original_price_vnd && pkg.original_price_vnd > price && (
                    <span className="font-mono text-sm text-ink-muted line-through tabular-nums">
                      {formatVnd(pkg.original_price_vnd)}
                    </span>
                  )}
                  <span className="text-xs text-ink-muted">/ trọn năm ôn thi</span>
                </div>

                <ul className="mt-4 space-y-2">
                  {pkg.highlights.map((h, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs sm:text-sm text-ink-secondary"
                    >
                      <CheckCircle2
                        size={15}
                        className={`shrink-0 mt-0.5 ${
                          isCombo ? 'text-pop' : 'text-semantic-correct'
                        }`}
                      />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-hairline flex items-center gap-2.5">
                {owned ? (
                  <Link
                    to={pkg.code === 'combo' ? '/tu-vung-va-ngu-phap' : pkg.route}
                    className="flex-1 h-11 px-4 rounded-2xl bg-semantic-correct-soft text-semantic-correct text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <CheckCircle2 size={16} />
                    <span>Vào học ngay</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={creatingPkg !== null}
                    onClick={() => handleBuyPackage(pkg.code)}
                    className={`flex-1 h-11 px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-60 ${
                      isCombo
                        ? 'bg-pop hover:opacity-95 text-white'
                        : 'bg-accent hover:bg-accent-hover text-accent-fg'
                    }`}
                  >
                    <QrCode size={16} />
                    <span>
                      {creatingPkg === pkg.code ? 'Đang tạo mã QR...' : 'Mua gói qua VietQR'}
                    </span>
                  </button>
                )}

                {!isCombo && !owned && (
                  <Link
                    to={pkg.route}
                    className="h-11 px-4 rounded-2xl bg-paper-raised hover:bg-paper-hover text-ink text-sm font-semibold inline-flex items-center justify-center"
                  >
                    Học thử
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* User Order History */}
      {user && orders.length > 0 && (
        <div className="rounded-3xl bg-paper-card border border-hairline p-6 shadow-paper space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-extrabold text-ink">
              Lịch sử đơn hàng của bạn
            </h3>
            {loadingOrders && <span className="text-xs text-ink-muted">Đang cập nhật...</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-hairline text-xs text-ink-muted">
                  <th className="py-2.5 pr-4">Mã đơn</th>
                  <th className="py-2.5 pr-4">Gói học</th>
                  <th className="py-2.5 pr-4">Số tiền</th>
                  <th className="py-2.5 pr-4">Trạng thái</th>
                  <th className="py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-mono text-xs font-bold text-ink">
                      {o.order_code}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-ink">
                      {PACKAGE_LABELS[o.package_code]}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink tabular-nums">
                      {formatVnd(o.amount_vnd)}
                    </td>
                    <td className="py-3 pr-4">
                      {o.status === 'paid' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-semantic-correct-soft text-semantic-correct text-xs font-bold">
                          <CheckCircle2 size={13} /> Đã kích hoạt
                        </span>
                      )}
                      {o.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-semantic-flag-soft text-semantic-flag text-xs font-bold">
                          <Clock size={13} /> Chờ chuyển khoản / duyệt
                        </span>
                      )}
                      {o.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-semantic-wrong-soft text-semantic-wrong text-xs font-bold">
                          <XCircle size={13} /> Đã hủy
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {o.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutOrder(o);
                            setPayosInfo(null);
                          }}
                          className="text-xs font-bold text-accent hover:underline"
                        >
                          Xem lại mã QR
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Checkout Modal via Portal (Always Centered) */}
      {checkoutOrder &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-ink/50 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-paper-card border border-hairline shadow-float p-6 space-y-5 animate-enter">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-accent">THANH TOÁN CHUYỂN KHOẢN VIETQR</span>
                  <h3 className="font-display text-xl font-extrabold text-ink mt-0.5">
                    {PACKAGE_LABELS[checkoutOrder.package_code]}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutOrder(null)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-muted hover:bg-paper-raised"
                  aria-label="Đóng"
                >
                  <X size={18} />
                </button>
              </div>

              {/* PayOS Auto Checkout Option if Configured */}
              {payosInfo?.configured && payosInfo.checkoutUrl && (
                <div className="p-4 rounded-2xl bg-semantic-correct-soft border border-semantic-correct/25 space-y-2.5">
                  <div className="text-xs font-bold text-semantic-correct">
                    Thanh toán tự động 24/7 qua cổng PayOS (Mở gói ngay sau 5 giây)
                  </div>
                  <a
                    href={payosInfo.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full h-11 rounded-xl bg-semantic-correct text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95"
                  >
                    <span>Mở cổng thanh toán PayOS</span>
                    <ExternalLink size={15} />
                  </a>
                </div>
              )}

              {/* VietQR Code Box */}
              <div className="rounded-2xl bg-paper-raised border border-hairline p-4 flex flex-col items-center text-center space-y-3">
                <div className="bg-white p-2.5 rounded-2xl shadow-paper">
                  <img
                    src={buildVietQrUrl(
                      paymentSettings,
                      checkoutOrder.amount_vnd,
                      checkoutOrder.order_code
                    )}
                    alt={`VietQR ${checkoutOrder.order_code}`}
                    className="w-56 h-auto object-contain rounded-xl"
                  />
                </div>
                <p className="text-xs text-ink-secondary">
                  Mở ứng dụng Ngân hàng bất kỳ và quét mã QR trên — số tiền và nội dung chuyển khoản
                  đã được điền sẵn tự động.
                </p>
              </div>

              {/* Manual Transfer Details with Copy Buttons */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-paper-raised">
                  <span className="text-xs text-ink-muted">Ngân hàng</span>
                  <span className="font-bold text-ink">{paymentSettings.bank_code}</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-paper-raised">
                  <span className="text-xs text-ink-muted">Chủ tài khoản</span>
                  <span className="font-bold text-ink text-right">{paymentSettings.account_name}</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-paper-raised">
                  <span className="text-xs text-ink-muted">Số tài khoản</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-ink">
                      {paymentSettings.account_number}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('số tài khoản', paymentSettings.account_number)}
                      className="p-1.5 rounded-lg hover:bg-paper-hover text-accent"
                    >
                      {copiedField === 'số tài khoản' ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-paper-raised">
                  <span className="text-xs text-ink-muted">Số tiền</span>
                  <span className="font-mono font-extrabold text-pop">
                    {formatVnd(checkoutOrder.amount_vnd)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-accent-soft border border-accent/25">
                  <span className="text-xs font-semibold text-accent">Nội dung CK bắt buộc</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-accent">
                      {checkoutOrder.order_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('nội dung chuyển khoản', checkoutOrder.order_code)}
                      className="p-1.5 rounded-lg bg-paper-card text-accent hover:opacity-80"
                    >
                      {copiedField === 'nội dung chuyển khoản' ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="text-xs text-ink-secondary leading-relaxed bg-paper-raised/70 p-3.5 rounded-2xl">
                {paymentSettings.support_note}
                {paymentSettings.zalo_contact && (
                  <div className="mt-1 font-semibold text-ink">
                    Cần hỗ trợ nhanh qua Zalo:{' '}
                    <span className="font-mono text-accent">{paymentSettings.zalo_contact}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    await onRefreshEntitlements();
                    await loadOrders();
                    setCheckoutOrder(null);
                    onNotify(
                      `Đã ghi nhận đơn ${checkoutOrder.order_code}. Gói sẽ tự mở ngay khi xác nhận chuyển khoản!`
                    );
                  }}
                  className="flex-1 h-11 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold"
                >
                  Tôi đã chuyển khoản xong
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutOrder(null)}
                  className="h-11 px-4 rounded-2xl bg-paper-raised text-ink-secondary text-sm font-semibold hover:bg-paper-hover"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
