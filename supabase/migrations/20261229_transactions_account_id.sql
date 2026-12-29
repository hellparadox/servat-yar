-- Additive only: nullable account_id on transactions, backfilled from the description.
-- Rows naming both banks are fee rows paid FROM Tejarat, so Tejarat is matched first.
alter table public.transactions add column if not exists account_id text;

update public.transactions t
set account_id = a.id
from public.accounts a
where t.account_id is null
  and a.user_id = t.user_id
  and a.name = case
    when t.description like '%تجارت%' then 'بانک تجارت'
    when t.description like '%بلو%' then 'بلو بانک'
  end;
