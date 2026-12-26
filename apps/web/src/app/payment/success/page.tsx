import Link from 'next/link';
import { Topbar } from '@/components/Topbar';

interface PaymentSuccessPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function PaymentSuccessPage({ searchParams }: PaymentSuccessPageProps) {
  const resolved = await searchParams;
  const token = typeof resolved?.token === 'string' ? resolved.token.trim() : '';

  return (
    <>
      <Topbar showBackHome showLookupLink={false} showSwaggerLink={false} />
      <main className="narrow-container">
        <section className="card result-box">
          <div className="result-icon success">✓</div>
          <h1 className="card-title" style={{ fontSize: 24, marginBottom: 10 }}>
            Thanh toán hóa đơn thành công!
          </h1>
          <p className="muted" style={{ fontSize: 15, marginBottom: 24 }}>
            Hệ thống đang cập nhật trạng thái PAID, xuất biên lai PDF và gửi email xác nhận cho bạn. Cảm ơn bạn đã sử
            dụng dịch vụ.
          </p>
          <div className="inline-row" style={{ justifyContent: 'center' }}>
            {token && (
              <Link href={`/lookup/${encodeURIComponent(token)}`} className="btn btn-primary">
                Xem lại hóa đơn
              </Link>
            )}
            <Link href="/" className="btn btn-secondary">
              Về trang Portal
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
