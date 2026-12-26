import { PublicInvoiceLookup } from '@/components/PublicInvoiceLookup';

interface LookupPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function LookupPage({ searchParams }: LookupPageProps) {
  const resolved = await searchParams;
  const token = typeof resolved?.token === 'string' ? resolved.token.trim() : '';
  return <PublicInvoiceLookup initialToken={token} />;
}
