-- abandon_unseen: only when the job paused with "Anthropic cannot see a batch this job sent" AND the key that sent
-- those batches is never coming back (its workspace was closed, the key was deleted). Every batch the key in use
-- could not see (note 'unseen: ...') is closed as gone: its reserved amount is booked as spent (it may have been
-- billed) and its photos go back with no try used. The mode is not changed: resume afterwards
-- (photo_describe_resume.sql). With the old key back, do NOT run this - resume instead and the batches are collected.
do $abandon$
declare r record; v_rows int := 0; v_photos int := 0; v jsonb;
begin
  for r in select id from public.photo_ai_batches
            where status in ('submitted', 'collecting') and note like 'unseen:%' order by id loop
    v := public.photo_ai_batch_gone(jsonb_build_object('ledger_id', r.id, 'mark', 'gone',
           'why', 'abandoned by hand: the key that sent it is not coming back'));
    if (v->>'ok')::boolean then
      v_rows := v_rows + 1;
      v_photos := v_photos + coalesce((v->>'released')::int, 0);
    end if;
  end loop;
  raise notice 'abandon_unseen: % batch(es) closed as gone, % photo(s) back in the queue with no try used', v_rows, v_photos;
end
$abandon$;
do $chk$
begin
  if exists (select 1 from public.photo_ai_batches where status in ('submitted', 'collecting') and note like 'unseen:%') then
    raise exception 'an unseen batch is still open';
  end if;
  raise notice 'abandon_unseen checks passed';
end
$chk$;
select id, kind, status, n, round(reserved_usd, 4) as reserved_usd, round(cost_usd, 4) as cost_usd, note
  from public.photo_ai_batches where note like 'gone:%' order by id desc limit 20;
