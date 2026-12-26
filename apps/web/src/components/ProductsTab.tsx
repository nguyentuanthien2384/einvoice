'use client';

import { FormEvent, useState } from 'react';
import { apiFetch, formatMoney } from '@/lib/api';
import { Product, ToastMessage } from '@/lib/types';

interface ProductsTabProps {
  products: Product[];
  onReloadProducts: () => Promise<void>;
  onUnauthorized: () => void;
  onToast: (text: string, type: ToastMessage['type']) => void;
}

export function ProductsTab({ products, onReloadProducts, onUnauthorized, onToast }: ProductsTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [price, setPrice] = useState('');
  const [vatRate, setVatRate] = useState('10');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function resetForm() {
    setEditingId(null);
    setSku('');
    setName('');
    setUnit('');
    setPrice('');
    setVatRate('10');
    setDescription('');
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    setSku(product.sku || '');
    setName(product.name || '');
    setUnit(product.unit || '');
    setPrice(String(product.price));
    setVatRate(String(product.vatRate));
    setDescription(product.description || '');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      sku: sku.trim(),
      name: name.trim(),
      unit: unit.trim(),
      price: Number(price),
      vatRate: Number(vatRate),
      description: description.trim() || undefined,
    };

    try {
      if (editingId !== null) {
        await apiFetch<Product>(
          `/product/${editingId}`,
          { method: 'PATCH', body: JSON.stringify(payload) },
          onUnauthorized,
        );
        onToast('Đã cập nhật sản phẩm', 'success');
      } else {
        await apiFetch<Product>('/product', { method: 'POST', body: JSON.stringify(payload) }, onUnauthorized);
        onToast('Đã tạo sản phẩm mới', 'success');
      }
      resetForm();
      await onReloadProducts();
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm('Xác nhận xóa sản phẩm này?')) {
      return;
    }
    try {
      await apiFetch<string>(`/product/${id}`, { method: 'DELETE' }, onUnauthorized);
      onToast('Đã xóa sản phẩm', 'success');
      await onReloadProducts();
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'error');
    }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">{editingId !== null ? `Cập nhật sản phẩm #${editingId}` : 'Thêm sản phẩm mới'}</h2>
          {editingId !== null && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>
              Hủy sửa
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit}>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label" htmlFor="product-sku">
                Mã SKU
              </label>
              <input
                id="product-sku"
                className="input"
                type="text"
                required
                placeholder="SP-001"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="product-name">
                Tên sản phẩm
              </label>
              <input
                id="product-name"
                className="input"
                type="text"
                required
                placeholder="Gói dịch vụ A"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="product-unit">
                Đơn vị tính
              </label>
              <input
                id="product-unit"
                className="input"
                type="text"
                required
                placeholder="gói"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="product-price">
                Đơn giá (USD)
              </label>
              <input
                id="product-price"
                className="input"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="100"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="product-vat">
                Thuế VAT (%)
              </label>
              <input
                id="product-vat"
                className="input"
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="product-desc">
                Mô tả
              </label>
              <input
                id="product-desc"
                className="input"
                type="text"
                placeholder="Tùy chọn"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {editingId !== null ? 'Cập nhật' : 'Lưu sản phẩm'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Danh sách sản phẩm</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onReloadProducts}>
            Tải lại
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>SKU</th>
                <th>Tên</th>
                <th>Đơn vị</th>
                <th className="right">Đơn giá</th>
                <th className="right">VAT</th>
                <th className="right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    Chưa có sản phẩm nào.
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id}>
                    <td>{product.id}</td>
                    <td>
                      <code>{product.sku}</code>
                    </td>
                    <td>
                      <strong>{product.name}</strong>
                      {product.description && <div className="muted">{product.description}</div>}
                    </td>
                    <td>{product.unit}</td>
                    <td className="right">{formatMoney(product.price)}</td>
                    <td className="right">{product.vatRate}%</td>
                    <td className="right">
                      <div className="inline-row" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(product)}>
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(product.id)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
