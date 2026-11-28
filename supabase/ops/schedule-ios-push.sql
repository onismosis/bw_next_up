-- Run after deploying ios-push and setting both Vault entries.
-- Requires Supabase Cron, pg_net and Vault.
do $$
begin
 if (select count(*) from vault.decrypted_secrets where name in ('ios_worker_url','ios_worker_secret')) <> 2 then
   raise exception 'Set ios_worker_url and ios_worker_secret in Vault first';
 end if;
 perform cron.schedule('ios-push-delivery','* * * * *',$job$
   select net.http_post(
     url := (select decrypted_secret from vault.decrypted_secrets where name='ios_worker_url'),
     headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='ios_worker_secret')),
     body := '{}'::jsonb, timeout_milliseconds := 30000
   )
 $job$);
end $$;
