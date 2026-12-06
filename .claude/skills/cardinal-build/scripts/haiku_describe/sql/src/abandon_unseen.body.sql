-- abandon_unseen: only when the job paused with "Anthropic cannot see a batch this job sent" AND the key that sent
-- those batches is never coming back (its workspace was closed, the key was deleted). Every batch the key in use
-- could not see (note 'unseen: ...') is closed as gone: its reserved amount is booked as spent (it may have been
-- billed) and its photos go back with no try used. The mode is not changed: resume afterwards
-- (photo_describe_resume.sql). With the old key back, do NOT run this - resume instead and the batches are collected.
-- Round 14: a batch left only to delete at Anthropic whose delete the key in use could not see (delete_unseen_at: a 404
-- from another key) has its delete given up: it is marked done (deleted_at, its note says it was given up, not
-- deleted; a set-aside one is closed booked as photo_ai_batch_deleted does) and leaves the to-delete list. Anthropic
-- drops it 29 days after it was made.
do $abandon$
declare r record; v_rows int := 0; v_photos int := 0; v_del int := 0; v jsonb;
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
  for r in select id from public.photo_ai_batches
            where delete_unseen_at is not null and deleted_at is null and batch_id is not null order by id loop
    v := public.photo_ai_batch_deleted(jsonb_build_object('ledger_id', r.id));
    if not coalesce((v->>'ok')::boolean, false) then
      update public.photo_ai_batches set deleted_at = now() where id = r.id and deleted_at is null;
    end if;
    update public.photo_ai_batches
       set note = left(coalesce(note || '; ', '') || 'NOT deleted at Anthropic: its delete was given up by hand (the key that sent it is not coming back; Anthropic drops it 29 days after it was made)', 300)
     where id = r.id;
    v_del := v_del + 1;
  end loop;
  raise notice 'abandon_unseen: % batch(es) closed as gone, % photo(s) back in the queue with no try used, % delete(s) given up', v_rows, v_photos, v_del;
end
$abandon$;
do $chk$
begin
  if exists (select 1 from public.photo_ai_batches where status in ('submitted', 'collecting') and note like 'unseen:%') then
    raise exception 'an unseen batch is still open';
  end if;
  if exists (select 1 from public.photo_ai_batches where delete_unseen_at is not null and deleted_at is null) then
    raise exception 'a batch whose delete was unseen is still on the to-delete list';
  end if;
  raise notice 'abandon_unseen checks passed';
end
$chk$;
select id, kind, status, n, round(reserved_usd, 4) as reserved_usd, round(cost_usd, 4) as cost_usd, note
  from public.photo_ai_batches where note like 'gone:%' or delete_unseen_at is not null order by id desc limit 20;
