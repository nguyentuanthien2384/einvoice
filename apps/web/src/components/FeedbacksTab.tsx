'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatDate } from '@/lib/api';
import { InvoiceFeedbackList, ToastMessage } from '@/lib/types';

interface FeedbacksTabProps {
  onUnauthorized: () => void;
  onToast: (text: string, type: ToastMessage['type']) => void;
}

export function FeedbacksTab({ onUnauthorized, onToast }: FeedbacksTabProps) {
  const [data, setData] = useState<InvoiceFeedbackList | null>(null);
  const [page, setPage] = useState(1);

  const loadFeedbacks = useCallback(
    async (targetPage: number) => {
      try {
        const res = await apiFetch<InvoiceFeedbackList>(
          `/invoice/feedbacks?page=${targetPage}&limit=10`,
          undefined,
          onUnauthorized,
        );
        setData(res.data);
        setPage(res.data.page || 1);
      } catch (err) {
        onToast(`Lỗi tải đánh giá: ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
    },
    [onToast, onUnauthorized],
  );

  useEffect(() => {
    void loadFeedbacks(1);
  }, [loadFeedbacks]);

  const totalPages = Math.max(1, data?.totalPages || 1);

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Đánh giá trải nghiệm từ khách hàng</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadFeedbacks(page)}>
          Tải lại
        </button>
      </div>

      <div className="notice notice-success">
        Điểm đánh giá trung bình: <strong>{data?.averageRating || 0} / 5</strong> (tổng cộng{' '}
        <strong>{data?.total || 0}</strong> đánh giá).
      </div>

      {!data?.items || data.items.length === 0 ? (
        <p className="muted">Chưa có đánh giá nào từ khách hàng.</p>
      ) : (
        data.items.map((item) => (
          <div key={item.invoiceId} className="review-card">
            <div className="inline-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <div>
                <span className="stars-display">
                  {'★'.repeat(item.rating)}
                  {'☆'.repeat(Math.max(0, 5 - item.rating))}
                </span>
                <strong style={{ marginLeft: 8 }}>{item.reviewerName || item.clientName}</strong>{' '}
                <span className="muted">({item.invoiceNumber || item.invoiceId})</span>
              </div>
              <span className="muted">{formatDate(item.createdAt)}</span>
            </div>
            <div>{item.comment || 'Không có nhận xét chi tiết.'}</div>
          </div>
        ))
      )}

      <div className="pagination">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page <= 1}
          onClick={() => loadFeedbacks(page - 1)}
        >
          ← Trước
        </button>
        <span className="muted">
          Trang {page} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page >= totalPages}
          onClick={() => loadFeedbacks(page + 1)}
        >
          Sau →
        </button>
      </div>
    </div>
  );
}
