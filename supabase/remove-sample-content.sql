-- Removes the 10 sample articles that seed.sql added, and their ratings.
-- Run ONCE in Supabase > SQL Editor, when your own articles are ready (this cannot be undone).
-- Categories, ad slots, settings and your users are kept.
-- Do not run seed.sql on the live site again (it would bring the samples back).

begin;

delete from public.post_ratings
where post_id in (select id from public.posts where slug in (
  'moon-south-pole', 'how-language-models-work', 'phone-under-20000', 'what-is-quantum-computer',
  'secure-your-phone', 'first-black-hole-image', 'sleep-and-brain', 'startup-funding-stages',
  'ball-tracking-technology', 'big-radio-telescope'
));

delete from public.posts where slug in (
  'moon-south-pole', 'how-language-models-work', 'phone-under-20000', 'what-is-quantum-computer',
  'secure-your-phone', 'first-black-hole-image', 'sleep-and-brain', 'startup-funding-stages',
  'ball-tracking-technology', 'big-radio-telescope'
);

-- The placeholder contact address from seed.sql: blank it so it is never shown.
-- Then set your real address in Admin > Settings.
update public.site_settings set value = '' where key = 'contact_email' and value = 'contact@yourdomain.com';

commit;

-- Check: how many articles are left (your own only)
select count(*) as articles_left from public.posts;
