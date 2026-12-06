-- retry_soft_failures (round 13): put back every photo given up after a long run of soft failures - failures that were
-- never the photo's own: its image host erroring or timing out ('image fetch error'), our storage down ('image host
-- down'), or Anthropic not completing its request ('server error', 'expired', 'canceled'). Each of those comes back
-- with no try used and a growing wait (15 minutes doubling to 2 hours); only the sixth in a row uses a try, so a photo
-- is given up this way only after two such runs - about 14 hours of an outage on the same photo. Run it once the
-- outage is over (the CompanyCam CDN or our storage answers again, Anthropic's status page is clear): those photos are
-- tried again on the next pass, with two fresh tries. Nothing was billed for them. A photo given up for its own reason
-- (refused, out of the lists, no source, image unreadable, too big) is left as it is; the last two have their own
-- files (photo_describe_retry_no_source.sql, photo_describe_retry_image_unreadable.sql).
do $retry$
declare v_n int;
begin
  delete from public.photo_ai_queue
   where status = 'gave_up'
     and last_rule in ('image fetch error', 'image host down', 'server error', 'expired', 'canceled', 'soft failure');
  get diagnostics v_n = row_count;
  raise notice 'retry_soft_failures: % photo(s) back in the work list', v_n;
end
$retry$;
do $chk$
begin
  if exists (select 1 from public.photo_ai_queue
              where status = 'gave_up'
                and last_rule in ('image fetch error', 'image host down', 'server error', 'expired', 'canceled', 'soft failure')) then
    raise exception 'a photo given up after soft failures is still given up';
  end if;
  raise notice 'retry_soft_failures checks passed';
end
$chk$;
select source, count(*) as photos_waiting from public.photo_ai_work group by 1 order by 1;
