import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gerarHolerite, linhasDoHolerite, mensagemHolerite, nomeArquivoHolerite, nomesDoTexto, textoDosEmpregados } from './holerite.js'

const itens = [
  { codRubr: 'eSocial1000', vrRubr: 1621, qtdRubr: '30', rubrica: { tpRubr: '1', dscRubr: 'Salário' } },
  { codRubr: 'eSocial5180', vrRubr: 121.57, rubrica: { tpRubr: '2', dscRubr: 'INSS' } },
  { codRubr: 'X9', vrRubr: 50, rubrica: { tpRubr: '3', dscRubr: 'Informativa' } },
]

test('holerite mostra proventos e descontos e esconde rubrica informativa', () => {
  const l = linhasDoHolerite(itens)
  assert.equal(l.length, 2)
  assert.deepEqual([l[0].provento, l[0].desconto, l[1].provento, l[1].desconto], [1621, null, null, 121.57])
})

test('gera um PDF', async () => {
  const pdf = await gerarHolerite({
    empregador: { nome: 'Empresa Exemplo', cnpj: '12345678000199' },
    empregado: { nome: 'Fulano', cpf: '12345678909' },
    perApur: '2026-11',
    demonstrativo: { matricula: '1', itens, resumo: { baseInss: 1621, baseFgts: 1621, fgts: 129.68 } },
  })
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
})

test('lê nomes junto com os CPFs e monta o texto de volta', () => {
  const nomes = nomesDoTexto('Fulano de Tal - 123.456.789-09; 98765432100')
  assert.deepEqual(nomes, { 12345678909: 'Fulano de Tal' })
  assert.equal(textoDosEmpregados(['12345678909', '98765432100'], nomes), 'Fulano de Tal - 123.456.789-09; 987.654.321-00')
})

test('nome do arquivo e mensagem', () => {
  assert.equal(nomeArquivoHolerite('2026-11', 'Fulano de Tal Silva', '1'), '2026-11 Holerite Fulano de.pdf')
  assert.equal(nomeArquivoHolerite('2026-11', '', '12345678909'), '2026-11 Holerite CPF final 8909.pdf')
  assert.match(mensagemHolerite({ nome: 'Mario Sergio', perApur: '2026-11' }), /^Olá, Mario! A folha de novembro\/2026/)
})
