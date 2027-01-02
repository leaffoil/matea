import type { ReactNode } from 'react'

/**
 * Draft. Must be reviewed by a qualified person before launch.
 */
export function PrivacyNotice(): ReactNode {
  return (
    <article className="mx-auto max-w-prose space-y-6 py-4 text-slate-700">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900">Privacy Notice</h1>
        <p>
          This notice explains how Matea collects, uses and stores personal information when you
          send an inquiry about a property.
        </p>
      </header>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">Information we collect</h2>
        <p>When you submit an inquiry form, we collect:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>your name;</li>
          <li>your email address;</li>
          <li>your phone number, if you provide one; and</li>
          <li>the message you send.</li>
        </ul>
      </section>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">Security and abuse prevention</h2>
        <p>
          Cloudflare Turnstile processes technical information about your browser to run its
          verification challenge, subject to Cloudflare's privacy policy. The inquiry endpoint also
          uses your IP address temporarily to enforce rate limits. The IP address is hashed with a
          server-side salt before being stored, and the hash is deleted after it is no longer needed
          for rate limiting.
        </p>
      </section>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">How we use your information</h2>
        <p>
          Your details are stored in our database and are accessible to the listing agent for the
          property you are asking about. We use them only to respond to your inquiry. We do not use
          them for marketing or share them with anyone else.
        </p>
      </section>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">How long we keep your information</h2>
        <p>
          {/* TODO: replace the placeholder retention period with the period approved for launch. */}
          We keep inquiry details for 12 months after you send them, after which we delete them
          unless the law requires us to keep them longer.
        </p>
      </section>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">
          Your rights under the Philippine Data Privacy Act
        </h2>
        <p>Subject to the Philippine Data Privacy Act (Republic Act No. 10173), you may ask to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>access</strong> the personal information we hold about you;
          </li>
          <li>
            <strong>correct</strong> information that is inaccurate or incomplete; and
          </li>
          <li>
            <strong>delete</strong> your information, unless we are required to keep it.
          </li>
        </ul>
      </section>

      <section data-reveal className="space-y-2">
        <h2 className="text-xl font-medium text-slate-900">Contact us</h2>
        <p>
          To make a request or ask a question about this notice, email{' '}
          {/* TODO: the contact address is set; the notice still needs review before launch. */}
          <a href="mailto:mateatolato@gmail.com" className="underline">
            mateatolato@gmail.com
          </a>
          .
        </p>
      </section>

      <p className="text-sm text-slate-500">
        This notice is a draft. It is provided for information only and does not by itself establish
        legal compliance.
      </p>
    </article>
  )
}
