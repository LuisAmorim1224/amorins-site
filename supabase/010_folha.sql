-- Folha de pagamento pelo eSocial (webservice gratuito), com o mesmo certificado A1 da nota fiscal.
-- Rode uma vez no Supabase: SQL Editor > New query > colar > Run.

-- Ambiente de envio da folha de cada cliente. Começa em teste (produção restrita).
alter table public.clientes
  add column if not exists esocial_ativo boolean not null default false,
  add column if not exists esocial_ambiente text not null default 'homologacao'
    check (esocial_ambiente in ('homologacao', 'producao'));

-- Uma folha por cliente e período (AAAA-MM; AAAA = 13º salário).
create table if not exists public.folhas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  per_apur text not null check (per_apur ~ '^\d{4}(-\d{2})?$'),
  ambiente text not null default 'homologacao' check (ambiente in ('homologacao', 'producao')),
  status text not null default 'rascunho'
    check (status in ('rascunho', 'enviada', 'fechando', 'fechada', 'erro')),
  base jsonb not null default '{}'::jsonb,         -- empregador e modelo do S-1299
  trabalhadores jsonb not null default '[]'::jsonb, -- S-1200: modelo, rubricas e valores
  pagamentos jsonb not null default '[]'::jsonb,    -- S-1210: datas, período de referência, líquido
  avisos jsonb not null default '[]'::jsonb,
  lotes jsonb not null default '[]'::jsonb,         -- protocolos e retorno de cada lote enviado
  erro text,
  aprovado_por text,
  aprovado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, per_apur)
);
alter table public.folhas enable row level security; -- só o servidor (service role) lê e grava
