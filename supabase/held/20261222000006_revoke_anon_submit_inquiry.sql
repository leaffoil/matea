-- Group F step 2 (#6): remove direct anon execute on submit_inquiry.
--
-- HELD migration: do not keep this file in supabase/migrations until the
-- submit-inquiry Edge Function and Turnstile form are deployed and verified.
-- At rollout Step 7, move it into supabase/migrations with a new, later
-- timestamp and db push. See docs/ROLLOUT.md.
-- service_role keeps execute for the Edge Function.
--
-- Rollback:
--   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
--     to anon;
--   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
--     to authenticated;

revoke execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  from anon;
revoke execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  from authenticated;
