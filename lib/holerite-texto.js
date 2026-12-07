import { nomePeriodo } from './folha.js'

// Textos do holerite sem o gerador de PDF (podem ir para a tela do navegador).
const so = (v) => String(v ?? '').replace(/\D/g, '')
const cpf = (v) => so(v).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')

// Nome de cada empregado digitado junto com o CPF ("José Roberto da Silva 000.000.000-00; ...").
export function nomesDoTexto(texto) {
  const nomes = {}
  for (const trecho of String(texto || '').split(/[;\n]+/)) {
    const achado = trecho.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/)
    if (!achado) continue
    const nome = trecho.replace(achado[0], '').replace(/\bCPF\b:?/i, '').replace(/^[\s,:\-–]+|[\s,:\-–]+$/g, '').replace(/\s+/g, ' ')
    if (nome) nomes[so(achado[0])] = nome
  }
  return nomes
}

// Texto do campo de empregados na configuração: "Nome - 000.000.000-00; ...".
export const textoDosEmpregados = (cpfs, nomes = {}) => (cpfs || []).map((c) => (nomes[c] ? `${nomes[c]} - ${cpf(c)}` : cpf(c))).join('; ')

// Mensagem para o cliente (WhatsApp) avisando que o holerite está na Área do Cliente.
export function mensagemHolerite({ nome, perApur, comGuia = false }) {
  const saudacao = nome ? `Olá, ${String(nome).trim().split(' ')[0]}!` : 'Olá!'
  const docs = comGuia ? 'a guia do INSS e FGTS (DAE) e o holerite do seu empregado já estão disponíveis' : 'o holerite do seu empregado já está disponível'
  return [
    `${saudacao} A folha de ${nomePeriodo(perApur)} foi fechada no eSocial e ${docs} para baixar na Área do Cliente.`,
    '',
    'Baixe em www.amorinscontabilidade.com.br > Área do Cliente.',
  ].join('\n')
}
