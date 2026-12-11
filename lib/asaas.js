import 'server-only'
import { ehEmailDeLogin } from '@/lib/login'
import { novaDataDaAssinatura, novoVencimentoEmAberto, proximoVencimento } from '@/lib/vencimento'

const API = process.env.ASAAS_API_URL || 'https://api-sandbox.asaas.com/v3'

async function asaas(caminho, { method = 'GET', body } = {}) {
  if (!process.env.ASAAS_API_KEY) throw new Error('Chave do Asaas não configurada.')
  const resposta = await fetch(API + caminho, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'amorins-site',
      access_token: process.env.ASAAS_API_KEY,
    },
    body: body && JSON.stringify(body),
    cache: 'no-store',
  })
  const dados = await resposta.json().catch(() => ({}))
  if (!resposta.ok) {
    const erros = dados.errors?.map((e) => e.description).join('; ')
    throw new Error(erros || `O Asaas respondeu com erro ${resposta.status}.`)
  }
  return dados
}

export function criarClienteAsaas(cliente) {
  return asaas('/customers', {
    method: 'POST',
    body: {
      name: cliente.nome,
      cpfCnpj: cliente.cpf_cnpj,
      // O e-mail interno de login por CNPJ não recebe mensagens: sem contato real, o Asaas não envia e-mail.
      email: ehEmailDeLogin(cliente.email) ? undefined : cliente.email,
      mobilePhone: cliente.telefone || undefined,
      externalReference: cliente.id,
    },
  })
}

export function atualizarClienteAsaas(customerId, dados) {
  return asaas(`/customers/${encodeURIComponent(customerId)}`, { method: 'PUT', body: dados })
}

// Assinatura mensal: o Asaas gera a cobrança todo mês por boleto com PIX. Cartão só em acordo
// de atraso (mensalidades vencidas), ver lib/acordo-cartao.js.
export function criarAssinatura({ customerId, valor, diaVencimento }) {
  return asaas('/subscriptions', {
    method: 'POST',
    body: {
      customer: customerId,
      billingType: 'BOLETO',
      value: valor,
      nextDueDate: proximoVencimento(diaVencimento),
      cycle: 'MONTHLY',
      description: 'Honorários contábeis - Amorins Contábil',
    },
  })
}

// Muda o dia de vencimento: a assinatura (próximas cobranças) e também a parcela da assinatura
// que já foi gerada e está em aberto (ainda não vencida). Não cria cobrança e não muda valor:
// a parcela é reenviada ao Asaas com o mesmo valor e a mesma forma de pagamento.
// Parcela já vencida fica como está (atraso é tratado no acordo do cartão).
// Devolve { proxima, parcelas: [{ id, de, para, valor }] }.
export async function mudarVencimentoAssinatura({ subscriptionId, diaVencimento }) {
  const id = encodeURIComponent(subscriptionId)
  const assinatura = await asaas(`/subscriptions/${id}`)
  const proxima = novaDataDaAssinatura(assinatura.nextDueDate, diaVencimento)
  await asaas(`/subscriptions/${id}`, { method: 'PUT', body: { nextDueDate: proxima } })

  const { data: pendentes = [] } = await asaas(`/subscriptions/${id}/payments?status=PENDING`)
  const parcelas = []
  for (const p of pendentes) {
    const para = novoVencimentoEmAberto(p.dueDate, diaVencimento)
    if (para === p.dueDate) continue
    await asaas(`/payments/${encodeURIComponent(p.id)}`, {
      method: 'PUT',
      body: { billingType: p.billingType, value: p.value, dueDate: para },
    })
    parcelas.push({ id: p.id, de: p.dueDate, para, valor: p.value })
  }
  return { proxima, parcelas }
}

// Cobrança de uma vez só, por exemplo um mês em atraso que a assinatura não cobre.
export function criarCobrancaAvulsa({ customerId, valor, vencimento, descricao }) {
  return asaas('/payments', {
    method: 'POST',
    body: {
      customer: customerId,
      billingType: 'BOLETO',
      value: valor,
      dueDate: vencimento,
      description: descricao,
    },
  })
}

// Orçamento de regularização vindo da consulta do site. Pix/boleto pelo valor cheio; no cartão,
// o custo do parcelamento é somado (lib/cartao.js) para o escritório receber o valor do orçamento.
export function criarCobrancaOrcamento({ customerId, valor, parcelas, totalCartao, vencimento, descricao }) {
  const body = { customer: customerId, dueDate: vencimento, description: descricao }
  if (!parcelas) return asaas('/payments', { method: 'POST', body: { ...body, billingType: 'BOLETO', value: valor } })
  if (parcelas === 1) return asaas('/payments', { method: 'POST', body: { ...body, billingType: 'CREDIT_CARD', value: totalCartao } })
  return asaas('/payments', {
    method: 'POST',
    body: { ...body, billingType: 'CREDIT_CARD', installmentCount: parcelas, totalValue: totalCartao },
  })
}

// Apaga (cancela) uma cobrança em aberto no Asaas.
export function removerCobranca(paymentId) {
  return asaas(`/payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' })
}

export async function listarCobrancas(customerId) {
  const dados = await asaas(`/payments?customer=${encodeURIComponent(customerId)}&limit=24`)
  return dados.data.sort((a, b) => b.dueDate.localeCompare(a.dueDate))
}

const SITUACOES = {
  PENDING: 'Em aberto',
  OVERDUE: 'Vencida',
  RECEIVED: 'Paga',
  CONFIRMED: 'Paga',
  RECEIVED_IN_CASH: 'Paga',
  REFUNDED: 'Estornada',
}

export function situacaoCobranca(status) {
  return SITUACOES[status] || status
}

export function cobrancaEmAberto(status) {
  return status === 'PENDING' || status === 'OVERDUE'
}
