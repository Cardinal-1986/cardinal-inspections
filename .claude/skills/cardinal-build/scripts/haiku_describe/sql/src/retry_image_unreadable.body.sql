-- retry_image_unreadable: put back every photo given up as 'image unreadable' (Anthropic answered "Could not process
-- image" for it: once a later call with the same request passed, or a second time after it was put back once). Run
-- it after a fix to the way images are sent (a new build), or to give those photos one more go: they are tried again
-- on the next pass, with two fresh tries. Nothing was billed for them (an invalid request is not charged). A photo
-- that is still refused is given up again on its own, or - many at once - goes back with no try used and pauses the
-- job, as any batch does.
do $retry$
declare v_n int;
begin
  delete from public.photo_ai_queue where status = 'gave_up' and last_rule = 'image unreadable';
  get diagnostics v_n = row_count;
  raise notice 'retry_image_unreadable: % photo(s) back in the work list', v_n;
end
$retry$;
do $chk$
begin
  if exists (select 1 from public.photo_ai_queue where status = 'gave_up' and last_rule = 'image unreadable') then
    raise exception 'a photo given up as image unreadable is still given up';
  end if;
  raise notice 'retry_image_unreadable checks passed';
end
$chk$;
select source, count(*) as photos_waiting from public.photo_ai_work group by 1 order by 1;
