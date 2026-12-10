import 'server-only'
import { criarCobrancaOrcamento, listarCobrancas, removerCobranca } from '@/lib/asaas'
import { CARTAO_HONORARIOS, precoNoCartao, vencidasParaCartao } from '@/lib/cartao'
import { hojeNaBahia } from '@/lib/vencimento'

const PREFIXO = 'Acordo de'

/**
 * Junta as mensalidades vencidas numa cobrança no cartão (parcelada, com a taxa do cartão somada)
 * e apaga as vencidas no Asaas. Se já existe um acordo em aberto, devolve o link dele.
 * Usado pelo /admin e pela Área do Cliente (o próprio cliente escolhe as parcelas).
 * @returns { url, reaproveitado }
 */
export async function gerarAcordoCartao(cliente, parcelas) {
  if (!cliente?.asaas_customer_id) throw new Error('Cliente sem cobrança no Asaas.')
  if (!(parcelas >= 1 && parcelas <= CARTAO_HONORARIOS.maxParcelas)) throw new Error('Escolha o número de parcelas.')
  const cobrancas = await listarCobrancas(cliente.asaas_customer_id)
  const aberto = cobrancas.find((c) => c.status === 'PENDING' && String(c.description || '').startsWith(PREFIXO))
  if (aberto) return { url: aberto.invoiceUrl, reaproveitado: true }

  const vencidas = vencidasParaCartao(cobrancas)
  if (!vencidas.length) throw new Error('Não há mensalidades vencidas para pagar no cartão.')
  const valor = Math.round(vencidas.reduce((t, c) => t + Number(c.value), 0) * 100) / 100
  const { ano, mes, dia } = hojeNaBahia()
  const quantas = vencidas.length === 1 ? '1 mensalidade' : `${vencidas.length} mensalidades`
  const cobranca = await criarCobrancaOrcamento({
    customerId: cliente.asaas_customer_id,
    valor,
    parcelas,
    totalCartao: precoNoCartao(valor, parcelas, CARTAO_HONORARIOS).total,
    vencimento: new Date(Date.UTC(ano, mes - 1, dia + 3)).toISOString().slice(0, 10),
    descricao: `${PREFIXO} ${quantas} em atraso no cartão - Amorins Contábil`,
  })
  for (const c of vencidas) await removerCobranca(c.id)
  return { url: cobranca.invoiceUrl, reaproveitado: false }
}
