import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { mailtoHref, telHref, whatsappHref } from '@/features/public/contact'
import {
  INQUIRY_STATUSES,
  UPDATE_INQUIRY_STATUS_ERROR,
  useInquiries,
  useUpdateInquiryStatus,
  type InquiryListItem,
  type InquiryStatus,
} from './api'

const primaryButton =
  'rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const secondaryButton =
  'rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const linkClass =
  'font-medium text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

const BADGE_CLASSES: Record<InquiryStatus, string> = {
  new: 'bg-blue-100 text-blue-800',
  contacted: 'bg-amber-100 text-amber-800',
  closed: 'bg-slate-200 text-slate-700',
}

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const absoluteTimeFormatter = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function statusLabel(status: InquiryStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function StatusBadge({ status }: { status: InquiryStatus }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[status]}`}
    >
      {statusLabel(status)}
    </span>
  )
}

function formatAbsoluteTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : absoluteTimeFormatter.format(date)
}

function formatRelativeTime(iso: string, now = Date.now()): string {
  const timestamp = new Date(iso).getTime()
  if (Number.isNaN(timestamp)) return iso

  const seconds = Math.round((timestamp - now) / 1000)
  if (Math.abs(seconds) < 45) return 'just now'

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, unitSeconds] of units) {
    if (Math.abs(seconds) >= unitSeconds) {
      return relativeTimeFormatter.format(Math.round(seconds / unitSeconds), unit)
    }
  }
  return relativeTimeFormatter.format(seconds, 'second')
}

function messagePreview(message: string): string {
  const text = message.replace(/\s+/g, ' ').trim()
  if (!text) return 'No message'
  return text.length > 180 ? `${text.slice(0, 177)}…` : text
}

function parseStatus(value: string | null): InquiryStatus | null {
  return INQUIRY_STATUSES.find((status) => status === value) ?? null
}

function parsePage(value: string | null): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) return 1
  return parsed
}

function ListingLinks({ inquiry }: { inquiry: InquiryListItem }) {
  if (!inquiry.property_id || !inquiry.property) {
    return <p className="mt-2 text-sm text-slate-500">Listing unavailable</p>
  }

  const property = inquiry.property
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="text-slate-500">Listing:</span>
      <Link
        to={`/admin/properties/${inquiry.property_id}/edit`}
        className={`min-w-0 break-words ${linkClass}`}
      >
        {property.title?.trim() || 'Untitled listing'}
      </Link>
      {property.status === 'active' && property.slug ? (
        <Link
          to={`/properties/${property.slug}`}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          View public page
        </Link>
      ) : null}
    </div>
  )
}

function InquiryDetail({ inquiry }: { inquiry: InquiryListItem }) {
  const updateStatus = useUpdateInquiryStatus()
  const [saving, setSaving] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  const callHref = telHref(inquiry.phone)
  const whatsappLink = whatsappHref(inquiry.phone)
  const emailLink = mailtoHref(inquiry.email)

  async function handleStatusChange(next: InquiryStatus) {
    if (saving || next === inquiry.status) return
    setSaving(true)
    setStatusError(null)
    setStatusNotice(null)
    try {
      await updateStatus.mutateAsync({ id: inquiry.id, status: next })
      setStatusNotice('Status updated.')
    } catch {
      setStatusError(UPDATE_INQUIRY_STATUS_ERROR)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Inquiry details
          </p>
          <h2 className="mt-1 break-words text-lg font-semibold text-slate-900">{inquiry.name}</h2>
        </div>
        <StatusBadge status={inquiry.status} />
      </div>

      <p className="text-xs text-slate-500">
        Received{' '}
        <time dateTime={inquiry.created_at} title={formatAbsoluteTime(inquiry.created_at)}>
          {formatAbsoluteTime(inquiry.created_at)}
        </time>
      </p>

      <ListingLinks inquiry={inquiry} />

      <section className="space-y-1">
        <h3 className="text-sm font-medium text-slate-900">Message</h3>
        <p className="whitespace-pre-line break-words text-sm text-slate-700">{inquiry.message}</p>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">Contact lead</h3>
        {callHref || whatsappLink || emailLink ? (
          <div className="flex flex-wrap gap-2">
            {callHref ? (
              <a href={callHref} className={secondaryButton}>
                Call
              </a>
            ) : null}
            {whatsappLink ? (
              <a href={whatsappLink} target="_blank" rel="noreferrer" className={secondaryButton}>
                WhatsApp
              </a>
            ) : null}
            {emailLink ? (
              <a href={emailLink} className={secondaryButton}>
                Email
              </a>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No contact details provided.</p>
        )}
      </section>

      <div className="space-y-2">
        <label htmlFor="inquiry-status" className="block text-sm font-medium text-slate-700">
          Status
        </label>
        <select
          id="inquiry-status"
          value={inquiry.status}
          disabled={saving || updateStatus.isPending}
          onChange={(event) => {
            const next = parseStatus(event.target.value)
            if (next) void handleStatusChange(next)
          }}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {INQUIRY_STATUSES.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </select>
        {statusError ? (
          <p
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {statusError}
          </p>
        ) : null}
        {statusNotice ? (
          <p
            role="status"
            className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {statusNotice}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function InquiriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = parseStatus(searchParams.get('status'))
  const page = parsePage(searchParams.get('page'))
  const inquiries = useInquiries({ status, page })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedId) return
    if (window.matchMedia?.('(max-width: 1279px)').matches) {
      panelRef.current?.scrollIntoView?.({ block: 'start' })
    }
  }, [selectedId])

  const selected =
    selectedId && inquiries.data
      ? (inquiries.data.items.find((item) => item.id === selectedId) ?? null)
      : null

  function updateParams(nextStatus: InquiryStatus | null, nextPage: number) {
    const params = new URLSearchParams()
    if (nextStatus) params.set('status', nextStatus)
    if (nextPage > 1) params.set('page', String(nextPage))
    setSearchParams(params)
  }

  function selectInquiry(id: string) {
    setSelectedId(id)
  }

  const activeTab: InquiryStatus | 'all' = status ?? 'all'

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Inquiries</h1>
        <p className="mt-1 text-sm text-slate-600">
          Messages from people interested in your listings.
        </p>
      </div>

      <div role="tablist" aria-label="Filter inquiries by status" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'all'}
          onClick={() => {
            setSelectedId(null)
            updateParams(null, 1)
          }}
          className={
            activeTab === 'all'
              ? `rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white ${focusClass}`
              : `rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusClass}`
          }
        >
          All
        </button>
        {INQUIRY_STATUSES.map((tabStatus) => (
          <button
            key={tabStatus}
            type="button"
            role="tab"
            aria-selected={activeTab === tabStatus}
            onClick={() => {
              setSelectedId(null)
              updateParams(tabStatus, 1)
            }}
            className={
              activeTab === tabStatus
                ? `rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white ${focusClass}`
                : `rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusClass}`
            }
          >
            {statusLabel(tabStatus)}
          </button>
        ))}
      </div>

      {inquiries.isPending ? <p className="text-slate-500">Loading inquiries…</p> : null}

      {inquiries.isError ? (
        <div className="space-y-3">
          <p className="text-slate-700">
            Couldn't load inquiries. Check your connection and try again.
          </p>
          <button type="button" onClick={() => void inquiries.refetch()} className={primaryButton}>
            Retry
          </button>
        </div>
      ) : null}

      {inquiries.data && inquiries.data.items.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 p-8 text-center">
          <p className="text-slate-600">
            {status ? `No ${status} inquiries.` : 'No inquiries yet.'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            New messages from public listing pages will appear here.
          </p>
        </div>
      ) : null}

      {inquiries.data && inquiries.data.items.length > 0 ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="order-2 min-w-0 xl:order-1">
            <ul aria-label="Inquiries" className="space-y-3">
              {inquiries.data.items.map((inquiry) => (
                <li
                  key={inquiry.id}
                  className={`rounded-md border bg-white p-4 ${
                    selectedId === inquiry.id
                      ? 'border-slate-900 ring-1 ring-slate-900'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => selectInquiry(inquiry.id)}
                      aria-label={`View inquiry from ${inquiry.name}`}
                      aria-pressed={selectedId === inquiry.id}
                      className={`min-w-0 flex-1 rounded-sm text-left ${focusClass}`}
                    >
                      <span className="block break-words font-medium text-slate-900">
                        {inquiry.name}
                      </span>
                      <span className="mt-1 line-clamp-2 block break-words text-sm text-slate-600">
                        {messagePreview(inquiry.message)}
                      </span>
                      <time
                        dateTime={inquiry.created_at}
                        title={formatAbsoluteTime(inquiry.created_at)}
                        className="mt-1 block text-xs text-slate-500"
                      >
                        {formatRelativeTime(inquiry.created_at)}
                      </time>
                    </button>
                    <StatusBadge status={inquiry.status} />
                  </div>
                  <ListingLinks inquiry={inquiry} />
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
              <span>
                Page {inquiries.data.page} of {inquiries.data.totalPages} · {inquiries.data.total}{' '}
                {inquiries.data.total === 1 ? 'inquiry' : 'inquiries'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null)
                    updateParams(status, page - 1)
                  }}
                  disabled={page <= 1}
                  className={secondaryButton}
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null)
                    updateParams(status, page + 1)
                  }}
                  disabled={page >= inquiries.data.totalPages}
                  className={secondaryButton}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <aside
            ref={panelRef}
            aria-label="Inquiry details"
            className={`min-w-0 ${
              selected
                ? 'order-1 xl:order-2 xl:sticky xl:top-6 xl:self-start'
                : 'order-2 hidden xl:order-2 xl:sticky xl:top-6 xl:block xl:self-start'
            }`}
          >
            {selected ? (
              <InquiryDetail key={selected.id} inquiry={selected} />
            ) : (
              <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                Select an inquiry to see the full message and update its status.
              </p>
            )}
          </aside>
        </div>
      ) : null}
    </section>
  )
}
