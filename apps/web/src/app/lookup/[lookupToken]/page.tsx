import { PublicInvoiceLookup } from '@/components/PublicInvoiceLookup';

interface LookupTokenPageProps {
  params: Promise<{ lookupToken: string }>;
}

export default async function LookupTokenPage({ params }: LookupTokenPageProps) {
  const resolved = await params;
  return <PublicInvoiceLookup initialToken={decodeURIComponent(resolved.lookupToken)} />;
}
