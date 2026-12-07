// Valores em aberto do cliente (ex.: DAE do eSocial sem pagamento), digitados pelo escritório
// no /admin, uma linha por guia:  "MM/AAAA  valor  [vencimento DD/MM/AAAA]  [descrição]"
//   04/2026 299,88 20/05/2026 DAE eSocial (INSS e FGTS)
import { dataBR, reais } from './formato.js'

const DESCRICAO_PADRAO = 'DAE eSocial (INSS e FGTS)'
const valorDe = (texto) => Number(String(texto).replace(/\./g, '').replace(',', '.'))

export function valoresDoTexto(texto) {
  const itens = []
  const erros = []
  for (const bruta of String(texto || '').split('\n')) {
    const linha = bruta.trim()
    if (!linha) continue
    const m = linha.match(/^(\d{1,2})\/(\d{4})\s*[;\-–]?\s*(?:R\$\s*)?([\d.]+,\d{2})\s*[;\-–]?\s*(?:(?:vence\s*(?:em)?\s*)?(\d{2})\/(\d{2})\/(\d{4}))?\s*[;\-–]?\s*(.*)$/i)
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) {
      erros.push(linha)
      continue
    }
    const valor = valorDe(m[3])
    if (!(valor > 0)) {
      erros.push(linha)
      continue
    }
    itens.push({
      competencia: `${m[2]}-${m[1].padStart(2, '0')}`,
      valor,
      vencimento: m[4] ? `${m[6]}-${m[5]}-${m[4]}` : null,
      descricao: m[7].trim() || DESCRICAO_PADRAO,
    })
  }
  itens.sort((a, b) => a.competencia.localeCompare(b.competencia))
  return { itens, erros }
}

const mesAno = (competencia) => `${competencia.slice(5, 7)}/${competencia.slice(0, 4)}`

export function textoDosValores(itens = []) {
  return itens
    .map((i) => [mesAno(i.competencia), reais(i.valor).replace(/^R\$\s*/, ''), i.vencimento ? dataBR(i.vencimento) : null, i.descricao]
      .filter(Boolean)
      .join(' '))
    .join('\n')
}

export const totalEmAberto = (itens = []) => Math.round(itens.reduce((t, i) => t + Number(i.valor), 0) * 100) / 100

// Vencida = vencimento já passou (sem vencimento informado conta como vencida: é atraso antigo).
export const vencido = (item, hoje) => !item.vencimento || item.vencimento < hoje

export function mensagemValoresAberto({ nome, itens = [], hoje }) {
  const saudacao = nome ? `Olá, ${String(nome).split(' ')[0]}!` : 'Olá!'
  const atrasados = itens.filter((i) => vencido(i, hoje))
  return [
    `${saudacao} Conferimos no eSocial e há guias da folha sem pagamento registrado:`,
    '',
    ...itens.map((i) => `• ${mesAno(i.competencia)}: ${reais(i.valor)}${i.vencimento ? ` (vence${vencido(i, hoje) ? 'u' : ''} em ${dataBR(i.vencimento)})` : ''}`),
    '',
    `Total: ${reais(totalEmAberto(itens))}${atrasados.length ? ' (sem juros e multa das que já venceram)' : ''}.`,
    '',
    'Os documentos estão na sua Área do Cliente: www.amorinscontabilidade.com.br > Área do Cliente > Valores em aberto.',
    'Se você já pagou alguma, mande o comprovante por aqui que a gente confere.',
  ].join('\n')
}
