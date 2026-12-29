import crypto from 'node:crypto';

/**
 * Vercel Serverless Function: POST /api/payment/create-payos
 * Tự động tạo link thanh toán & mã QR PayOS nếu đã cấu hình đủ biến môi trường trên Vercel:
 *   - PAYOS_CLIENT_ID
 *   - PAYOS_API_KEY
 *   - PAYOS_CHECKSUM_KEY
 * Nếu chưa cấu hình (chạy chế độ VietQR thủ công + duyệt 1 chạm), hàm trả về { configured: false }
 * để giao diện tự chuyển sang VietQR thủ công một cách mượt mà.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const clientId = process.env.PAYOS_CLIENT_ID;
  const apiKey = process.env.PAYOS_API_KEY;
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY;

  if (!clientId || !apiKey || !checksumKey) {
    return res.status(200).json({
      configured: false,
      provider: 'vietqr_manual',
      message: 'PayOS chưa được cấu hình — sử dụng VietQR thủ công + Admin duyệt 1 chạm.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const amount = Math.max(2000, Math.round(Number(body.amount_vnd) || 0));
    const orderCodeRaw = String(body.order_code || '');
    const numericCode = Number(
      String(body.numeric_order_code || Date.now()).replace(/\D/g, '').slice(-10)
    );
    const description = String(body.description || orderCodeRaw || 'IEC GOI HOC').slice(0, 25);
    const origin =
      req.headers.origin ||
      (req.headers.host ? `https://${req.headers.host}` : 'https://thpt-iec.vercel.app');
    const returnUrl = `${origin}/goi-hoc?paid=${encodeURIComponent(orderCodeRaw)}`;
    const cancelUrl = `${origin}/goi-hoc?cancelled=${encodeURIComponent(orderCodeRaw)}`;

    const signaturePayload =
      `amount=${amount}&cancelUrl=${cancelUrl}&description=${description}&orderCode=${numericCode}&returnUrl=${returnUrl}`;
    const signature = crypto
      .createHmac('sha256', checksumKey)
      .update(signaturePayload)
      .digest('hex');

    const payosRes = await fetch('https://api-merchant.payos.vn/v2/payment-requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': clientId,
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        orderCode: numericCode,
        amount,
        description,
        returnUrl,
        cancelUrl,
        signature,
      }),
    });

    const json = await payosRes.json();
    if (!payosRes.ok || json.code !== '00' || !json.data) {
      return res.status(200).json({
        configured: false,
        provider: 'vietqr_manual',
        error: json.desc || 'Không tạo được phiên PayOS, chuyển sang VietQR thủ công.',
      });
    }

    return res.status(200).json({
      configured: true,
      provider: 'payos',
      checkoutUrl: json.data.checkoutUrl,
      qrCode: json.data.qrCode,
      accountNumber: json.data.accountNumber,
      accountName: json.data.accountName,
      bin: json.data.bin,
      numericOrderCode: numericCode,
    });
  } catch (err: any) {
    return res.status(200).json({
      configured: false,
      provider: 'vietqr_manual',
      error: err?.message || 'Lỗi kết nối PayOS',
    });
  }
}
