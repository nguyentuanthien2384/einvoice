import Link from 'next/link';
import { Topbar } from '@/components/Topbar';

interface PaymentCancelPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function PaymentCancelPage({ searchParams }: PaymentCancelPageProps) {
  const resolved = await searchParams;
  const token = typeof resolved?.token === 'string' ? resolved.token.trim() : '';

  return (
    <>
      <Topbar showBackHome showLookupLink={false} showSwaggerLink={false} />
      <main className="narrow-container">
        <section className="card result-box">
          <div className="result-icon cancel">!</div>
          <h1 className="card-title" style={{ fontSize: 24, marginBottom: 10 }}>
            Thanh toán đã bị hủy
          </h1>
          <p className="muted" style={{ fontSize: 15, marginBottom: 24 }}>
            Giao dịch Stripe chưa hoàn tất. Bạn có thể quay lại trang tra cứu hóa đơn để thử thanh toán lại bất cứ lúc
            nào.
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
