'use client';

import Link from 'next/link';
import { SWAGGER_URL } from '@/lib/api';

interface TopbarProps {
  userEmail?: string;
  onLogout?: () => void;
  showLookupLink?: boolean;
  showSwaggerLink?: boolean;
  showBackHome?: boolean;
}

export function Topbar({
  userEmail,
  onLogout,
  showLookupLink = true,
  showSwaggerLink = true,
  showBackHome = false,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <span className="brand-badge">EI</span>
          <span>E-Invoice Portal</span>
        </Link>
        <div className="topbar-actions">
          {showBackHome && (
            <Link href="/" className="btn btn-secondary btn-sm">
              Quay lại Portal
            </Link>
          )}
          {showLookupLink && (
            <Link href="/lookup" className="btn btn-secondary btn-sm">
              Tra cứu hóa đơn
            </Link>
          )}
          {showSwaggerLink && (
            <a href={SWAGGER_URL} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              Swagger API
            </a>
          )}
          {userEmail && <span className="muted">{userEmail}</span>}
          {onLogout && (
            <button type="button" className="btn btn-danger btn-sm" onClick={onLogout}>
              Đăng xuất
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
