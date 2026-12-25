import { useState } from 'react'
import type { PublicAgentContact } from './api'
import { mailtoHref, messengerHref, telHref, whatsappHref } from './contact'
import { useSignedImageUrl } from '@/features/properties/media/use-signed-image'

const linkClass =
  'rounded-md border border-slate-300 bg-white px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const primaryLinkClass =
  'rounded-md border border-brand-green-dark bg-brand-green-dark px-3 py-2 text-center text-sm font-medium text-white hover:border-brand-green-darker hover:bg-brand-green-darker focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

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
  const whatsapp = whatsappHref(agent.whatsapp)
  const messenger = messengerHref(agent.messenger_username)
  const email = mailtoHref(agent.email)
  const photoSrc =
    agent.photo_path && photoUrl && failedPhotoUrl !== photoUrl ? photoUrl : null

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 flex items-center gap-3">
        {photoSrc ? (
          <img
            src={photoSrc}
            alt={`${name} photo`}
            width={64}
            height={64}
            loading="lazy"
            onError={() => setFailedPhotoUrl(photoSrc)}
            className="h-16 w-16 rounded-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200 text-lg font-semibold text-slate-600"
          >
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <p className="min-w-0 break-words font-bold text-brand-navy">{name}</p>
      </div>

      {phone || whatsapp || messenger || email ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {phone ? (
            <a href={phone} className={primaryLinkClass}>
              Call
            </a>
          ) : null}
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={linkClass}>
              WhatsApp
            </a>
          ) : null}
          {messenger ? (
            <a href={messenger} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Messenger
            </a>
          ) : null}
          {email ? (
            <a href={email} className={linkClass}>
              Email
            </a>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
