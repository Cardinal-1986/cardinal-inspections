-- retry_no_source: put back every photo given up as 'no source' (no own copy in storage, no Studio copy big enough,
-- and the CompanyCam CDN past photo_ai_state.cdn_until when it was tried). Run it after more CompanyCam photos were
-- copied into storage (cc/<id>.jpg): those photos are tried again on the next pass, with two fresh tries. A photo
-- still with no source is simply given up again (no cost: nothing is sent for it).
do $retry$
declare v_n int;
begin
  delete from public.photo_ai_queue where status = 'gave_up' and last_rule = 'no source';
  get diagnostics v_n = row_count;
  raise notice 'retry_no_source: % photo(s) back in the work list', v_n;
end
$retry$;
do $chk$
begin
  if exists (select 1 from public.photo_ai_queue where status = 'gave_up' and last_rule = 'no source') then
    raise exception 'a photo given up as no source is still given up';
  end if;
  raise notice 'retry_no_source checks passed';
end
$chk$;
select source, count(*) as photos_waiting from public.photo_ai_work group by 1 order by 1;
