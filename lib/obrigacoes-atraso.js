// Estimativa das obrigações acessórias que podem estar em atraso, só com os dados públicos
// da Receita (situação, MEI/Simples e datas). É uma ESTIMATIVA: o que foi entregue de verdade
// só aparece no relatório de situação fiscal do e-CAC, no diagnóstico completo.

import {
  ANOS_ESTIMATIVA, DESCONTOS_PACOTE, PRECO_MINIMO, PRECO_MINIMO_MEI, PRECO_MINIMO_SIMPLES, PRECOS_MEI, PRECOS_OBRIGACOES,
  PRECOS_SIMPLES,
} from './precos-regularizacao.js'

// Mês como número contínuo: ano * 12 + (mês - 1).
const mesDe = (ano, mes) => ano * 12 + (mes - 1)
const anoDo = (m) => Math.floor(m / 12)
const nomeMes = (m) => `${String((m % 12) + 1).padStart(2, '0')}/${anoDo(m)}`

function lerData(texto) {
  const r = String(texto || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return r ? { ano: +r[1], mes: +r[2], dia: +r[3] } : null
}
const ultimoDia = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate()

// Último mês dentro do regime, a partir da data de exclusão. Exclusão no último dia do mês
// (ex.: 31/12/2023) fecha aquele mês inteiro; no meio do mês, o regime acaba no mês anterior.
function ultimoMesDoRegime(exclusao) {
  const d = lerData(exclusao)
  if (!d) return null
  const m = mesDe(d.ano, d.mes)
  return d.dia === ultimoDia(d.ano, d.mes) ? m : m - 1
}

function primeiroMes(texto) {
  const d = lerData(texto)
  return d ? mesDe(d.ano, d.mes) : null
}

// Prazo de cada obrigação: [meses depois da competência (ou de dezembro, nas anuais), dia].
const PRAZOS = {
  'dasn-simei': [5, 31], // 31/05 do ano seguinte
  defis: [3, 31], // 31/03 do ano seguinte
  ecd: [6, 30], // fim de junho do ano seguinte
  ecf: [7, 31], // fim de julho do ano seguinte
  'pgdas-d': [1, 20], // dia 20 do mês seguinte
  'dctfweb-reinf': [1, 15], // dia 15 do mês seguinte
  'efd-contribuicoes': [2, 14], // 10º dia útil do segundo mês seguinte (aprox.)
}
const ANUAIS = ['dasn-simei', 'defis', 'ecf', 'ecd']

function venceu(codigo, competencia, hoje) {
  const [meses, dia] = PRAZOS[codigo]
  // Nas anuais a competência é o ano: conta a partir de dezembro dele.
  const base = ANUAIS.includes(codigo) ? mesDe(competencia, 12) : competencia
  const mesPrazo = base + meses
  const hojeMes = mesDe(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1)
  return mesPrazo < hojeMes || (mesPrazo === hojeMes && dia < hoje.getUTCDate())
}

/**
 * Em que regime a empresa estava em cada mês, pelos dados públicos.
 * @returns função (mes) => 'mei' | 'simples' | 'presumido' | null (antes da abertura)
 */
export function linhaDoTempo(d) {
  const abertura = primeiroMes(d.data_inicio_atividade)
  const inicioMei = primeiroMes(d.data_opcao_pelo_mei) ?? (d.opcao_pelo_mei === true ? abertura : null)
  const fimMei = d.opcao_pelo_mei === true ? Infinity : ultimoMesDoRegime(d.data_exclusao_do_mei)
  const inicioSimples = primeiroMes(d.data_opcao_pelo_simples) ?? (d.opcao_pelo_simples === true ? abertura : null)
  const fimSimples = d.opcao_pelo_simples === true ? Infinity : ultimoMesDoRegime(d.data_exclusao_do_simples)

  return (m) => {
    if (abertura == null || m < abertura) return null
    if (inicioMei != null && fimMei != null && m >= inicioMei && m <= fimMei) return 'mei'
    if (inicioSimples != null && fimSimples != null && m >= inicioSimples && m <= fimSimples) return 'simples'
    return 'presumido'
  }
}

// Quando faz sentido mostrar a estimativa: CNPJ inapto/suspenso ou com omissão de declarações.
export function precisaEstimativa(d) {
  const situacao = String(d.descricao_situacao_cadastral || '').toUpperCase()
  if (['BAIXADA', 'NULA'].includes(situacao)) return false
  return ['INAPTA', 'SUSPENSA'].includes(situacao) || /omiss/i.test(d.descricao_motivo_situacao_cadastral || '')
}

const OBRIGACOES_POR_REGIME = {
  mei: { mensais: [], anuais: ['dasn-simei'] },
  simples: { mensais: ['pgdas-d'], anuais: ['defis'] },
  presumido: { mensais: ['dctfweb-reinf', 'efd-contribuicoes'], anuais: ['ecf', 'ecd'] },
}
const ORDEM = ['dasn-simei', 'pgdas-d', 'defis', 'dctfweb-reinf', 'efd-contribuicoes', 'ecf', 'ecd']

function periodoTexto(codigo, competencias) {
  const primeiro = competencias[0]
  const ultimo = competencias[competencias.length - 1]
  if (ANUAIS.includes(codigo)) return primeiro === ultimo ? `${primeiro}` : `${primeiro} a ${ultimo}`
  return primeiro === ultimo ? nomeMes(primeiro) : `${nomeMes(primeiro)} a ${nomeMes(ultimo)}`
}

const reais = (v) => Math.round(v * 100) / 100

/**
 * Conta as obrigações que já venceram nos últimos ANOS_ESTIMATIVA anos e monta o orçamento.
 * @param d resposta da BrasilAPI
 * @param hoje data de referência (para teste)
 * @returns null se não se aplica, ou { desde, itens[], subtotal, desconto, percentualDesconto, total,
 *   minimoAplicado, estadual }
 */
export function estimarObrigacoes(d, hoje = new Date()) {
  if (!precisaEstimativa(d)) return null
  const regime = linhaDoTempo(d)
  const anoInicio = hoje.getUTCFullYear() - ANOS_ESTIMATIVA
  const inicio = mesDe(anoInicio, 1)
  const fim = mesDe(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1)

  const encontradas = {} // codigo -> competências (meses ou anos), em ordem
  const anotar = (codigo, competencia) => {
    if (!venceu(codigo, competencia, hoje)) return
    const lista = (encontradas[codigo] ||= [])
    if (!lista.includes(competencia)) lista.push(competencia)
  }

  for (let m = inicio; m <= fim; m++) {
    const r = regime(m)
    if (!r) continue
    for (const codigo of OBRIGACOES_POR_REGIME[r].mensais) anotar(codigo, m)
    for (const codigo of OBRIGACOES_POR_REGIME[r].anuais) anotar(codigo, anoDo(m))
  }

  const itens = ORDEM.filter((c) => encontradas[c]?.length).map((codigo) => {
    const { nome, unidade, preco } = PRECOS_OBRIGACOES[codigo]
    const competencias = encontradas[codigo]
    return {
      codigo,
      nome,
      unidade,
      quantidade: competencias.length,
      periodo: periodoTexto(codigo, competencias),
      precoUnitario: preco,
      valor: reais(preco * competencias.length),
    }
  })
  if (!itens.length) return null

  const orcamento = fecharOrcamento(itens, PRECO_MINIMO)

  // Comércio e indústria fora do Simples costumam ter obrigações de ICMS no estado (ex.: EFD ICMS/IPI).
  const divisao = Math.floor(Number(d.cnae_fiscal || 0) / 100000)
  const comercioOuIndustria = (divisao >= 10 && divisao <= 33) || (divisao >= 45 && divisao <= 47)
  const passouPeloPresumido = itens.some((i) => ['dctfweb-reinf', 'efd-contribuicoes', 'ecf', 'ecd'].includes(i.codigo))

  return { desde: anoInicio, ...orcamento, estadual: comercioOuIndustria && passouPeloPresumido }
}

// Subtotal, desconto do pacote e preço mínimo.
function fecharOrcamento(itens, minimo) {
  const subtotal = reais(itens.reduce((t, i) => t + i.valor, 0))
  const faixa = [...DESCONTOS_PACOTE].sort((a, b) => b.aPartirDe - a.aPartirDe).find((f) => subtotal >= f.aPartirDe)
  const percentualDesconto = faixa?.percentual || 0
  const desconto = reais((subtotal * percentualDesconto) / 100)
  const minimoAplicado = subtotal - desconto < minimo
  return {
    itens,
    quantidadeTotal: itens.reduce((t, i) => t + i.quantidade, 0),
    subtotal,
    percentualDesconto,
    desconto: minimoAplicado ? 0 : desconto,
    total: minimoAplicado ? minimo : reais(subtotal - desconto),
    minimoAplicado,
  }
}

/**
 * Triagem da consulta pelo regime e pela situação:
 *  - 'mei': ainda é MEI. O contador vê tudo só com o CNPJ (sem procuração) e o orçamento sai na hora.
 *  - 'simples': ATIVO no Simples. Cliente informa o que está atrasado (calculadora) ou pede para
 *    conferirmos com procuração.
 *  - 'estimativa': inapto/suspenso ou com omissão (fora do MEI). Orçamento automático por estimativa;
 *    a procuração confirma.
 *  - 'presumido': ATIVO e fora do Simples. Sem como estimar: procuração e orçamento depois.
 *  - null: baixada, nula etc.
 */
export function triagem(d) {
  const situacao = String(d.descricao_situacao_cadastral || '').toUpperCase()
  if (['BAIXADA', 'NULA'].includes(situacao)) return null
  if (d.opcao_pelo_mei === true) return 'mei'
  if (precisaEstimativa(d)) return 'estimativa'
  if (situacao !== 'ATIVA') return null
  return d.opcao_pelo_simples === true ? 'simples' : 'presumido'
}

// Limites da calculadora: 5 anos para trás.
export const LIMITES_CALCULADORA = { 'pgdas-d': 60, defis: 5, 'dasn-simei': 5, 'das-atraso': 1 }

/**
 * Orçamento da calculadora com as quantidades que o cliente informou.
 * @param tipo 'mei' | 'simples'
 * @param quantidades { 'pgdas-d', defis, 'dasn-simei', 'das-atraso' }
 * @param inapto MEI inapto paga o mínimo da regularização completa
 * @returns null se nada foi informado
 */
export function orcamentoCalculadora(tipo, quantidades, { inapto = false } = {}) {
  const tabela = tipo === 'mei' ? PRECOS_MEI : PRECOS_SIMPLES
  const minimo = tipo === 'mei' ? (inapto ? PRECO_MINIMO : PRECO_MINIMO_MEI) : PRECO_MINIMO_SIMPLES
  const itens = Object.keys(tabela)
    .map((codigo) => {
      const n = Math.min(Math.max(Math.floor(Number(quantidades?.[codigo]) || 0), 0), LIMITES_CALCULADORA[codigo])
      if (!n) return null
      const { nome, unidade, preco } = tabela[codigo]
      return { codigo, nome, unidade, quantidade: n, precoUnitario: preco, valor: reais(preco * n) }
    })
    .filter(Boolean)
  return itens.length ? fecharOrcamento(itens, minimo) : null
}

export const formatarReais = (v) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })
