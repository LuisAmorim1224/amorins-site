// Classifica o cliente pelos CNAEs (principal e secundários): serviço, comércio ou misto.
// Quem só tem atividade de comércio (ou indústria) não emite NFS-e: a Área do Cliente não mostra
// "Emitir nota fiscal" nem o lançamento de notas de serviço para ele. Misto continua com tudo.
// A regra usa a divisão do CNAE (2 primeiros dígitos, tabela do IBGE), com exceções conhecidas.
// O escritório pode corrigir no /admin (coluna clientes.atividade_manual).

const so = (v) => String(v || '').replace(/\D/g, '')

// Dentro de comércio/indústria, mas é serviço (ISS).
const SERVICO_MESMO_ASSIM = [
  '4520', // manutenção e reparação de veículos
  '4543', // manutenção e reparação de motocicletas
  '33', // manutenção, reparação e instalação de máquinas
  '0161', '0162', '0163', // serviços de apoio à agricultura e à pecuária, pós-colheita
  '0230', // serviços de apoio à produção florestal
]

// Fora da seção de comércio, mas não emite NFS-e (é ICMS).
const SEM_NFSE = {
  '4930202': 'transporte', // carga intermunicipal/interestadual: CT-e
}

export const TIPOS_CNAE = {
  servico: 'Serviço',
  comercio: 'Comércio',
  industria: 'Indústria',
  agro: 'Agropecuária',
  transporte: 'Transporte intermunicipal (CT-e)',
}

// Tipo de um CNAE: servico, comercio, industria, agro ou transporte. null se não der para ler.
export function tipoDoCnae(codigo) {
  const c = so(codigo)
  if (c.length < 4) return null
  if (SEM_NFSE[c]) return SEM_NFSE[c]
  if (SERVICO_MESMO_ASSIM.some((p) => c.startsWith(p))) return 'servico'
  const divisao = Number(c.slice(0, 2))
  if (divisao >= 45 && divisao <= 47) return 'comercio'
  if (divisao === 56) return 'comercio' // restaurante, lanchonete, sorveteria: venda de mercadoria (NFC-e)
  if (divisao >= 5 && divisao <= 35) return 'industria' // extração, indústria, energia
  if (divisao >= 1 && divisao <= 3) return 'agro'
  return 'servico'
}

export const CLASSES = {
  servico: 'Serviço',
  comercio: 'Comércio',
  misto: 'Misto (serviço e comércio)',
  sem_cnae: 'Sem CNAE na ficha',
}

// { classe, rotulo, emiteNfse, manual, automatica, cnaes: [{ codigo, descricao, principal, tipo, rotulo }] }
export function atividadeDoCliente(cliente) {
  const cnaes = [
    cliente?.cnae_principal && { ...cliente.cnae_principal, principal: true },
    ...(cliente?.cnaes_secundarios || []),
  ]
    .filter((c) => c && so(c.codigo))
    .map((c) => {
      const tipo = tipoDoCnae(c.codigo)
      return { codigo: c.codigo, descricao: c.descricao || '', principal: Boolean(c.principal), tipo, rotulo: TIPOS_CNAE[tipo] || '?' }
    })

  const temServico = cnaes.some((c) => c.tipo === 'servico')
  const temOutro = cnaes.some((c) => c.tipo && c.tipo !== 'servico')
  const automatica = !cnaes.length ? 'sem_cnae' : temServico && temOutro ? 'misto' : temServico ? 'servico' : 'comercio'

  const manual = CLASSES[cliente?.atividade_manual] && cliente.atividade_manual !== 'sem_cnae' ? cliente.atividade_manual : null
  const classe = manual || automatica
  return {
    classe,
    rotulo: CLASSES[classe],
    // Sem CNAE na ficha: não esconde nada (melhor mostrar do que travar um cliente de serviço).
    emiteNfse: classe !== 'comercio',
    manual: Boolean(manual),
    automatica,
    cnaes,
  }
}
