-- Group F step 2 (#6): remove direct anon execute on submit_inquiry.
--
-- Apply only after the submit-inquiry Edge Function and Turnstile form are
-- deployed and verified. service_role keeps execute for the Edge Function.
--
-- Rollback:
--   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
--     to anon;

revoke execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  from anon;
