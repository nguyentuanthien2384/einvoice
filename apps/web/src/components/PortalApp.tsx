'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, clearTokens, getTokens } from '@/lib/api';
import { Product, ToastMessage, UserProfile } from '@/lib/types';
import { AuthView } from './AuthView';
import { DashboardTab } from './DashboardTab';
import { FeedbacksTab } from './FeedbacksTab';
import { InvoicesTab } from './InvoicesTab';
import { ProductsTab } from './ProductsTab';
import { Topbar } from './Topbar';

type AppTab = 'dashboard' | 'products' | 'invoices' | 'feedbacks';

export function PortalApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [products, setProducts] = useState<Product[]>([]);
  const [summarySignal, setSummarySignal] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    setToast({ text, type });
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const handleLogout = useCallback(() => {
    clearTokens();
    setUser(null);
    setProducts([]);
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const res = await apiFetch<Product[]>('/product', undefined, handleLogout);
      setProducts(res.data || []);
    } catch (err) {
      showToast(`Lỗi tải sản phẩm: ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  }, [handleLogout, showToast]);

  const enterApp = useCallback(async () => {
    try {
      const meRes = await apiFetch<UserProfile>('/user/me', undefined, handleLogout);
      setUser(meRes.data);
      setSummarySignal((prev) => prev + 1);
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
      handleLogout();
    }
  }, [handleLogout, loadProducts, showToast]);

  useEffect(() => {
    if (getTokens().accessToken) {
      void enterApp();
    }
  }, [enterApp]);

  return (
    <>
      <Topbar userEmail={user?.email} onLogout={user ? handleLogout : undefined} />

      <main className="container">
        {!user ? (
          <AuthView onLoginSuccess={enterApp} onToast={showToast} />
        ) : (
          <section>
            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                Tổng quan
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'products' ? 'active' : ''}`}
                onClick={() => setActiveTab('products')}
              >
                Sản phẩm
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'invoices' ? 'active' : ''}`}
                onClick={() => setActiveTab('invoices')}
              >
                Hóa đơn &amp; Sai sót
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'feedbacks' ? 'active' : ''}`}
                onClick={() => setActiveTab('feedbacks')}
              >
                Đánh giá khách hàng
              </button>
            </div>

            {activeTab === 'dashboard' && (
              <DashboardTab onUnauthorized={handleLogout} onToast={showToast} refreshSignal={summarySignal} />
            )}
            {activeTab === 'products' && (
              <ProductsTab
                products={products}
                onReloadProducts={loadProducts}
                onUnauthorized={handleLogout}
                onToast={showToast}
              />
            )}
            {activeTab === 'invoices' && (
              <InvoicesTab
                products={products}
                onUnauthorized={handleLogout}
                onSummaryChanged={() => setSummarySignal((prev) => prev + 1)}
                onToast={showToast}
              />
            )}
            {activeTab === 'feedbacks' && <FeedbacksTab onUnauthorized={handleLogout} onToast={showToast} />}
          </section>
        )}
      </main>

      {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}
    </>
  );
}
