-- Email sign-ups send a username in the metadata; OAuth sign-ups (Google, GitHub) do not.
-- Without one, the profile insert would violate profiles.username NOT NULL/CHECK and the
-- sign-up would fail, so OAuth users get a username derived from their provider data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
  base_username text;
  candidate text;
  suffix integer := 1;
begin
  -- Email sign-up: keep the current behavior (a taken username fails the sign-up).
  if requested_username is not null then
    insert into public.profiles (id, username) values (new.id, requested_username);
    return new;
  end if;

  -- OAuth sign-up: GitHub handle, then Google full name. Never the email, since the
  -- username is public on the leaderboard.
  base_username := coalesce(
    new.raw_user_meta_data ->> 'user_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    ''
  );

  -- Fit profiles_username_format (^[A-Za-z0-9_]{3,20}$): common accents to ASCII,
  -- whitespace/dots/hyphens to "_", drop anything else, collapse and trim "_".
  base_username := translate(
    base_username,
    'áàäâãåéèëêíìïîóòöôõúùüûñçÁÀÄÂÃÅÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇ',
    'aaaaaaeeeeiiiiooooouuuuncAAAAAAEEEEIIIIOOOOOUUUUNC'
  );
  base_username := regexp_replace(base_username, '[[:space:].-]+', '_', 'g');
  base_username := regexp_replace(base_username, '[^A-Za-z0-9_]', '', 'g');
  base_username := regexp_replace(base_username, '_+', '_', 'g');
  base_username := rtrim(left(btrim(base_username, '_'), 20), '_');
  if length(base_username) < 3 then
    base_username := 'player';
  end if;

  -- The unique index on lower(username) decides collisions, so concurrent sign-ups with
  -- the same base retry with the next suffix instead of racing a prior existence check.
  candidate := base_username;
  loop
    begin
      insert into public.profiles (id, username) values (new.id, candidate);
      return new;
    exception when unique_violation then
      suffix := suffix + 1;
      candidate := rtrim(left(base_username, 20 - length('_' || suffix)), '_') || '_' || suffix;
    end;
  end loop;
end;
$$;

-- The function only needs to run as a trigger; it must not be callable through the Data API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
