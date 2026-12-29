/**
 * Vercel Serverless Function: POST /api/payment/sepay-webhook
 * Nhận biến động số dư tự động 24/7 từ SePay (MB/VCB/ACB/BIDV...) và mở gói học ngay trên Supabase.
 * Cần các biến môi trường (Secret) trên Vercel:
 *   - SEPAY_WEBHOOK_SECRET (đặt giống API Key trong cài đặt Webhook của SePay)
 *   - VITE_SUPABASE_URL (hoặc SUPABASE_URL)
 *   - SUPABASE_SERVICE_ROLE_KEY
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret || !supabaseUrl || !serviceKey) {
    return res.status(501).json({
      error: 'Thiếu cấu hình SEPAY_WEBHOOK_SECRET hoặc SUPABASE_SERVICE_ROLE_KEY trên Vercel',
    });
  }

  const authHeader = String(req.headers.authorization || req.headers.Authorization || '');
  const expected = `Apikey ${secret}`;
  if (authHeader !== expected && authHeader !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized SePay webhook' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (body.transferType && body.transferType !== 'in') {
      return res.status(200).json({ success: true, ignored: 'Outgoing transfer' });
    }

    const content = String(body.content || body.description || '').toUpperCase();
    const amountPaid = Number(body.transferAmount || body.amount || 0);
    const match = content.match(/IEC[A-Z0-9]{5,12}/);
    const orderCode = match ? match[0] : '';

    if (!orderCode) {
      return res.status(200).json({ success: true, ignored: 'No IEC order code found' });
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
      return res.status(200).json({ success: true, ignored: 'Order not found' });
    }
    if (order.status === 'paid') {
      return res.status(200).json({ success: true, alreadyPaid: true });
    }
    if (amountPaid < Number(order.amount_vnd)) {
      return res.status(200).json({ success: true, ignored: 'Underpaid amount' });
    }

    await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'paid',
        payment_method: 'sepay',
        paid_at: new Date().toISOString(),
      }),
    });

    await fetch(`${supabaseUrl}/rest/v1/user_packages?on_conflict=user_id,package_code`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        user_id: order.user_id,
        package_code: order.package_code,
        source: `sepay:${order.order_code}`,
      }),
    });

    return res.status(200).json({ success: true, unlocked: order.package_code, order_code: orderCode });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'SePay webhook error' });
  }
}
