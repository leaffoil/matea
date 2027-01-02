import type { PublicAgentContact } from './api'
import { messageHref, telHref } from './contact'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const secondaryClass = `motion-button inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusClass}`
const primaryClass = `motion-button inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md bg-brand-green-dark px-3 py-2 text-sm font-medium text-white hover:bg-brand-green-darker ${focusClass}`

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
      className="h-4 w-4 shrink-0"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

function MessageIcon() {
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
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}

function InquireIcon() {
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

export function MobileContactBar({
  agent,
  canInquire,
  hidden = false,
}: {
  agent: PublicAgentContact | null
  canInquire: boolean
  hidden?: boolean
}) {
  const call = telHref(agent?.phone)
  const message = messageHref(agent)
  if (!call && !message && !canInquire) return null
  const messageIsExternal = Boolean(message?.startsWith('http'))

  return (
    <nav
      aria-label="Contact actions"
      className={`mobile-contact-bar fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pt-3 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden ${
        hidden ? 'hidden' : ''
      }`}
      style={{
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mx-auto flex max-w-6xl gap-2">
        {call ? (
          <a href={call} className={secondaryClass}>
            <PhoneIcon />
            Call
          </a>
        ) : null}
        {message ? (
          <a
            href={message}
            target={messageIsExternal ? '_blank' : undefined}
            rel={messageIsExternal ? 'noopener noreferrer' : undefined}
            className={secondaryClass}
          >
            <MessageIcon />
            Message
          </a>
        ) : null}
        {canInquire ? (
          <a href="#inquiry" className={primaryClass}>
            <InquireIcon />
            Inquire
          </a>
        ) : null}
      </div>
    </nav>
  )
}
