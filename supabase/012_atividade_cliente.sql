-- Correção manual da classificação do cliente (serviço, comércio ou misto) feita no /admin.
-- Vazio = o site classifica sozinho pelos CNAEs (lib/atividade.js).
-- Rode uma vez no Supabase depois do 011: SQL Editor > New query > colar > Run.
alter table public.clientes
  add column if not exists atividade_manual text
    check (atividade_manual in ('servico', 'comercio', 'misto'));
