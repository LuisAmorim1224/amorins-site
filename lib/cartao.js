// Simulação do parcelamento no cartão com o custo repassado ao cliente.
import { CARTAO } from './precos-regularizacao.js'

const centavos = (v) => Math.ceil(v * 100 - 1e-6) / 100

/**
 * Quanto o cliente paga no cartão para o escritório receber `valor` líquido.
 * Custo do cartão = taxa percentual + taxa fixa (+ antecipação, se ligada).
 * @returns { parcelas, total, parcela }
 */
export function precoNoCartao(valor, parcelas, config = CARTAO) {
  let custo = config.taxaPercentual(parcelas) / 100
  // Antecipação: cada parcela fica, em média, (n + 1) / 2 meses adiantada.
  if (config.antecipar) custo += ((config.antecipacaoAoMes / 100) * (parcelas + 1)) / 2
  const total = centavos((valor + config.taxaFixa) / (1 - custo))
  return { parcelas, total, parcela: centavos(total / parcelas) }
}

// Opções de parcelamento para um orçamento (respeita parcela mínima e máximo de parcelas).
export function opcoesCartao(valor, config = CARTAO) {
  const opcoes = []
  for (let n = 1; n <= config.maxParcelas; n++) {
    const o = precoNoCartao(valor, n, config)
    if (n > 1 && o.parcela < config.parcelaMinima) break
    opcoes.push(o)
  }
  return opcoes
}

// Honorários mensais: cartão a partir de quantas mensalidades vencidas (Luis, 10/12: a partir de 1).
export const MENSALIDADES_VENCIDAS_PARA_CARTAO = 1
// Mensalidades vencidas no cartão: no máximo 6x (Luis, 10/12). Regularização segue até 12x.
export const CARTAO_HONORARIOS = { ...CARTAO, maxParcelas: 6 }

/** @returns as cobranças vencidas se o cliente pode fazer acordo no cartão, senão [] */
export function vencidasParaCartao(cobrancas) {
  const vencidas = (cobrancas || []).filter((c) => c.status === 'OVERDUE')
  return vencidas.length >= MENSALIDADES_VENCIDAS_PARA_CARTAO ? vencidas : []
}
