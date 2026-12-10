// Tabela de preços da estimativa de regularização mostrada na consulta grátis de CNPJ.
// É o ÚNICO lugar para mudar valores: a página e o orçamento leem tudo daqui.
// Valores por entrega, pensados para empresa sem movimento ou com pouco movimento.

export const PRECOS_OBRIGACOES = {
  'dasn-simei': { nome: 'DASN-SIMEI (declaração anual do MEI)', unidade: 'ano', preco: 60 },
  'pgdas-d': { nome: 'PGDAS-D (apuração mensal do Simples)', unidade: 'mês', preco: 40 },
  defis: { nome: 'DEFIS (declaração anual do Simples)', unidade: 'ano', preco: 80 },
  'dctfweb-reinf': { nome: 'DCTFWeb + EFD-Reinf', unidade: 'mês', preco: 35 },
  'efd-contribuicoes': { nome: 'EFD-Contribuições (PIS/Cofins)', unidade: 'mês', preco: 35 },
  ecf: { nome: 'ECF (escrituração contábil fiscal)', unidade: 'ano', preco: 250 },
  ecd: { nome: 'ECD (escrituração contábil digital)', unidade: 'ano', preco: 300 },
}

// Nenhum orçamento de CNPJ inapto, suspenso ou fora do Simples sai abaixo disso.
export const PRECO_MINIMO = 600

// Caso simples: CNPJ ATIVO que continua no Simples ou no MEI e só tem declarações atrasadas.
// Aqui o próprio cliente informa quantas faltam, numa calculadora na consulta.
export const PRECOS_SIMPLES = {
  'dasn-simei': { nome: 'DASN-SIMEI (declaração anual do MEI)', unidade: 'ano', preco: 50 },
  'pgdas-d': { nome: 'PGDAS-D (apuração mensal do Simples)', unidade: 'mês', preco: 30 },
  defis: { nome: 'DEFIS (declaração anual do Simples)', unidade: 'ano', preco: 60 },
}
export const PRECO_MINIMO_SIMPLES = 150

// Desconto por pacote, pelo subtotal. Vale a primeira faixa atingida (da maior para a menor).
export const DESCONTOS_PACOTE = [
  { aPartirDe: 3000, percentual: 20 },
  { aPartirDe: 1500, percentual: 10 },
]

// Quantos anos para trás a estimativa olha (além do ano atual).
export const ANOS_ESTIMATIVA = 5
