-- Выполните в Supabase SQL Editor (Dashboard → SQL).
-- Таблица профилей и политики RLS для строки на пользователя.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  updated_at timestamptz default now(),
  budget_rent integer not null default 0,
  budget_groceries integer not null default 0,
  budget_transport integer not null default 0,
  budget_entertainment integer not null default 0,
  visa_type text not null default 'tourist',
  visa_entry_date text
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- Автоматически создавать пустую строку профиля при регистрации
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
