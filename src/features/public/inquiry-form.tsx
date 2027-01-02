import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSubmitInquiry } from './api'
import { INQUIRY_ERROR_MESSAGES, INQUIRY_GENERIC_ERROR, mapInquiryError } from './errors'
import {
  inquiryDefaults,
  inquirySchema,
  type InquiryFormInput,
  type InquiryFormValues,
} from './inquiry'
import { TurnstileWidget } from './turnstile'

const inputClass =
  'mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:text-sm'
const labelClass = 'block text-sm font-medium text-slate-700'
const errorClass = 'mt-1 text-sm text-red-600'

const FRIENDLY_MESSAGES = new Set([...Object.values(INQUIRY_ERROR_MESSAGES), INQUIRY_GENERIC_ERROR])

function friendlyInquiryError(error: unknown): string {
  if (error instanceof Error && FRIENDLY_MESSAGES.has(error.message)) return error.message
  return mapInquiryError(error)
}

type InquiryFormProps = {
  propertyId: string
  agentId: string
  title: string
}

export function InquiryForm({ propertyId, agentId, title }: InquiryFormProps) {
  const defaults = inquiryDefaults(title)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryFormInput, unknown, InquiryFormValues>({
    resolver: zodResolver(inquirySchema),
    defaultValues: defaults,
  })

  const submit = useSubmitInquiry()
  const [pending, setPending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileKey, setTurnstileKey] = useState(0)
  const [turnstileError, setTurnstileError] = useState<string | null>(null)

  const resetTurnstile = () => {
    setTurnstileToken(null)
    setTurnstileKey((key) => key + 1)
  }

  const onSubmit = handleSubmit(async (values) => {
    if (pending) return
    setPending(true)
    setSuccess(false)
    setFormError(null)

    try {
      // A filled honeypot means a bot. Pretend it worked and skip the RPC.
      if (values.website) {
        setSuccess(true)
        reset(defaults)
        return
      }

      if (!turnstileToken) {
        setFormError('Please complete the verification check before sending.')
        return
      }

      await submit.mutateAsync({
        agentId,
        propertyId,
        name: values.name,
        email: values.email || null,
        phone: values.phone || null,
        message: values.message,
        turnstileToken,
      })
      setSuccess(true)
      reset(defaults)
      resetTurnstile()
    } catch (error) {
      setFormError(friendlyInquiryError(error))
      resetTurnstile()
    } finally {
      setPending(false)
    }
  })

  return (
    <section id="inquiry" className="scroll-mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">Inquire about this property</h2>

      <form onSubmit={(event) => void onSubmit(event)} className="mt-3 space-y-3" noValidate>
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="inquiry-website">Website</label>
          <input
            id="inquiry-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            {...register('website')}
          />
        </div>

        <div>
          <label htmlFor="inquiry-name" className={labelClass}>
            Name
          </label>
          <input
            id="inquiry-name"
            autoComplete="name"
            className={inputClass}
            {...register('name')}
          />
          {errors.name ? <p className={errorClass}>{errors.name.message}</p> : null}
        </div>

        <div>
          <label htmlFor="inquiry-email" className={labelClass}>
            Email
          </label>
          <input
            id="inquiry-email"
            type="email"
            autoComplete="email"
            className={inputClass}
            {...register('email')}
          />
          {errors.email ? <p className={errorClass}>{errors.email.message}</p> : null}
        </div>

        <div>
          <label htmlFor="inquiry-phone" className={labelClass}>
            Phone
          </label>
          <input
            id="inquiry-phone"
            type="tel"
            autoComplete="tel"
            className={inputClass}
            {...register('phone')}
          />
          {errors.phone ? <p className={errorClass}>{errors.phone.message}</p> : null}
        </div>

        <p className="text-xs text-slate-500">
          Include an email or phone number so the agent can reply.
        </p>

        <div>
          <label htmlFor="inquiry-message" className={labelClass}>
            Message
          </label>
          <textarea
            id="inquiry-message"
            rows={5}
            maxLength={2000}
            className={inputClass}
            {...register('message')}
          />
          {errors.message ? <p className={errorClass}>{errors.message.message}</p> : null}
        </div>

        <div>
          <div className="flex min-h-11 items-start gap-2">
            <input
              type="checkbox"
              id="inquiry-consent"
              required
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? 'inquiry-consent-error' : undefined}
              className="mt-1 h-5 w-5 shrink-0 rounded border border-slate-500 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              {...register('consent')}
            />
            <label htmlFor="inquiry-consent" className="py-1.5 text-sm text-slate-700">
              I agree that my details will be shared with the listing agent to respond to my
              inquiry.{' '}
              <a
                href="/privacy"
                target="_blank"
                rel="noopener"
                className="font-medium text-slate-900 underline"
              >
                Privacy Notice
              </a>
              .
            </label>
          </div>
          {errors.consent ? (
            <p id="inquiry-consent-error" role="alert" className={errorClass}>
              {errors.consent.message}
            </p>
          ) : null}
        </div>

        <TurnstileWidget
          onVerify={(token) => {
            setTurnstileToken(token)
            setTurnstileError(null)
          }}
          onExpire={() => setTurnstileToken(null)}
          onError={() => {
            setTurnstileToken(null)
            setTurnstileError(
              "We couldn't load the verification check. Refresh the page and try again.",
            )
          }}
          resetKey={turnstileKey}
        />

        {turnstileError ? (
          <p role="alert" className={errorClass}>
            {turnstileError}
          </p>
        ) : null}

        {formError ? (
          <p
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </p>
        ) : null}

        {success ? (
          <p
            role="status"
            className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            Thanks! Your inquiry has been sent to the agent.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || isSubmitting}
          className="motion-button inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand-green-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-darker disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          {pending || isSubmitting ? 'Sending…' : 'Send inquiry'}
        </button>
      </form>
    </section>
  )
}
