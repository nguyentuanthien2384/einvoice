'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatDate, formatDateTime, formatMoney, publicFetch } from '@/lib/api';
import { PublicInvoice, ToastMessage } from '@/lib/types';
import { Topbar } from './Topbar';

interface PublicInvoiceLookupProps {
  initialToken?: string;
}

export function PublicInvoiceLookup({ initialToken = '' }: PublicInvoiceLookupProps) {
  const router = useRouter();
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshingPay, setRefreshingPay] = useState(false);

  // Dispute form
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeEmail, setDisputeEmail] = useState('');

  // Feedback form
  const [rating, setRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [comment, setComment] = useState('');

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    setToast({ text, type });
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const loadInvoice = useCallback(async (token: string) => {
    if (!token) {
      setInvoice(null);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await publicFetch<PublicInvoice>(`/public/invoice/${encodeURIComponent(token)}`);
      setInvoice(res.data);
    } catch (err) {
      setInvoice(null);
      setError(`Không thể tải hóa đơn: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setTokenInput(initialToken);
    if (initialToken) {
      void loadInvoice(initialToken);
    }
  }, [initialToken, loadInvoice]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (trimmed) {
      router.push(`/lookup/${encodeURIComponent(trimmed)}`);
    }
  }

  async function handleRefreshPaymentLink() {
    if (!initialToken) {
      return;
    }
    setRefreshingPay(true);
    try {
      await publicFetch<{ paymentLink: string }>(`/public/invoice/${encodeURIComponent(initialToken)}/pay`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      showToast('Đã tạo liên kết thanh toán Stripe mới!', 'success');
      await loadInvoice(initialToken);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setRefreshingPay(false);
    }
  }

  async function handleSubmitDispute(e: FormEvent) {
    e.preventDefault();
    if (!initialToken) {
      return;
    }
    try {
      const res = await publicFetch<PublicInvoice>(`/public/invoice/${encodeURIComponent(initialToken)}/dispute`, {
        method: 'POST',
        body: JSON.stringify({
          reason: disputeReason.trim(),
          description: disputeDesc.trim() || undefined,
          reporterEmail: disputeEmail.trim() || undefined,
        }),
      });
      setInvoice(res.data);
      setDisputeReason('');
      setDisputeDesc('');
      setDisputeEmail('');
      showToast('Đã gửi báo sai sót thành công!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  async function handleSubmitFeedback(e: FormEvent) {
    e.preventDefault();
    if (!initialToken) {
      return;
    }
    try {
      const res = await publicFetch<PublicInvoice>(`/public/invoice/${encodeURIComponent(initialToken)}/feedback`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          reviewerName: reviewerName.trim() || undefined,
          comment: comment.trim() || undefined,
        }),
      });
      setInvoice(res.data);
      setReviewerName('');
      setComment('');
      showToast('Cảm ơn bạn đã gửi đánh giá!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  const subtotal = invoice ? invoice.totalAmount - invoice.vatAmount : 0;

  return (
    <>
      <Topbar showBackHome showLookupLink={false} showSwaggerLink={false} />

      <main className="narrow-container">
        <section className="card">
          <h1 className="card-title" style={{ marginBottom: 10 }}>
            Tra cứu hóa đơn công khai
          </h1>
          <form onSubmit={handleSearch} className="inline-row">
            <input
              className="input"
              type="text"
              required
              placeholder="Nhập mã lookupToken trên email hoặc QR code"
              style={{ flex: 1, minWidth: 220 }}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Đang tải...' : 'Tra cứu'}
            </button>
          </form>
        </section>

        {error && <div className="notice notice-danger">{error}</div>}

        {invoice && (
          <>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title" style={{ fontSize: 21 }}>
                    Hóa đơn {invoice.invoiceNumber || invoice.id}
                  </h2>
                  <div className="muted">Hạn thanh toán: {formatDate(invoice.dueDate)}</div>
                </div>
                <span className={`badge badge-${invoice.status}`}>{invoice.status}</span>
              </div>

              <div className="grid-2" style={{ marginBottom: 16 }}>
                <div>
                  <div>
                    <strong>Khách hàng:</strong> {invoice.client?.name}
                  </div>
                  <div>
                    <strong>Email:</strong> {invoice.client?.email}
                  </div>
                  <div>
                    <strong>Địa chỉ:</strong> {invoice.client?.address}
                  </div>
                  {invoice.client?.taxCode && (
                    <div>
                      <strong>Mã số thuế:</strong> {invoice.client.taxCode}
                    </div>
                  )}
                </div>
                <div>
                  {invoice.paidAt && (
                    <div>
                      <strong>Đã thanh toán lúc:</strong> {formatDateTime(invoice.paidAt)}
                    </div>
                  )}
                  {invoice.notes && (
                    <div>
                      <strong>Ghi chú:</strong> {invoice.notes}
                    </div>
                  )}
                </div>
              </div>

              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Sản phẩm / Dịch vụ</th>
                      <th className="right">SL</th>
                      <th className="right">Đơn giá</th>
                      <th className="right">VAT</th>
                      <th className="right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(invoice.items || []).map((item, idx) => (
                      <tr key={`${item.productId}-${idx}`}>
                        <td>{item.name}</td>
                        <td className="right">{item.quantity}</td>
                        <td className="right">{formatMoney(item.unitPrice)}</td>
                        <td className="right">{item.vatRate}%</td>
                        <td className="right">{formatMoney(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="right" style={{ marginBottom: 16 }}>
                <div>
                  Tạm tính: <strong>{formatMoney(subtotal)}</strong>
                </div>
                <div>
                  Thuế VAT: <strong>{formatMoney(invoice.vatAmount)}</strong>
                </div>
                <div style={{ fontSize: 18, color: 'var(--primary)', marginTop: 4 }}>
                  Tổng cộng: <strong>{formatMoney(invoice.totalAmount)}</strong>
                </div>
              </div>

              <div className="inline-row">
                {invoice.fileUrl && (
                  <a href={invoice.fileUrl} target="_blank" rel="noreferrer" className="btn btn-secondary">
                    Tải PDF hóa đơn
                  </a>
                )}
                {invoice.receiptUrl && (
                  <a href={invoice.receiptUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
                    Tải Biên lai PAID
                  </a>
                )}
                {(invoice.status === 'sent' || invoice.status === 'overdue') && invoice.paymentLink && (
                  <a href={invoice.paymentLink} target="_blank" rel="noreferrer" className="btn btn-primary">
                    Thanh toán Stripe
                  </a>
                )}
                {(invoice.status === 'sent' || invoice.status === 'overdue') && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={refreshingPay}
                    onClick={handleRefreshPaymentLink}
                  >
                    {refreshingPay ? 'Đang tạo...' : 'Tạo link thanh toán mới'}
                  </button>
                )}
              </div>
            </section>

            <section className="card">
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                Báo sai sót hóa đơn
              </h3>
              {invoice.dispute && (
                <div
                  className={`notice ${
                    invoice.dispute.status === 'resolved'
                      ? 'notice-success'
                      : invoice.dispute.status === 'rejected'
                      ? 'notice-danger'
                      : 'notice-warning'
                  }`}
                >
                  <div>
                    <strong>Trạng thái báo sai sót:</strong>{' '}
                    <span className={`badge badge-${invoice.dispute.status}`}>{invoice.dispute.status}</span>
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <strong>Lý do:</strong> {invoice.dispute.reason}
                  </div>
                  {invoice.dispute.description && (
                    <div>
                      <strong>Chi tiết:</strong> {invoice.dispute.description}
                    </div>
                  )}
                  {invoice.dispute.resolutionNote && (
                    <div style={{ marginTop: 6 }}>
                      <strong>Phản hồi xử lý:</strong> {invoice.dispute.resolutionNote}
                    </div>
                  )}
                </div>
              )}

              {invoice.status === 'cancelled' ? (
                <p className="muted">Hóa đơn đã hủy nên không thể gửi báo sai sót.</p>
              ) : invoice.dispute?.status !== 'open' ? (
                <form onSubmit={handleSubmitDispute}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="dispute-reason">
                      Lý do sai sót
                    </label>
                    <input
                      id="dispute-reason"
                      className="input"
                      type="text"
                      required
                      maxLength={200}
                      placeholder="Ví dụ: Sai mã số thuế / sai số lượng"
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="dispute-desc">
                      Mô tả chi tiết (tùy chọn)
                    </label>
                    <textarea
                      id="dispute-desc"
                      className="textarea"
                      maxLength={1000}
                      placeholder="Nhập thông tin cần điều chỉnh"
                      value={disputeDesc}
                      onChange={(e) => setDisputeDesc(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="dispute-email">
                      Email liên hệ (tùy chọn)
                    </label>
                    <input
                      id="dispute-email"
                      className="input"
                      type="email"
                      placeholder={invoice.client?.email || ''}
                      value={disputeEmail}
                      onChange={(e) => setDisputeEmail(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-warning">
                    Gửi yêu cầu kiểm tra sai sót
                  </button>
                </form>
              ) : null}
            </section>

            <section className="card">
              <h3 className="card-title" style={{ marginBottom: 12 }}>
                Đánh giá trải nghiệm (1–5 sao)
              </h3>
              {invoice.feedback ? (
                <div className="notice notice-success">
                  <div>
                    <span className="stars-display">
                      {'★'.repeat(invoice.feedback.rating)}
                      {'☆'.repeat(Math.max(0, 5 - invoice.feedback.rating))}
                    </span>{' '}
                    <strong>{invoice.feedback.rating}/5</strong>
                  </div>
                  <div style={{ marginTop: 4 }}>{invoice.feedback.comment || 'Cảm ơn bạn đã đánh giá!'}</div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    Người đánh giá: {invoice.feedback.reviewerName || invoice.client?.name} —{' '}
                    {formatDateTime(invoice.feedback.createdAt)}
                  </div>
                </div>
              ) : invoice.status === 'cancelled' ? (
                <p className="muted">Hóa đơn đã hủy nên không thể gửi đánh giá.</p>
              ) : (
                <form onSubmit={handleSubmitFeedback}>
                  <div className="form-group">
                    <label className="form-label">Chọn mức độ hài lòng</label>
                    <div className="star-picker">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`star-btn ${n <= rating ? 'active' : ''}`}
                          onClick={() => setRating(n)}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="fb-reviewer">
                      Tên người đánh giá (tùy chọn)
                    </label>
                    <input
                      id="fb-reviewer"
                      className="input"
                      type="text"
                      maxLength={100}
                      placeholder={invoice.client?.name || ''}
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="fb-comment">
                      Nhận xét (tùy chọn)
                    </label>
                    <textarea
                      id="fb-comment"
                      className="textarea"
                      maxLength={1000}
                      placeholder="Chia sẻ trải nghiệm thanh toán và hóa đơn của bạn"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Gửi đánh giá
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </main>

      {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}
    </>
  );
}
