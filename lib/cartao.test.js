import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARTAO_HONORARIOS, opcoesCartao, precoNoCartao, vencidasParaCartao } from './cartao.js'
import { CARTAO } from './precos-regularizacao.js'

test('repassa a taxa do cartão: o escritório recebe o valor cheio', () => {
  const semAntecipar = { ...CARTAO, antecipar: false }
  for (const n of [1, 3, 12]) {
    const { total } = precoNoCartao(600, n, semAntecipar)
    const liquido = total * (1 - CARTAO.taxaPercentual(n) / 100) - CARTAO.taxaFixa
    assert.ok(liquido >= 600 && liquido < 600.05, `${n}x: líquido ${liquido}`)
  }
  assert.equal(precoNoCartao(600, 1, semAntecipar).total, 619)
})

test('antecipação ligada aumenta o custo repassado', () => {
  const sem = precoNoCartao(1000, 6, { ...CARTAO, antecipar: false }).total
  const com = precoNoCartao(1000, 6, { ...CARTAO, antecipar: true }).total
  assert.ok(com > sem)
})

test('não oferece parcela abaixo da mínima', () => {
  const op = opcoesCartao(150)
  assert.equal(op.at(-1).parcelas, 3) // 4x daria menos de R$ 50
  assert.equal(opcoesCartao(2900).length, 12)
})

test('honorários: cartão a partir de uma mensalidade vencida', () => {
  const c = (status) => ({ status, value: 500 })
  assert.deepEqual(vencidasParaCartao([c('PENDING'), c('RECEIVED')]), [])
  assert.equal(vencidasParaCartao([c('OVERDUE'), c('OVERDUE'), c('PENDING')]).length, 2)
})

test('mensalidades vencidas: no máximo 6x', () => {
  assert.equal(opcoesCartao(5000, CARTAO_HONORARIOS).length, 6)
})
