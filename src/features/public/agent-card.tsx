import { useState } from 'react'
import type { PublicAgentContact } from './api'
import { facebookHref, mailtoHref, messengerHref, telHref, whatsappHref } from './contact'
import { useSignedImageUrl } from '@/features/properties/media/use-signed-image'

const linkClass =
  'motion-button inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const facebookLinkClass =
  'motion-button inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-brand-facebook bg-brand-facebook px-3 py-2 text-center text-sm font-medium text-white hover:border-brand-facebook-dark hover:bg-brand-facebook-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const detailLinkClass =
  'flex min-w-0 items-start gap-2 rounded-md text-sm text-slate-700 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const iconClass = 'mt-0.5 h-4 w-4 shrink-0'

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={iconClass}
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={iconClass}
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

export function AgentCard({
  agent,
  title = 'Listing agent',
}: {
  agent: PublicAgentContact | null
  title?: string
}) {
  const photoUrl = useSignedImageUrl(agent?.photo_path, 'public')
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null)
  if (!agent) return null

  const name = agent.full_name?.trim() || 'Listing agent'
  const phone = telHref(agent.phone)
  const phoneNumber = agent.phone?.trim()
  const whatsapp = whatsappHref(agent.whatsapp)
  const messenger = messengerHref(agent.messenger_username)
  const email = mailtoHref(agent.email)
  const emailAddress = agent.email?.trim()
  const facebook = facebookHref(agent.facebook_url)
  const hasButtons = Boolean(whatsapp || messenger || facebook)
  const photoSrc = agent.photo_path && photoUrl && failedPhotoUrl !== photoUrl ? photoUrl : null

  return (
    <section className="@container w-full min-w-0 max-w-2xl rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 grid gap-4 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @md:items-center">
        <div className="flex items-center gap-3">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={`${name} photo`}
              width={64}
              height={64}
              loading="lazy"
              onError={() => setFailedPhotoUrl(photoSrc)}
              className="image-fade-in h-16 w-16 rounded-full object-cover @md:h-20 @md:w-20"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200 text-lg font-semibold text-slate-600 @md:h-20 @md:w-20 @md:text-xl"
            >
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <p className="min-w-0 break-words font-bold text-brand-navy">{name}</p>
        </div>

        {phone || email || hasButtons ? (
          <div className="space-y-3 @md:space-y-2">
            {phone || email ? (
              <div className="space-y-2">
                {phone && phoneNumber ? (
                  <a href={phone} className={detailLinkClass}>
                    <PhoneIcon />
                    <span className="min-w-0 break-words">{phoneNumber}</span>
                  </a>
                ) : null}
                {email && emailAddress ? (
                  <a href={email} className={detailLinkClass}>
                    <MailIcon />
                    <span className="min-w-0 break-all">{emailAddress}</span>
                  </a>
                ) : null}
              </div>
            ) : null}

            {hasButtons ? (
              <div className="grid grid-cols-2 gap-2 @md:grid-cols-1">
                {facebook ? (
                  <a
                    href={facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={facebookLinkClass}
                  >
                    <FacebookIcon />
                    Facebook
                  </a>
                ) : null}
                {whatsapp ? (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    WhatsApp
                  </a>
                ) : null}
                {messenger ? (
                  <a
                    href={messenger}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    Messenger
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function AgentCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="@container w-full min-w-0 max-w-2xl rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
      <div className="mt-3 grid gap-4 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @md:items-center">
        <div className="flex items-center gap-3">
          <div className="h-16 w-16 animate-pulse rounded-full bg-slate-200 @md:h-20 @md:w-20" />
          <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="space-y-3 @md:space-y-2">
          <div className="space-y-2">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-5 w-40 max-w-full animate-pulse rounded bg-slate-200" />
          </div>
          <div className="grid grid-cols-2 gap-2 @md:grid-cols-1">
            <div className="h-11 animate-pulse rounded-md bg-slate-200" />
            <div className="h-11 animate-pulse rounded-md bg-slate-200" />
          </div>
        </div>
      </div>
    </div>
  )
}
