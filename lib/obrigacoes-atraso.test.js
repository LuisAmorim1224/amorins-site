import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estimarObrigacoes } from './obrigacoes-atraso.js'

const HOJE = new Date(Date.UTC(2026, 11, 10)) // 10/12/2026

// Ex-MEI desde 2012, inapto por omissão, excluído do MEI e do Simples em 31/12/2023 (dados fictícios).
const EX_MEI = {
  descricao_situacao_cadastral: 'INAPTA', descricao_motivo_situacao_cadastral: 'OMISSAO DE DECLARACOES',
  data_inicio_atividade: '2012-07-21', cnae_fiscal: 4781400,
  opcao_pelo_mei: false, data_opcao_pelo_mei: '2012-07-21', data_exclusao_do_mei: '2023-12-31',
  opcao_pelo_simples: false, data_opcao_pelo_simples: '2012-07-21', data_exclusao_do_simples: '2023-12-31',
}

test('ex-MEI excluído em 31/12/2023: DASN até 2023 e Lucro Presumido a partir de 2024', () => {
  const e = estimarObrigacoes(EX_MEI, HOJE)
  const q = Object.fromEntries(e.itens.map((i) => [i.codigo, i]))
  assert.equal(e.desde, 2021)
  assert.equal(q['dasn-simei'].quantidade, 3)
  assert.equal(q['dasn-simei'].periodo, '2021 a 2023')
  assert.equal(q['dctfweb-reinf'].quantidade, 34) // 01/2024 a 10/2026
  assert.equal(q['dctfweb-reinf'].periodo, '01/2024 a 10/2026')
  assert.equal(q['efd-contribuicoes'].quantidade, 33) // 01/2024 a 09/2026
  assert.equal(q.ecf.quantidade, 2)
  assert.equal(q.ecd.quantidade, 2)
  assert.equal(q['pgdas-d'], undefined)
  assert.equal(e.subtotal, 3625)
  assert.equal(e.percentualDesconto, 20)
  assert.equal(e.total, 2900)
  assert.equal(e.estadual, true)
})

test('MEI inapto ainda enquadrado: só DASN e preço mínimo', () => {
  const e = estimarObrigacoes({
    descricao_situacao_cadastral: 'INAPTA', data_inicio_atividade: '2022-03-01',
    opcao_pelo_mei: true, data_opcao_pelo_mei: '2022-03-01', opcao_pelo_simples: true, data_opcao_pelo_simples: '2022-03-01',
  }, HOJE)
  assert.deepEqual(e.itens.map((i) => [i.codigo, i.quantidade]), [['dasn-simei', 4]]) // 2022 a 2025
  assert.equal(e.minimoAplicado, true)
  assert.equal(e.total, 600)
})

test('Simples (não MEI) excluído no meio do mês: PGDAS-D até o mês anterior', () => {
  const e = estimarObrigacoes({
    descricao_situacao_cadastral: 'SUSPENSA', data_inicio_atividade: '2025-01-10',
    opcao_pelo_mei: false, opcao_pelo_simples: false, data_opcao_pelo_simples: '2025-01-10', data_exclusao_do_simples: '2026-07-15',
  }, HOJE)
  const q = Object.fromEntries(e.itens.map((i) => [i.codigo, i.quantidade]))
  assert.equal(q['pgdas-d'], 18) // 01/2025 a 06/2026
  assert.equal(q.defis, 1) // 2025
  assert.equal(q['dctfweb-reinf'], 4) // 07/2026 a 10/2026
  assert.equal(q.ecf, undefined) // 2026 ainda não venceu
})

test('empresa ativa ou baixada não recebe estimativa', () => {
  assert.equal(estimarObrigacoes({ ...EX_MEI, descricao_situacao_cadastral: 'ATIVA', descricao_motivo_situacao_cadastral: 'SEM MOTIVO' }, HOJE), null)
  assert.equal(estimarObrigacoes({ ...EX_MEI, descricao_situacao_cadastral: 'BAIXADA' }, HOJE), null)
})

test('CNPJ ativo no Simples: calculadora com tabela menor e mínimo de R$ 150', async () => {
  const { orcamentoSimples, tipoCalculadora } = await import('./obrigacoes-atraso.js')
  assert.equal(tipoCalculadora({ descricao_situacao_cadastral: 'ATIVA', opcao_pelo_simples: true, opcao_pelo_mei: false }), 'simples')
  assert.equal(tipoCalculadora({ descricao_situacao_cadastral: 'ATIVA', opcao_pelo_simples: true, opcao_pelo_mei: true }), 'mei')
  assert.equal(tipoCalculadora({ descricao_situacao_cadastral: 'INAPTA', opcao_pelo_simples: true }), null)
  assert.equal(tipoCalculadora({ descricao_situacao_cadastral: 'ATIVA', opcao_pelo_simples: false }), null)

  assert.equal(orcamentoSimples({}), null)
  const pouco = orcamentoSimples({ 'pgdas-d': 3 })
  assert.equal(pouco.subtotal, 90)
  assert.equal(pouco.total, 150)
  assert.equal(pouco.minimoAplicado, true)
  const ano = orcamentoSimples({ 'pgdas-d': '12', defis: 1 })
  assert.equal(ano.total, 420) // 12 x 30 + 60
  assert.equal(orcamentoSimples({ 'pgdas-d': 999 }).itens[0].quantidade, 60)
})
