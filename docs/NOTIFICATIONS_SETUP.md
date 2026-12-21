# Inquiry email notifications

When someone submits an inquiry, a Database Webhook calls the `notify-inquiry`
Edge Function, which sends a plain-text email through Resend. The inquiry is
already saved before the email is attempted, so a failed email never loses the
inquiry.

## 1. Create the Resend account and API key

1. Sign up at <https://resend.com> using **mateatolato@gmail.com** and confirm
   the account email.
2. In Resend, open **API Keys** and create a key with **Sending access**.
3. Copy the key once and put it directly into the local secrets file in the next
   step. Do not paste it into chat, an issue, or a shell command.

Resend's test sender `onboarding@resend.dev` can only deliver to the email
address that owns the Resend account. To email any other address, add and verify
a domain in Resend and change `NOTIFY_FROM` to an address on that domain.

## 2. Create the local secrets file yourself

Create a file such as `supabase/functions/.env.notify` with your editor (not by
typing the values into a shell command). It is gitignored, but check with
`git check-ignore -v supabase/functions/.env.notify` before continuing.

```dotenv
WEBHOOK_SECRET=<a long random value you generate and keep>
RESEND_API_KEY=<the key from Resend>
NOTIFY_FROM=onboarding@resend.dev
NOTIFY_TO=mateatolato@gmail.com
SITE_URL=<your production site URL, for example https://matea.example>
```

- Generate `WEBHOOK_SECRET` in a password manager or with `openssl rand -hex 32`.
- The same `WEBHOOK_SECRET` value must be used in the Database Webhook header.
- Keep the file out of git. Never commit it or paste its contents into chat.

## 3. Set the Supabase secrets

With the project linked (`npx supabase link --project-ref <project-ref>`):

```bash
npx supabase secrets set --env-file supabase/functions/.env.notify --project-ref <project-ref>
```

Confirm the names exist (values stay hidden):

```bash
npx supabase secrets list --project-ref <project-ref>
```

Expected names: `WEBHOOK_SECRET`, `RESEND_API_KEY`, `NOTIFY_FROM`,
`NOTIFY_TO`, `SITE_URL`.

## 4. Deploy the function

```bash
npx supabase functions deploy notify-inquiry --no-verify-jwt --project-ref <project-ref>
```

`--no-verify-jwt` is required because the Database Webhook does not send a
Supabase JWT. The function authenticates requests with the shared
`x-webhook-secret` header instead.

## 5. Create the Database Webhook

In the Supabase Dashboard:

1. Open **Database → Webhooks → Create a new hook**.
2. Name it `notify-inquiry`.
3. Table: `public.inquiries`.
4. Events: **Insert** only.
5. Type: **HTTP Request** (or **Supabase Edge Function** if your dashboard
   offers it).
6. Method: `POST`.
7. URL: `https://<project-ref>.supabase.co/functions/v1/notify-inquiry`.
8. Add header `x-webhook-secret` with the same value as the
   `WEBHOOK_SECRET` secret.

The webhook retries failed deliveries. The function returns `200` with
`{"skipped":true}` for events other than an inquiries `INSERT`, so unrelated
events do not show up as webhook failures.

## 6. Test it

1. Open the deployed site and submit an inquiry with your own details.
2. Confirm the email arrives at `NOTIFY_TO`.
3. Confirm the inquiry appears in the admin inbox.
4. Delete that test inquiry row in **Table Editor → inquiries** so it does not
   remain in the real inbox.

The email body deliberately does not include the sender's email address or
phone number. Use the admin inbox link in the email to reply.

## 7. Read the logs

Open **Edge Functions → notify-inquiry → Logs** in the Supabase Dashboard. A
failed send logs only the HTTP status and inquiry id, for example:

```text
notify-inquiry failed: status=422 inquiry=<uuid>
```

The function never logs the inquiry message, the Resend key, or email
addresses.

## 8. What failure looks like

- No email arrives.
- The inquiry is still in the admin inbox; saving and emailing are separate.
- The function log shows a `502` response or a `notify-inquiry failed:` line.
- A `502` means Resend rejected the request or the request timed out after
  8 seconds. Check the Resend dashboard for delivery errors, the
  `RESEND_API_KEY`, and whether `NOTIFY_FROM` is a verified sender.
- A `401` in the webhook delivery log means the `x-webhook-secret` header does
  not match `WEBHOOK_SECRET`.
