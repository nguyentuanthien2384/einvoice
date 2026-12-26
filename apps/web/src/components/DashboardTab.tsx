'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatMoney } from '@/lib/api';
import { InvoiceSummary, ToastMessage } from '@/lib/types';

interface DashboardTabProps {
  onUnauthorized: () => void;
  onToast: (text: string, type: ToastMessage['type']) => void;
  refreshSignal: number;
}

const STATUS_LABELS: Array<{ key: keyof InvoiceSummary['statusCounts']; label: string }> = [
  { key: 'created', label: 'Nháp (created)' },
  { key: 'sent', label: 'Đã gửi (sent)' },
  { key: 'paid', label: 'Đã thanh toán (paid)' },
  { key: 'overdue', label: 'Quá hạn (overdue)' },
  { key: 'cancelled', label: 'Đã hủy (cancelled)' },
];

export function DashboardTab({ onUnauthorized, onToast, refreshSignal }: DashboardTabProps) {
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<InvoiceSummary>('/invoice/summary', undefined, onUnauthorized);
      setSummary(res.data);
    } catch (err) {
      onToast(`Lỗi tải tổng quan: ${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized, onToast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, refreshSignal]);

  return (
    <div>
      <div className="card-header">
        <h2 className="card-title">Tổng quan hóa đơn điện tử</h2>
        <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={loadSummary}>
          {loading ? 'Đang tải...' : 'Làm mới số liệu'}
        </button>
      </div>

      {summary ? (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Tổng số hóa đơn</div>
              <div className="kpi-value">{summary.totalInvoices}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Doanh thu đã thu (PAID)</div>
              <div className="kpi-value primary">{formatMoney(summary.totalRevenue)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Công nợ chờ thu</div>
              <div className="kpi-value warning">{formatMoney(summary.pendingAmount)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Hóa đơn quá hạn</div>
              <div className="kpi-value danger">{formatMoney(summary.overdueAmount)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Sai sót chờ xử lý</div>
              <div className={`kpi-value ${summary.openDisputes > 0 ? 'warning' : ''}`}>{summary.openDisputes}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Đánh giá trung bình</div>
              <div className="kpi-value primary">{summary.averageRating} / 5</div>
              <div className="muted">{summary.totalFeedbacks} lượt đánh giá</div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Phân bố theo trạng thái
            </h3>
            <div className="chip-row">
              {STATUS_LABELS.map(({ key, label }) => (
                <div key={key} className="chip">
                  <span className={`badge badge-${key}`}>{label}</span>
                  <strong>{summary.statusCounts?.[key] || 0}</strong>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="card muted">{loading ? 'Đang tải số liệu tổng quan...' : 'Chưa có dữ liệu.'}</div>
      )}
    </div>
  );
}
