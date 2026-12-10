-- Link de pagamento (Asaas) gerado no /admin a partir de uma consulta de CNPJ do site.
-- Rode uma vez no Supabase depois do 010: SQL Editor > New query > colar > Run.
alter table public.consultas_cnpj
  add column if not exists asaas_customer_id text,
  add column if not exists cobranca_id text,
  add column if not exists cobranca_valor numeric(12, 2),   -- valor que o escritório recebe
  add column if not exists cobranca_forma text,             -- 'pix-boleto' ou 'cartao-3x' etc.
  add column if not exists cobranca_url text,
  add column if not exists cobranca_em timestamptz;
