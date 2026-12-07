import { test } from 'node:test'
import assert from 'node:assert/strict'
import { termoDeAutorizacao } from './integra-termo.js'

test('termo de autorização com contratante e autor', () => {
  const xml = termoDeAutorizacao({
    contratante: { numero: '12345678000199', nome: 'ESCRITORIO & CIA' },
    autor: { numero: '98765432000188', nome: 'EMPRESA "X"' },
    hoje: new Date('2026-12-07T12:00:00Z'),
  })
  assert.match(xml, /^<termoDeAutorizacao><dados><sistema id="API Integra Contador" \/>/)
  assert.match(xml, /<dataAssinatura data="20261207" \/><vigencia data="20271231" \/>/)
  assert.match(xml, /<destinatario numero="12345678000199" nome="ESCRITORIO &amp; CIA" tipo="PJ" papel="contratante" \/>/)
  assert.match(xml, /<assinadoPor numero="98765432000188" nome="EMPRESA &quot;X&quot;" tipo="PJ" papel="autor pedido de dados" \/>/)
})
