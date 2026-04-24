create table if not exists public.questionnaire_responses (
  player text primary key,
  completed boolean not null default false,
  submitted_at timestamptz,
  answers jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);
