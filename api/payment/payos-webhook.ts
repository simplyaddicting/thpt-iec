import crypto from 'node:crypto';

/**
 * Vercel Serverless Function: POST /api/payment/payos-webhook
 * Nhận webhook 24/7 từ PayOS, xác thực chữ ký HMAC-SHA256 và tự động mở gói học trên Supabase.
 * Cần các biến môi trường (Secret) trên Vercel:
 *   - PAYOS_CHECKSUM_KEY
 *   - VITE_SUPABASE_URL (hoặc SUPABASE_URL)
 *   - SUPABASE_SERVICE_ROLE_KEY
 */
function sortObjDataByKey(obj: Record<string, unknown>): string {
  return Object.keys(obj)
    .sort()
    .map((key) => {
      let val = obj[key];
      if (val === null || val === undefined || val === 'null' || val === 'undefined') {
        val = '';
      } else if (typeof val === 'object') {
        val = JSON.stringify(val);
      }
      return `${key}=${val}`;
    })
    .join('&');
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!checksumKey || !supabaseUrl || !serviceKey) {
    return res.status(501).json({
      error: 'Thiếu cấu hình PAYOS_CHECKSUM_KEY hoặc SUPABASE_SERVICE_ROLE_KEY trên Vercel',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const data = body.data;
    const signature = String(body.signature || '');

    if (!data || typeof data !== 'object') {
      return res.status(200).json({ ok: true, ignored: 'No data' });
    }

    const expectedSig = crypto
      .createHmac('sha256', checksumKey)
      .update(sortObjDataByKey(data))
      .digest('hex');

    if (expectedSig !== signature) {
      return res.status(401).json({ error: 'Chữ ký PayOS không hợp lệ' });
    }

    if (body.code !== '00' && data.code !== '00') {
      return res.status(200).json({ ok: true, ignored: 'Payment not completed' });
    }

    const description = String(data.description || '').toUpperCase();
    const matchCode = description.match(/IEC[A-Z0-9]{5,12}/);
    const orderCode = matchCode ? matchCode[0] : '';
    const amountPaid = Number(data.amount) || 0;

    if (!orderCode) {
      return res.status(200).json({ ok: true, ignored: 'Không tìm thấy mã đơn IEC trong nội dung' });
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    };

    const orderRes = await fetch(
      `${supabaseUrl}/rest/v1/orders?order_code=eq.${encodeURIComponent(orderCode)}&select=*`,
      { headers }
    );
    const orders = await orderRes.json();
    const order = Array.isArray(orders) ? orders[0] : null;

    if (!order) {
      return res.status(200).json({ ok: true, ignored: 'Không khớp đơn hàng nào' });
    }
    if (order.status === 'paid') {
      return res.status(200).json({ ok: true, alreadyPaid: true });
    }
    if (amountPaid < Number(order.amount_vnd)) {
      return res.status(200).json({ ok: true, ignored: 'Số tiền chuyển khoản chưa đủ' });
    }

    await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'paid',
        payment_method: 'payos',
        paid_at: new Date().toISOString(),
      }),
    });

    await fetch(`${supabaseUrl}/rest/v1/user_packages?on_conflict=user_id,package_code`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        user_id: order.user_id,
        package_code: order.package_code,
        source: `payos:${order.order_code}`,
      }),
    });

    return res.status(200).json({ ok: true, unlocked: order.package_code, order_code: orderCode });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Webhook processing error' });
  }
}
