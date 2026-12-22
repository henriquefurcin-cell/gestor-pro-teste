-- V1.75 (opcional para campos adicionais). Executar uma vez no SQL Editor do projeto existente.
-- Não altera dados anteriores, políticas, privilégios ou registros financeiros.
begin;
alter table public.gestor_fornecedores add column if not exists dados_contato jsonb;
commit;
notify pgrst, 'reload schema';
