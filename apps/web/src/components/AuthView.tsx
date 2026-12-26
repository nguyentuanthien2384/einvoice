'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, setTokens } from '@/lib/api';
import { LoginResponse, ToastMessage } from '@/lib/types';

interface AuthViewProps {
  onLoginSuccess: () => Promise<void>;
  onToast: (text: string, type: ToastMessage['type']) => void;
}

export function AuthView({ onLoginSuccess, onToast }: AuthViewProps) {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [quickToken, setQuickToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<LoginResponse>('/authorizer/login', {
        method: 'POST',
        body: JSON.stringify({
          username: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      setTokens(res.data.accessToken, res.data.refreshToken);
      onToast('Đăng nhập thành công', 'success');
      await onLoginSuccess();
    } catch (err) {
      onToast(`Đăng nhập thất bại: ${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const email = regEmail.trim();
      await apiFetch<string>('/authorizer/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName: regFirstName.trim(),
          lastName: regLastName.trim(),
          email,
          password: regPassword,
        }),
      });
      onToast('Đăng ký thành công! Vui lòng đăng nhập.', 'success');
      setLoginEmail(email);
      setRegFirstName('');
      setRegLastName('');
      setRegEmail('');
      setRegPassword('');
      setAuthTab('login');
    } catch (err) {
      onToast(`Đăng ký thất bại: ${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleQuickLookup(e: FormEvent) {
    e.preventDefault();
    const token = quickToken.trim();
    if (token) {
      router.push(`/lookup/${encodeURIComponent(token)}`);
    }
  }

  return (
    <section className="grid-2">
      <div className="card">
        <div className="tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`tab-btn ${authTab === 'login' ? 'active' : ''}`}
            onClick={() => setAuthTab('login')}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            className={`tab-btn ${authTab === 'register' ? 'active' : ''}`}
            onClick={() => setAuthTab('register')}
          >
            Đăng ký dùng thử
          </button>
        </div>

        {authTab === 'login' ? (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email
              </label>
              <input
                id="login-email"
                className="input"
                type="email"
                required
                placeholder="user@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Mật khẩu
              </label>
              <input
                id="login-password"
                className="input"
                type="password"
                required
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
              {submitting ? 'Đang xử lý...' : 'Đăng nhập'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-first-name">
                  Tên
                </label>
                <input
                  id="reg-first-name"
                  className="input"
                  type="text"
                  required
                  placeholder="Minh"
                  value={regFirstName}
                  onChange={(e) => setRegFirstName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-last-name">
                  Họ
                </label>
                <input
                  id="reg-last-name"
                  className="input"
                  type="text"
                  required
                  placeholder="Nguyễn"
                  value={regLastName}
                  onChange={(e) => setRegLastName(e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Email
              </label>
              <input
                id="reg-email"
                className="input"
                type="email"
                required
                placeholder="user@example.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Mật khẩu
              </label>
              <input
                id="reg-password"
                className="input"
                type="password"
                required
                minLength={8}
                placeholder="Tối thiểu 8 ký tự"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
              />
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Tài khoản mới được gán vai trò mặc định <b>Accountant</b> để trải nghiệm tạo/gửi hóa đơn.
            </p>
            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
              {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
            </button>
          </form>
        )}
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Tra cứu hóa đơn công khai
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Khách hàng nhận hóa đơn có thể xem trạng thái, tải PDF, thanh toán qua Stripe, báo sai sót hoặc đánh giá 1–5
          sao mà không cần đăng nhập.
        </p>
        <form onSubmit={handleQuickLookup}>
          <div className="form-group">
            <label className="form-label" htmlFor="quick-lookup-token">
              Mã tra cứu (lookupToken)
            </label>
            <input
              id="quick-lookup-token"
              className="input"
              type="text"
              required
              placeholder="Dán mã lookupToken từ email hoặc QR code"
              value={quickToken}
              onChange={(e) => setQuickToken(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary">
            Mở trang tra cứu
          </button>
        </form>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '20px 0' }} />
        <div className="muted">
          <b>Tính năng có sẵn trong Portal (Next.js):</b>
          <ul style={{ paddingLeft: 18, margin: '8px 0 0' }}>
            <li>Tổng quan doanh thu, công nợ chờ thu, hóa đơn quá hạn &amp; đánh giá</li>
            <li>Quản lý danh mục sản phẩm (CRUD)</li>
            <li>Lập hóa đơn tự tính VAT phía server, phát hành PDF kèm QR, hủy &amp; xử lý sai sót</li>
            <li>Theo dõi phản hồi và điểm đánh giá từ khách hàng</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
