// Round USD amounts per line so the preview, PDF and checkout agree.
export function lineAmounts(unitPrice: number, quantity: number, vatRate: number) {
  const subtotalCents = Math.round(Math.round(unitPrice * 100) * quantity);
  const vatCents = Math.round((subtotalCents * Math.round(vatRate * 100)) / 10000);
  return { subtotalCents, vatCents, totalCents: subtotalCents + vatCents };
}
