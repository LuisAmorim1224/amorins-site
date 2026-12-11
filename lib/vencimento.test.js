import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diaDeVencimento, hojeNaBahia, proximoVencimento } from './vencimento.js'

test('vence ainda este mês quando o dia não passou', () => {
  assert.equal(proximoVencimento(5, { ano: 2026, mes: 10, dia: 2 }), '2026-10-05')
})

test('vence no mês seguinte quando o dia já passou ou é hoje', () => {
  assert.equal(proximoVencimento(5, { ano: 2026, mes: 10, dia: 27 }), '2026-11-05')
  assert.equal(proximoVencimento(5, { ano: 2026, mes: 10, dia: 5 }), '2026-11-05')
})

test('vira o ano em dezembro', () => {
  assert.equal(proximoVencimento(5, { ano: 2026, mes: 12, dia: 20 }), '2027-01-05')
})

test('usa o fuso da Bahia', () => {
  // 01:00 UTC do dia 1 ainda é dia 31 à noite em Salvador (UTC-3).
  assert.deepEqual(hojeNaBahia(new Date('2026-11-01T01:00:00Z')), { ano: 2026, mes: 10, dia: 31 })
})

test('o vencimento padrão é dia 5', async () => {
  const { DIA_VENCIMENTO } = await import('./vencimento.js')
  assert.equal(DIA_VENCIMENTO, 5)
  assert.equal(proximoVencimento(DIA_VENCIMENTO, { ano: 2026, mes: 11, dia: 7 }), '2026-12-05')
})

test('aceita qualquer dia de 1 a 28', () => {
  assert.equal(diaDeVencimento('10'), 10)
  assert.equal(diaDeVencimento(' 1 '), 1)
  assert.equal(diaDeVencimento('28'), 28)
  assert.equal(proximoVencimento(15, { ano: 2026, mes: 12, dia: 6 }), '2026-12-15')
})

test('recusa dia fora de 1 a 28', () => {
  for (const v of ['0', '29', '31', '', 'abc', '5,5', null]) assert.equal(diaDeVencimento(v), null)
})

test('parcela em aberto muda de dia no mesmo mês', async () => {
  const { novoVencimentoEmAberto } = await import('./vencimento.js')
  const hoje = { ano: 2026, mes: 12, dia: 11 }
  assert.equal(novoVencimentoEmAberto('2027-01-05', 20, hoje), '2027-01-20')
  assert.equal(novoVencimentoEmAberto('2027-01-20', 5, hoje), '2027-01-05')
  assert.equal(novoVencimentoEmAberto('2026-12-15', 20, hoje), '2026-12-20')
  // dia novo já passou neste mês: vence hoje, não pula para o mês da próxima parcela
  assert.equal(novoVencimentoEmAberto('2026-12-15', 10, hoje), '2026-12-11')
})

test('assinatura mantém o mês da próxima cobrança e troca o dia', async () => {
  const { novaDataDaAssinatura } = await import('./vencimento.js')
  const hoje = { ano: 2026, mes: 12, dia: 11 }
  assert.equal(novaDataDaAssinatura('2027-02-05', 20, hoje), '2027-02-20')
  assert.equal(novaDataDaAssinatura('2026-12-15', 10, hoje), '2027-01-10')
  assert.equal(novaDataDaAssinatura('2026-12-15', 11, hoje), '2027-01-11')
  assert.equal(novaDataDaAssinatura('2026-12-15', 20, hoje), '2026-12-20')
  assert.equal(novaDataDaAssinatura(null, 20, hoje), '2026-12-20')
})
