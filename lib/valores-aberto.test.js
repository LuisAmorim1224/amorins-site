import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mensagemValoresAberto, textoDosValores, totalEmAberto, valoresDoTexto, vencido } from './valores-aberto.js'

test('lê uma linha por guia, com e sem vencimento', () => {
  const { itens, erros } = valoresDoTexto('11/2026 359,31 18/12/2026\n4/2026; R$ 299,88; vence em 20/05/2026; DAE abril\n\nlixo')
  assert.deepEqual(erros, ['lixo'])
  assert.equal(itens.length, 2)
  assert.deepEqual(itens[0], { competencia: '2026-04', valor: 299.88, vencimento: '2026-05-20', descricao: 'DAE abril' })
  assert.equal(itens[1].descricao, 'DAE eSocial (INSS e FGTS)')
  assert.equal(valoresDoTexto('09/2026 1.309,30').itens[0].valor, 1309.3)
})

test('texto volta no mesmo formato e soma o total', () => {
  const { itens } = valoresDoTexto('04/2026 299,88 20/05/2026\n09/2026 309,30')
  assert.equal(valoresDoTexto(textoDosValores(itens)).itens.length, 2)
  assert.deepEqual(valoresDoTexto(textoDosValores(itens)).itens, itens)
  assert.equal(totalEmAberto(itens), 609.18)
})

test('mensagem lista os meses e o total', () => {
  const { itens } = valoresDoTexto('04/2026 299,88 20/05/2026\n11/2026 359,31 18/12/2026')
  assert.ok(vencido(itens[0], '2026-12-07'))
  assert.ok(!vencido(itens[1], '2026-12-07'))
  const m = mensagemValoresAberto({ nome: 'Mario Sergio', itens, hoje: '2026-12-07' })
  assert.ok(m.startsWith('Olá, Mario!'))
  assert.match(m, /04\/2026: R\$\s299,88 \(venceu em 20\/05\/2026\)/)
  assert.match(m, /11\/2026: R\$\s359,31 \(vence em 18\/12\/2026\)/)
  assert.match(m, /Total: R\$\s659,19/)
})
