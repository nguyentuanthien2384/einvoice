'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, formatDate, formatMoney } from '@/lib/api';
import { lineAmounts } from '@common/utils/invoice-amount';
import { DisputeStatus, Invoice, InvoiceList, InvoiceStatus, Product, ToastMessage } from '@/lib/types';

interface InvoicesTabProps {
  products: Product[];
  onUnauthorized: () => void;
  onSummaryChanged: () => void;
  onToast: (text: string, type: ToastMessage['type']) => void;
}

interface DraftLineItem {
  key: number;
  productId: string;
  quantity: number;
}

export function InvoicesTab({ products, onUnauthorized, onSummaryChanged, onToast }: InvoicesTabProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState<'' | InvoiceStatus>('');
  const [filterSearch, setFilterSearch] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const latestLoad = useRef(0);

  // Create invoice form
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientTaxCode, setClientTaxCode] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([{ key: 1, productId: '', quantity: 1 }]);

  // Modals
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editDueDate, setEditDueDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [resolvingInvoice, setResolvingInvoice] = useState<Invoice | null>(null);
  const [resolveStatus, setResolveStatus] = useState<Exclude<DisputeStatus, 'open'>>('resolved');
  const [resolveNote, setResolveNote] = useState('');

  useEffect(() => {
    if (products.length > 0) {
      setLineItems((prev) =>
        prev.map((item) => (item.productId ? item : { ...item, productId: String(products[0].id) })),
      );
    }
  }, [products]);

  const previewTotal = useMemo(() => {
    return (
      lineItems.reduce((sum, item) => {
        const product = products.find((p) => String(p.id) === item.productId);
        if (!product || item.quantity <= 0) {
          return sum;
        }
        return sum + lineAmounts(product.price, item.quantity, product.vatRate).totalCents;
      }, 0) / 100
    );
  }, [lineItems, products]);

  const loadInvoices = useCallback(
    async (targetPage: number) => {
      const request = ++latestLoad.current;
      const params = new URLSearchParams({ page: String(targetPage), limit: '10' });
      if (filterStatus) {
        params.set('status', filterStatus);
      }
      if (filterSearch.trim()) {
        params.set('search', filterSearch.trim());
      }
      try {
        const res = await apiFetch<InvoiceList>(`/invoice?${params.toString()}`, undefined, onUnauthorized);
        if (request !== latestLoad.current) return;
        setInvoices(res.data.items || []);
        setPage(res.data.page || 1);
        setTotal(res.data.total || 0);
        setTotalPages(Math.max(1, res.data.totalPages || 1));
      } catch (err) {
        onToast(`Lỗi tải hóa đơn: ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
    },
    [filterSearch, filterStatus, onToast, onUnauthorized],
  );

  useEffect(() => {
    void loadInvoices(1);
  }, [loadInvoices]);

  function addLineItem() {
    const defaultProductId = products[0] ? String(products[0].id) : '';
    setLineItems((prev) => [...prev, { key: Date.now(), productId: defaultProductId, quantity: 1 }]);
  }

  function removeLineItem(key: number) {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== key) : prev));
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    const items = lineItems
      .filter((item) => item.productId && item.quantity > 0)
      .map((item) => ({ productId: item.productId, quantity: Number(item.quantity) }));

    if (items.length === 0) {
      onToast('Vui lòng thêm ít nhất 1 sản phẩm', 'error');
      return;
    }

    try {
      await apiFetch<Invoice>(
        '/invoice',
        {
          method: 'POST',
          body: JSON.stringify({
            client: {
              name: clientName.trim(),
              email: clientEmail.trim(),
              address: clientAddress.trim(),
              taxCode: clientTaxCode.trim() || undefined,
            },
            items,
            dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
            notes: notes.trim() || undefined,
          }),
        },
        onUnauthorized,
      );
      onToast('Đã tạo hóa đơn nháp thành công', 'success');
      setClientName('');
      setClientEmail('');
      setClientAddress('');
      setClientTaxCode('');
      setDueDate('');
      setNotes('');
      setLineItems([{ key: Date.now(), productId: products[0] ? String(products[0].id) : '', quantity: 1 }]);
      onSummaryChanged();
      await loadInvoices(1);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  async function handleSendInvoice(id: string) {
    if (!window.confirm('Phát hành PDF kèm QR, tạo link Stripe và gửi email cho khách hàng?')) {
      return;
    }
    setSendingId(id);
    try {
      await apiFetch<string>(`/invoice/${id}/send`, { method: 'POST', body: JSON.stringify({}) }, onUnauthorized);
      onToast('Đã phát hành & gửi hóa đơn thành công', 'success');
      onSummaryChanged();
      await loadInvoices(page);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSendingId(null);
    }
  }

  async function handleCancelInvoice(id: string) {
    if (!window.confirm('Xác nhận hủy hóa đơn này?')) {
      return;
    }
    try {
      await apiFetch<Invoice>(`/invoice/${id}/cancel`, { method: 'POST', body: JSON.stringify({}) }, onUnauthorized);
      onToast('Đã hủy hóa đơn', 'success');
      onSummaryChanged();
      await loadInvoices(page);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  async function handleDeleteInvoice(id: string) {
    if (!window.confirm('Xác nhận xóa hóa đơn nháp này?')) {
      return;
    }
    try {
      await apiFetch<string>(`/invoice/${id}`, { method: 'DELETE' }, onUnauthorized);
      onToast('Đã xóa hóa đơn nháp', 'success');
      onSummaryChanged();
      await loadInvoices(invoices.length === 1 ? Math.max(1, page - 1) : page);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingInvoice) {
      return;
    }
    try {
      await apiFetch<Invoice>(
        `/invoice/${editingInvoice.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            notes: editNotes.trim(),
            dueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
          }),
        },
        onUnauthorized,
      );
      setEditingInvoice(null);
      onToast('Đã cập nhật hóa đơn nháp', 'success');
      await loadInvoices(page);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  async function handleResolveDispute(e: FormEvent) {
    e.preventDefault();
    if (!resolvingInvoice) {
      return;
    }
    try {
      await apiFetch<Invoice>(
        `/invoice/${resolvingInvoice.id}/dispute/resolve`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: resolveStatus,
            resolutionNote: resolveNote.trim() || undefined,
          }),
        },
        onUnauthorized,
      );
      setResolvingInvoice(null);
      onToast('Đã cập nhật trạng thái xử lý sai sót', 'success');
      onSummaryChanged();
      await loadInvoices(page);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Lập hóa đơn mới</h2>
          <span className="muted">Giá &amp; VAT chính thức do server tự đối chiếu từ Product Service</span>
        </div>
        <form onSubmit={handleCreateInvoice}>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="inv-client-name">
                Tên khách hàng
              </label>
              <input
                id="inv-client-name"
                className="input"
                type="text"
                required
                placeholder="Công ty TNHH ABC"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inv-client-email">
                Email khách hàng
              </label>
              <input
                id="inv-client-email"
                className="input"
                type="email"
                required
                placeholder="client@example.com"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inv-client-address">
                Địa chỉ
              </label>
              <input
                id="inv-client-address"
                className="input"
                type="text"
                required
                placeholder="123 Nguyễn Huệ, Q1"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inv-client-tax">
                Mã số thuế (tùy chọn)
              </label>
              <input
                id="inv-client-tax"
                className="input"
                type="text"
                placeholder="0312345678"
                value={clientTaxCode}
                onChange={(e) => setClientTaxCode(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inv-due-date">
                Hạn thanh toán (tùy chọn)
              </label>
              <input
                id="inv-due-date"
                className="input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inv-notes">
                Ghi chú (tùy chọn)
              </label>
              <input
                id="inv-notes"
                className="input"
                type="text"
                placeholder="Thanh toán trong 7 ngày"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <div className="inline-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <label className="form-label" style={{ margin: 0 }}>
                Hàng hóa / dịch vụ
              </label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addLineItem}>
                + Thêm dòng
              </button>
            </div>
            {lineItems.map((item) => (
              <div key={item.key} className="item-builder-row">
                <select
                  className="select"
                  required
                  value={item.productId}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((row) => (row.key === item.key ? { ...row, productId: e.target.value } : row)),
                    )
                  }
                >
                  {products.length === 0 ? (
                    <option value="">-- Chưa có sản phẩm --</option>
                  ) : (
                    products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({formatMoney(p.price)}, VAT {p.vatRate}%)
                      </option>
                    ))
                  )}
                </select>
                <input
                  className="input"
                  type="number"
                  min={1}
                  required
                  value={item.quantity}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((row) => (row.key === item.key ? { ...row, quantity: Number(e.target.value) } : row)),
                    )
                  }
                />
                <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLineItem(item.key)}>
                  Xóa
                </button>
              </div>
            ))}
            <div className="muted" style={{ marginTop: 6 }}>
              Tạm tính dự kiến (bao gồm VAT): <strong>{formatMoney(previewTotal)}</strong>
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            Tạo hóa đơn nháp
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Danh sách hóa đơn</h2>
          <div className="inline-row">
            <select
              className="select"
              style={{ width: 170 }}
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as '' | InvoiceStatus)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="created">Nháp (created)</option>
              <option value="sent">Đã gửi (sent)</option>
              <option value="paid">Đã thanh toán (paid)</option>
              <option value="overdue">Quá hạn (overdue)</option>
              <option value="cancelled">Đã hủy (cancelled)</option>
            </select>
            <input
              className="input"
              type="text"
              placeholder="Tìm mã, tên, email, MST..."
              style={{ width: 220 }}
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadInvoices(1)}>
              Lọc
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã hóa đơn</th>
                <th>Khách hàng</th>
                <th className="right">Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Sai sót</th>
                <th>Hạn TT</th>
                <th className="right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    Không tìm thấy hóa đơn phù hợp.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoiceNumber || inv.id}</strong>
                    </td>
                    <td>
                      <div>{inv.client?.name}</div>
                      <div className="muted">{inv.client?.email}</div>
                    </td>
                    <td className="right">
                      <strong>{formatMoney(inv.totalAmount)}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${inv.status}`}>{inv.status}</span>
                    </td>
                    <td>
                      {inv.dispute ? (
                        <>
                          <span className={`badge badge-${inv.dispute.status}`}>{inv.dispute.status}</span>
                          <div className="muted">{inv.dispute.reason}</div>
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>{formatDate(inv.dueDate)}</td>
                    <td className="right">
                      <div className="inline-row" style={{ justifyContent: 'flex-end' }}>
                        {inv.status === 'created' ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingInvoice(inv);
                                setEditNotes(inv.notes || '');
                                setEditDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().slice(0, 10) : '');
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={sendingId === inv.id}
                              onClick={() => handleSendInvoice(inv.id)}
                            >
                              {sendingId === inv.id ? 'Đang gửi...' : 'Phát hành'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => handleCancelInvoice(inv.id)}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteInvoice(inv.id)}
                            >
                              Xóa
                            </button>
                          </>
                        ) : (
                          <>
                            {inv.lookupToken && (
                              <Link
                                href={`/lookup/${encodeURIComponent(inv.lookupToken)}`}
                                target="_blank"
                                className="btn btn-secondary btn-sm"
                              >
                                Tra cứu
                              </Link>
                            )}
                            {inv.fileUrl && (
                              <a
                                href={inv.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-secondary btn-sm"
                              >
                                PDF
                              </a>
                            )}
                            {inv.receiptUrl && (
                              <a
                                href={inv.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-primary btn-sm"
                              >
                                Biên lai
                              </a>
                            )}
                            {(inv.status === 'sent' || inv.status === 'overdue') && (
                              <button
                                type="button"
                                className="btn btn-warning btn-sm"
                                onClick={() => handleCancelInvoice(inv.id)}
                              >
                                Hủy
                              </button>
                            )}
                          </>
                        )}
                        {inv.dispute?.status === 'open' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setResolvingInvoice(inv);
                              setResolveStatus('resolved');
                              setResolveNote('');
                            }}
                          >
                            Xử lý sai sót
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page <= 1}
            onClick={() => loadInvoices(page - 1)}
          >
            ← Trước
          </button>
          <span className="muted">
            Trang {page} / {totalPages} ({total} hóa đơn)
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page >= totalPages}
            onClick={() => loadInvoices(page + 1)}
          >
            Sau →
          </button>
        </div>
      </div>

      {editingInvoice && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Sửa hóa đơn nháp
            </h3>
            <form onSubmit={handleSaveEdit}>
              <div className="form-group">
                <label className="form-label" htmlFor="edit-inv-due-date">
                  Hạn thanh toán
                </label>
                <input
                  id="edit-inv-due-date"
                  className="input"
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="edit-inv-notes">
                  Ghi chú
                </label>
                <textarea
                  id="edit-inv-notes"
                  className="textarea"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>
              <div className="inline-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingInvoice(null)}>
                  Đóng
                </button>
                <button type="submit" className="btn btn-primary">
                  Cập nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resolvingInvoice && resolvingInvoice.dispute && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="card-title" style={{ marginBottom: 8 }}>
              Xử lý báo sai sót hóa đơn
            </h3>
            <p className="muted" style={{ marginTop: 0 }}>
              Lý do khách báo: {resolvingInvoice.dispute.reason}
              {resolvingInvoice.dispute.description ? ` — ${resolvingInvoice.dispute.description}` : ''}
            </p>
            <form onSubmit={handleResolveDispute}>
              <div className="form-group">
                <label className="form-label" htmlFor="resolve-status">
                  Kết quả xử lý
                </label>
                <select
                  id="resolve-status"
                  className="select"
                  value={resolveStatus}
                  onChange={(e) => setResolveStatus(e.target.value as Exclude<DisputeStatus, 'open'>)}
                >
                  <option value="resolved">Đã xử lý (resolved)</option>
                  <option value="rejected">Từ chối (rejected)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="resolve-note">
                  Ghi chú phản hồi
                </label>
                <textarea
                  id="resolve-note"
                  className="textarea"
                  placeholder="Mô tả hướng xử lý cho khách hàng"
                  value={resolveNote}
                  onChange={(e) => setResolveNote(e.target.value)}
                />
              </div>
              <div className="inline-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setResolvingInvoice(null)}>
                  Đóng
                </button>
                <button type="submit" className="btn btn-primary">
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
