import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diagnosticoPublico, mensagemDiagnostico, resumoDiagnostico, validarConsulta } from './consulta-cnpj.js'

// Todos os dados abaixo são fictícios.
const VALIDO = { nome: 'Maria Souza', whatsapp: '(71) 98888-7777', email: 'Maria@Email.com', cnpj: '11.222.333/0001-81', autorizo: 'on' }

test('aceita a consulta e normaliza os dados', () => {
  const { registro } = validarConsulta(VALIDO)
  assert.deepEqual(registro, { nome: 'Maria Souza', whatsapp: '5571988887777', email: 'maria@email.com', cnpj: '11222333000181' })
})

test('recusa dados faltando ou errados', () => {
  assert.match(validarConsulta({ ...VALIDO, cnpj: '11222333000182' }).erro, /CNPJ/)
  assert.match(validarConsulta({ ...VALIDO, nome: '' }).erro, /nome/)
  assert.match(validarConsulta({ ...VALIDO, whatsapp: '9999' }).erro, /WhatsApp/)
  assert.match(validarConsulta({ ...VALIDO, email: 'maria' }).erro, /e-mail/)
  assert.match(validarConsulta({ ...VALIDO, autorizo: undefined }).erro, /autorização/)
})

test('robô que preenche o campo escondido é descartado', () => {
  assert.deepEqual(validarConsulta({ ...VALIDO, site: 'http://spam' }), { robo: true })
})

test('empresa ativa e no Simples não tem alertas', () => {
  const r = diagnosticoPublico({
    cnpj: '11222333000181', razao_social: 'PADARIA PAO BOM LTDA', descricao_situacao_cadastral: 'ATIVA',
    opcao_pelo_simples: true, opcao_pelo_mei: false, data_inicio_atividade: '2019-05-02', municipio: 'SALVADOR', uf: 'BA',
  })
  assert.equal(r.ok, true)
  assert.equal(r.regime, 'Simples Nacional')
  assert.equal(r.abertura, '02/05/2019')
  assert.equal(r.municipio, 'SALVADOR/BA')
  assert.equal(r.cnpj, '11.222.333/0001-81')
})

test('CNPJ inapto e excluído do Simples gera alertas', () => {
  const r = diagnosticoPublico({
    cnpj: '11222333000181', descricao_situacao_cadastral: 'INAPTA', data_situacao_cadastral: '2023-08-10',
    descricao_motivo_situacao_cadastral: 'OMISSAO DE DECLARACOES', opcao_pelo_simples: false,
    data_exclusao_do_simples: '2024-01-01', opcao_pelo_mei: false, data_exclusao_do_mei: '2022-12-31',
  })
  assert.equal(r.ok, false)
  assert.equal(r.regime, 'Fora do Simples Nacional')
  assert.equal(r.alertas[0].nivel, 'grave')
  assert.match(r.alertas[0].texto, /INAPTA desde 10\/08\/2023.*omissao de declaracoes/)
  assert.match(r.alertas[1].texto, /MEI em 31\/12\/2022/)
  assert.match(r.alertas[2].texto, /Simples Nacional em 01\/01\/2024/)
  assert.equal(resumoDiagnostico(r), 'INAPTA · Fora do Simples Nacional · 3 alerta(s) · triagem estimativa')
})

test('mensagem do WhatsApp leva o CNPJ e a razão social', () => {
  assert.equal(
    mensagemDiagnostico({ cnpj: '11.222.333/0001-81', razaoSocial: 'PADARIA PAO BOM LTDA' }),
    'Olá! Fiz a consulta do CNPJ 11.222.333/0001-81 (PADARIA PAO BOM LTDA) no site e quero o diagnóstico completo das pendências.'
  )
})
