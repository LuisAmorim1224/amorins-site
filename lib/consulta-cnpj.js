// Consulta gratuita de CNPJ no site: o visitante deixa nome, WhatsApp e e-mail e vê na hora
// o que a Receita publica sobre a empresa. Débitos e declarações em atraso ficam para o
// diagnóstico completo, feito pelo contador com procuração no e-CAC.

import { cnpjValido, formatarCnpj } from './cnpj.js'
import { numeroWhatsapp } from './cobranca-whatsapp.js'
import { estimarObrigacoes, formatarReais, triagem } from './obrigacoes-atraso.js'

const limpar = (valor, max) => String(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const somenteNumeros = (t) => String(t || '').replace(/\D/g, '')

// Quantas consultas o mesmo WhatsApp ou o mesmo CNPJ pode fazer em 24 horas.
export const LIMITE_POR_DIA = 3

/**
 * @param dados nome, whatsapp, email, cnpj, autorizo e site (armadilha anti-robô)
 * @returns { erro } ou { robo: true } ou { registro } pronto para gravar
 */
export function validarConsulta(dados) {
  if (limpar(dados.site, 200)) return { robo: true }

  const cnpj = somenteNumeros(dados.cnpj)
  const whatsapp = numeroWhatsapp(dados.whatsapp)
  const registro = {
    nome: limpar(dados.nome, 80),
    whatsapp,
    email: limpar(dados.email, 120).toLowerCase(),
    cnpj,
  }
  if (!cnpjValido(cnpj)) return { erro: 'Confira o CNPJ: os números não batem.' }
  if (registro.nome.length < 2) return { erro: 'Informe seu nome.' }
  if (!whatsapp) return { erro: 'Informe um WhatsApp com DDD, por exemplo (71) 99999-9999.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registro.email)) return { erro: 'Confira o e-mail.' }
  if (!dados.autorizo) return { erro: 'Marque a autorização para o contador entrar em contato com você.' }
  return { registro }
}

// "2024-03-15" -> "15/03/2024"
function data(texto) {
  const m = String(texto || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null
}

/**
 * Resume a resposta da BrasilAPI no que o visitante vê.
 * @returns { cnpj, razaoSocial, nomeFantasia, situacao, regime, abertura, municipio, alertas[], ok }
 *   cada alerta: { nivel: 'grave' | 'atencao', texto }
 *   estimativa: obrigações que podem estar em atraso e orçamento (ou null), ver obrigacoes-atraso.js
 */
export function diagnosticoPublico(d, hoje = new Date()) {
  const alertas = []
  const situacao = String(d.descricao_situacao_cadastral || '').toUpperCase() || 'NÃO INFORMADA'

  if (situacao !== 'ATIVA') {
    const desde = data(d.data_situacao_cadastral)
    const motivo = limpar(d.descricao_motivo_situacao_cadastral, 200)
    const semMotivo = !motivo || /^sem motivo$/i.test(motivo)
    alertas.push({
      nivel: 'grave',
      texto:
        `O CNPJ está ${situacao}${desde ? ` desde ${desde}` : ''} na Receita Federal` +
        (semMotivo ? '.' : `. Motivo informado: ${motivo.toLowerCase()}.`),
    })
  }

  if (d.opcao_pelo_mei !== true && d.data_exclusao_do_mei) {
    alertas.push({ nivel: 'atencao', texto: `A empresa foi desenquadrada do MEI em ${data(d.data_exclusao_do_mei)}.` })
  }
  if (d.opcao_pelo_simples !== true && d.data_exclusao_do_simples) {
    alertas.push({ nivel: 'atencao', texto: `A empresa foi excluída do Simples Nacional em ${data(d.data_exclusao_do_simples)}.` })
  }

  let regime = 'Fora do Simples Nacional'
  if (d.opcao_pelo_mei === true) regime = 'MEI'
  else if (d.opcao_pelo_simples === true) regime = 'Simples Nacional'

  return {
    cnpj: formatarCnpj(d.cnpj),
    razaoSocial: d.razao_social || '',
    nomeFantasia: d.nome_fantasia || '',
    situacao,
    regime,
    abertura: data(d.data_inicio_atividade),
    municipio: [d.municipio, d.uf].filter(Boolean).join('/'),
    alertas,
    ok: alertas.length === 0,
    estimativa: estimarObrigacoes(d, hoje),
    triagem: triagem(d),
  }
}

// Texto que já vai preenchido no WhatsApp do contador.
export function mensagemDiagnostico(resultado, orcamentoCliente = null, pedido = null) {
  const empresa = resultado.razaoSocial ? ` (${resultado.razaoSocial})` : ''
  if (pedido === 'conferir') {
    return `Olá! Consultei o CNPJ ${resultado.cnpj}${empresa} no site. Sou MEI e quero que vocês confiram o que falta (DAS, declaração anual e PGFN) e me mandem o orçamento.`
  }
  const est = resultado.estimativa
  let orcamento = ''
  if (est) orcamento = ` A estimativa do site deu ${est.quantidadeTotal} obrigações em atraso, orçamento de ${formatarReais(est.total)}.`
  else if (orcamentoCliente) {
    const lista = orcamentoCliente.itens.map((i) => `${i.quantidade}x ${i.nome}`).join('; ')
    orcamento = ` Informei no site: ${lista}. O site calculou ${formatarReais(orcamentoCliente.total)}.`
  }
  return `Olá! Fiz a consulta do CNPJ ${resultado.cnpj}${empresa} no site e quero o diagnóstico completo das pendências.${orcamento}`
}

const ROTULO_TRIAGEM = { mei: 'triagem MEI', simples: 'triagem Simples', estimativa: 'triagem estimativa', presumido: 'triagem Presumido' }

// Mensagem de quem já deu a autorização de acesso no e-CAC.
export function mensagemProcuracao(resultado) {
  return `Olá! Já fiz a autorização de acesso no e-CAC para o contador Luis (Amorins Contábil), do CNPJ ${resultado.cnpj}. Podem conferir as pendências e me mandar o orçamento?`
}

// Resumo de uma linha que fica guardado junto com o contato.
export function resumoDiagnostico(resultado) {
  const partes = [resultado.situacao, resultado.regime]
  if (resultado.alertas.length) partes.push(`${resultado.alertas.length} alerta(s)`)
  if (resultado.triagem) partes.push(ROTULO_TRIAGEM[resultado.triagem])
  if (resultado.estimativa) partes.push(`estimativa ${formatarReais(resultado.estimativa.total)}`)
  return partes.join(' · ')
}

// Link para o escritório chamar no WhatsApp quem fez a consulta (painel /admin).
export function linkWhatsappPara(consulta) {
  const primeiroNome = String(consulta.nome || '').split(' ')[0]
  const empresa = consulta.razao_social ? ` da ${consulta.razao_social}` : ''
  const texto = `Olá, ${primeiroNome}! Aqui é o Luis, contador da Amorins Contábil. Vi que você consultou o CNPJ${empresa} no nosso site. Posso te ajudar com o diagnóstico completo das pendências?`
  return `https://wa.me/${consulta.whatsapp}?text=${encodeURIComponent(texto)}`
}
