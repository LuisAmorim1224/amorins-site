import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inssEmpregado, mapaDeRubricas, nomePeriodo, periodoAnterior, proximoPerRef, resumoDemonstrativo, somarMesesNaData, sugerirValores } from './folha.js'

const RUBRICAS = mapaDeRubricas([
  { codRubr: 'eSocial1000', ideTabRubr: 'S', dscRubr: 'Salário', natRubr: '1000', tpRubr: '1', codIncCP: '11', codIncFGTS: '11' },
  { codRubr: 'eSocial9201', ideTabRubr: 'S', dscRubr: 'INSS', natRubr: '9201', tpRubr: '2', codIncCP: '31', codIncFGTS: '00' },
])

test('INSS 2026 progressivo', () => {
  assert.equal(inssEmpregado(1621, 2026), 121.58)
  // 1621 × 7,5% + (2000 − 1621) × 9%
  assert.equal(inssEmpregado(2000, 2026), 155.69) // 121,575 + 34,11 = 155,685
  // teto
  assert.equal(inssEmpregado(20000, 2026), inssEmpregado(8475.55, 2026))
  assert.throws(() => inssEmpregado(1000, 2030), /2030/)
})

test('períodos', () => {
  assert.equal(periodoAnterior('2026-01'), '2025-12')
  assert.equal(periodoAnterior('2026'), '2025')
  assert.equal(proximoPerRef('2026-12'), '2027-01')
  assert.equal(proximoPerRef('2025'), '2026')
  assert.equal(somarMesesNaData('2026-01-31', 1), '2026-02-28')
  assert.equal(somarMesesNaData('2025-12-20', 12), '2026-12-20')
  assert.equal(nomePeriodo('2026-11'), 'novembro/2026')
  assert.equal(nomePeriodo('2026'), '13º salário 2026')
})

test('resumo: líquido, FGTS 8% e INSS patronal 3% do MEI', () => {
  const r = resumoDemonstrativo(
    [
      { codRubr: 'eSocial1000', ideTabRubr: 'S', vrRubr: 1621 },
      { codRubr: 'eSocial9201', ideTabRubr: 'S', vrRubr: 121.58 },
    ],
    RUBRICAS,
    2026,
  )
  assert.equal(r.liquido, 1499.42)
  assert.equal(r.fgts, 129.68)
  assert.equal(r.cppPatronal, 48.63)
  assert.equal(r.baseInss, 1621)
  assert.deepEqual(r.avisos, [])
})

test('sugestão: salário mínimo de 2025 passa para o de 2026 e o INSS é refeito', () => {
  const { valores, mudancas } = sugerirValores(
    [
      { codRubr: 'eSocial1000', ideTabRubr: 'S', vrRubr: 1518 },
      { codRubr: 'eSocial9201', ideTabRubr: 'S', vrRubr: 113.85 },
    ],
    RUBRICAS,
    2026,
  )
  assert.deepEqual(valores, { eSocial1000: 1621, eSocial9201: 121.58 })
  assert.equal(mudancas.length, 2)
})

test('sugestão: mês sem mudança repete os valores', () => {
  const { valores, mudancas } = sugerirValores(
    [
      { codRubr: 'eSocial1000', ideTabRubr: 'S', vrRubr: 1621 },
      { codRubr: 'eSocial9201', ideTabRubr: 'S', vrRubr: 121.58 },
    ],
    RUBRICAS,
    2026,
  )
  assert.deepEqual(valores, { eSocial1000: 1621, eSocial9201: 121.58 })
  assert.deepEqual(mudancas, [])
})
