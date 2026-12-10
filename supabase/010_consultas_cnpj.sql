-- Consultas de CNPJ feitas pelo site (contatos para o diagnóstico de regularização).
-- Rode uma vez no Supabase depois do 009: SQL Editor > New query > colar > Run.

create table if not exists public.consultas_cnpj (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 80),
  whatsapp text not null check (whatsapp ~ '^55\d{10,11}$'),
  email text not null check (char_length(email) <= 120),
  cnpj text not null check (cnpj ~ '^\d{14}$'),
  razao_social text,
  resumo text,            -- ex.: "INAPTA · Fora do Simples Nacional · 2 alerta(s)"
  atendido boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists consultas_cnpj_recentes on public.consultas_cnpj (criado_em desc);
create index if not exists consultas_cnpj_whatsapp on public.consultas_cnpj (whatsapp, criado_em desc);
create index if not exists consultas_cnpj_cnpj on public.consultas_cnpj (cnpj, criado_em desc);

-- Sem políticas: só o servidor (service role) lê e grava. O formulário passa pelo servidor.
alter table public.consultas_cnpj enable row level security;
