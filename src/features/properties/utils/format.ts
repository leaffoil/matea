const priceFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

const PERIOD_LABELS: Record<string, string> = {
  monthly: '/ month',
  quarterly: '/ quarter',
  yearly: '/ year',
}

export function formatPrice(price: number | null | undefined, pricePeriod?: string | null): string {
  if (price === null || price === undefined) return 'Price not set'
  const base = priceFormatter.format(price)
  const period = pricePeriod ? PERIOD_LABELS[pricePeriod] : undefined
  return period ? `${base} ${period}` : base
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}
