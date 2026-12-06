// XML do eSocial (webservice do empregador): monta, assina e lê, sem rede.
// A comunicação (certificado, SOAP) fica em lib/esocial.js.
//
// A folha é montada copiando os eventos do mês anterior que já estão no eSocial (feitos pelo
// módulo web ou pelo portal) e trocando só o período, as datas e os valores. Assim o portal
// usa as mesmas rubricas, matrícula e lotação que o eSocial já conhece, sem precisar cadastrar nada.
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { SignedXml } from 'xml-crypto'

export const VERSAO_PORTAL = 'amorins-portal-1.0'

const NS_LOTE = 'http://www.esocial.gov.br/schema/lote/eventos/envio/v1_1_1'
const NS_CONSULTA_LOTE = 'http://www.esocial.gov.br/schema/lote/eventos/envio/consulta/retornoProcessamento/v1_0_0'
const NS_ID_EMPREGADOR = 'http://www.esocial.gov.br/schema/consulta/identificadores-eventos/empregador/v1_0_0'
const NS_ID_TABELA = 'http://www.esocial.gov.br/schema/consulta/identificadores-eventos/tabela/v1_0_0'
const NS_ID_TRABALHADOR = 'http://www.esocial.gov.br/schema/consulta/identificadores-eventos/trabalhador/v1_0_0'
const NS_DOWNLOAD_ID = 'http://www.esocial.gov.br/schema/download/solicitacao/id/v1_0_0'

// Serviços SOAP 1.1: endereço, ação e namespace do corpo.
const SERVICOS = {
  envio: {
    caminho: 'servicos/empregador/enviarloteeventos/WsEnviarLoteEventos.svc',
    ns: 'http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/v1_1_0',
    acao: 'ServicoEnviarLoteEventos/EnviarLoteEventos',
  },
  consulta: {
    caminho: 'servicos/empregador/consultarloteeventos/WsConsultarLoteEventos.svc',
    ns: 'http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/consulta/retornoProcessamento/v1_1_0',
    acao: 'ServicoConsultarLoteEventos/ConsultarLoteEventos',
  },
  identificadores: {
    caminho: 'servicos/empregador/dwlcirurgico/WsConsultarIdentificadoresEventos.svc',
    ns: 'http://www.esocial.gov.br/servicos/empregador/consulta/identificadores-eventos/v1_0_0',
    acao: 'ServicoConsultarIdentificadoresEventos/',
  },
  download: {
    caminho: 'servicos/empregador/dwlcirurgico/WsSolicitarDownloadEventos.svc',
    ns: 'http://www.esocial.gov.br/servicos/empregador/download/solicitacao/v1_0_0',
    acao: 'ServicoSolicitarDownloadEventos/',
  },
}

const HOSTS = {
  producao: { envio: 'webservices.envio.esocial.gov.br', consulta: 'webservices.consulta.esocial.gov.br', download: 'webservices.download.esocial.gov.br' },
  homologacao: {
    envio: 'webservices.producaorestrita.esocial.gov.br',
    consulta: 'webservices.producaorestrita.esocial.gov.br',
    download: 'webservices.producaorestrita.esocial.gov.br',
  },
}

export function enderecoServico(servico, ambiente) {
  const s = SERVICOS[servico]
  const hosts = HOSTS[ambiente === 'producao' ? 'producao' : 'homologacao']
  const host = servico === 'envio' ? hosts.envio : servico === 'consulta' ? hosts.consulta : hosts.download
  return { url: `https://${host}/${s.caminho}`, ns: s.ns, acao: `${s.ns}/${s.acao}` }
}

export const tpAmbDe = (ambiente) => (ambiente === 'producao' ? '1' : '2')

// ---------- Empregador e transmissor ----------

// MEI e demais pessoas jurídicas: tpInsc 1 e só a raiz do CNPJ (8 dígitos). CPF: tpInsc 2.
export function empregadorDe(cpfCnpj) {
  const n = String(cpfCnpj || '').replace(/\D/g, '')
  if (n.length === 14) return { tpInsc: '1', nrInsc: n.slice(0, 8), completo: n }
  if (n.length === 11) return { tpInsc: '2', nrInsc: n, completo: n }
  throw new Error('CPF/CNPJ do empregador inválido no cadastro.')
}

// Titular do certificado: o nome comum termina em ":CNPJ" (e-CNPJ) ou ":CPF" (e-CPF).
export function transmissorDoCertificado(titular, reserva) {
  const m = /:(\d{14}|\d{11})\s*$/.exec(String(titular || ''))
  const n = m ? m[1] : String(reserva || '').replace(/\D/g, '')
  if (n.length === 14) return { tpInsc: '1', nrInsc: n }
  if (n.length === 11) return { tpInsc: '2', nrInsc: n }
  throw new Error('Não consegui ler o CPF/CNPJ do titular do certificado.')
}

// ID do evento: "ID" + tpInsc + inscrição com 14 posições (zeros à direita) + AAAAMMDDHHMMSS + sequencial de 5.
export function idEvento(empregador, quando = new Date(), sequencial = 1) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(quando)
  const v = (t) => p.find((x) => x.type === t).value
  const data = `${v('year')}${v('month')}${v('day')}${v('hour')}${v('minute')}${v('second')}`
  return `ID${empregador.tpInsc}${String(empregador.nrInsc).padEnd(14, '0')}${data}${String(sequencial).padStart(5, '0')}`
}

// ---------- DOM ----------

const parser = () =>
  new DOMParser({
    errorHandler: {
      warning: () => {},
      error: (m) => {
        throw new Error(`XML inválido: ${m}`)
      },
      fatalError: (m) => {
        throw new Error(`XML inválido: ${m}`)
      },
    },
  })
export const lerXml = (xml) => parser().parseFromString(String(xml), 'text/xml')
export const paraTexto = (no) => new XMLSerializer().serializeToString(no)

const filhos = (no) => Array.from(no?.childNodes || []).filter((n) => n.nodeType === 1)
const nome = (no) => no.localName || no.nodeName.replace(/^.*:/, '')
export const todos = (no, tag) => Array.from(no.getElementsByTagNameNS('*', tag))
export const primeiro = (no, tag) => (no ? todos(no, tag)[0] || null : null)
export const texto = (no, tag) => {
  const el = tag ? primeiro(no, tag) : no
  return el ? String(el.textContent || '').trim() : ''
}
const filho = (no, tag) => filhos(no).find((f) => nome(f) === tag) || null
const textoFilho = (no, tag) => {
  const f = filho(no, tag)
  return f ? String(f.textContent || '').trim() : ''
}
function definirTexto(no, tag, valor) {
  const el = typeof tag === 'string' ? primeiro(no, tag) : tag
  if (!el) throw new Error(`Campo ${tag} não encontrado no evento.`)
  while (el.firstChild) el.removeChild(el.firstChild)
  el.appendChild(el.ownerDocument.createTextNode(String(valor)))
}
function remover(no) {
  no?.parentNode?.removeChild(no)
}

// Primeiro elemento de evento (evtRemun, evtPgtos...) dentro do <eSocial>.
export function elementoDoEvento(doc) {
  const raiz = doc.documentElement
  const evt = filhos(raiz).find((f) => /^evt/.test(nome(f)))
  if (!evt) throw new Error('Evento não encontrado no XML.')
  return evt
}

export const tipoDoEvento = (xml) => {
  const n = nome(elementoDoEvento(lerXml(xml)))
  return { evtRemun: 'S-1200', evtPgtos: 'S-1210', evtFechaEvPer: 'S-1299', evtTabRubrica: 'S-1010', evtAdmissao: 'S-2200' }[n] || n
}

// ---------- Assinatura ----------

// eSocial: RSA-SHA256, C14N inclusivo, referência URI="" (o documento todo) e <Signature> como
// último filho do <eSocial> de cada evento (e de cada pedido de consulta/download).
export function assinar(xml, certificado) {
  const semDeclaracao = String(xml).replace(/^\s*<\?xml[^>]*\?>\s*/, '')
  if (/<Signature\b/.test(semDeclaracao)) throw new Error('O XML já está assinado.')
  const sig = new SignedXml({
    privateKey: certificado.keyPem,
    publicCert: certificado.certPem,
    signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
    canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
  })
  sig.addReference({
    xpath: '/*',
    transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315'],
    digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
    uri: '',
    isEmptyUri: true,
  })
  sig.computeSignature(semDeclaracao, { location: { reference: '/*', action: 'append' } })
  return sig.getSignedXml()
}

// Confere a assinatura com o próprio certificado que vai no XML (usado nos testes e antes de enviar).
export function assinaturaConfere(xmlAssinado) {
  const doc = lerXml(xmlAssinado)
  const assinatura = todos(doc, 'Signature')[0]
  if (!assinatura) return false
  const cert = texto(assinatura, 'X509Certificate')
  const pem = `-----BEGIN CERTIFICATE-----\n${cert.match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----`
  const sig = new SignedXml({ publicCert: pem })
  sig.loadSignature(assinatura)
  return sig.checkSignature(xmlAssinado)
}

// ---------- Envelopes ----------

export function envelopeSoap(ns, metodo, parametro, conteudo) {
  return (
    `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:v1="${ns}">` +
    `<soapenv:Header/><soapenv:Body><v1:${metodo}><v1:${parametro}>${conteudo}</v1:${parametro}></v1:${metodo}></soapenv:Body></soapenv:Envelope>`
  )
}

const ideEmpregador = (e) => `<ideEmpregador><tpInsc>${e.tpInsc}</tpInsc><nrInsc>${e.nrInsc}</nrInsc></ideEmpregador>`

// Lote de até 50 eventos já assinados, todos do mesmo grupo (3 = periódicos).
export function loteEventos({ grupo = 3, empregador, transmissor, eventos }) {
  if (!eventos?.length) throw new Error('Lote sem eventos.')
  if (eventos.length > 50) throw new Error('No máximo 50 eventos por lote.')
  const corpo = eventos
    .map((xml) => {
      const id = elementoDoEvento(lerXml(xml)).getAttribute('Id')
      return `<evento Id="${id}">${String(xml).replace(/^\s*<\?xml[^>]*\?>\s*/, '')}</evento>`
    })
    .join('')
  return (
    `<eSocial xmlns="${NS_LOTE}"><envioLoteEventos grupo="${grupo}">${ideEmpregador(empregador)}` +
    `<ideTransmissor><tpInsc>${transmissor.tpInsc}</tpInsc><nrInsc>${transmissor.nrInsc}</nrInsc></ideTransmissor>` +
    `<eventos>${corpo}</eventos></envioLoteEventos></eSocial>`
  )
}

export const pedidoConsultaLote = (protocolo) =>
  `<eSocial xmlns="${NS_CONSULTA_LOTE}"><consultaLoteEventos><protocoloEnvio>${protocolo}</protocoloEnvio></consultaLoteEventos></eSocial>`

// Os pedidos de identificadores e de download precisam ser assinados.
export const pedidoIdentificadoresEmpregador = (empregador, tpEvt, perApur) =>
  `<eSocial xmlns="${NS_ID_EMPREGADOR}"><consultaIdentificadoresEvts>${ideEmpregador(empregador)}` +
  `<consultaEvtsEmpregador><tpEvt>${tpEvt}</tpEvt><perApur>${perApur}</perApur></consultaEvtsEmpregador></consultaIdentificadoresEvts></eSocial>`

export const pedidoIdentificadoresTabela = (empregador, tpEvt) =>
  `<eSocial xmlns="${NS_ID_TABELA}"><consultaIdentificadoresEvts>${ideEmpregador(empregador)}` +
  `<consultaEvtsTabela><tpEvt>${tpEvt}</tpEvt></consultaEvtsTabela></consultaIdentificadoresEvts></eSocial>`

// Eventos do trabalhador (S-1200, S-1210, S-2200...) recebidos entre dtIni e dtFim (máx. 31 dias;
// dtFim até 1 hora antes de agora). As datas são as de recepção no eSocial, não o período.
export const pedidoIdentificadoresTrabalhador = (empregador, cpfTrab, dtIni, dtFim) =>
  `<eSocial xmlns="${NS_ID_TRABALHADOR}"><consultaIdentificadoresEvts>${ideEmpregador(empregador)}` +
  `<consultaEvtsTrabalhador><cpfTrab>${cpfTrab}</cpfTrab><dtIni>${dtIni}</dtIni><dtFim>${dtFim}</dtFim></consultaEvtsTrabalhador></consultaIdentificadoresEvts></eSocial>`

export function pedidoDownloadPorId(empregador, ids) {
  if (!ids.length || ids.length > 50) throw new Error('Download: de 1 a 50 eventos por vez.')
  return (
    `<eSocial xmlns="${NS_DOWNLOAD_ID}"><download>${ideEmpregador(empregador)}` +
    `<solicDownloadEvtsPorId>${ids.map((id) => `<id>${id}</id>`).join('')}</solicDownloadEvtsPorId></download></eSocial>`
  )
}

// ---------- Leitura dos retornos ----------

const ocorrencias = (no) =>
  todos(no, 'ocorrencia').map((o) => ({
    codigo: texto(o, 'codigo'),
    descricao: texto(o, 'descricao'),
    tipo: texto(o, 'tipo'), // 1 erro, 2 advertência
    localizacao: texto(o, 'localizacao'),
  }))

// Falha SOAP (certificado sem permissão, serviço fora do ar...).
export function falhaSoap(xml) {
  const doc = lerXml(xml)
  const f = primeiro(doc, 'Fault')
  return f ? texto(f, 'faultstring') || texto(f, 'Text') || 'Falha no serviço do eSocial.' : null
}

export function lerRetornoEnvio(xml) {
  const doc = lerXml(xml)
  const r = primeiro(doc, 'retornoEnvioLoteEventos')
  if (!r) throw new Error(falhaSoap(xml) || 'Resposta do envio não reconhecida.')
  const status = primeiro(r, 'status')
  return {
    cdResposta: texto(status, 'cdResposta'),
    descResposta: texto(status, 'descResposta'),
    ocorrencias: ocorrencias(status),
    protocolo: texto(r, 'protocoloEnvio'),
  }
}

export function lerRetornoProcessamento(xml) {
  const doc = lerXml(xml)
  const r = primeiro(doc, 'retornoProcessamentoLoteEventos')
  if (!r) throw new Error(falhaSoap(xml) || 'Resposta da consulta não reconhecida.')
  const status = filho(r, 'status')
  const eventos = todos(r, 'evento')
    .filter((e) => e.getAttribute('Id'))
    .map((e) => {
      const proc = primeiro(e, 'processamento')
      const recibo = primeiro(e, 'recibo')
      return {
        id: e.getAttribute('Id'),
        cdResposta: texto(proc, 'cdResposta'),
        descResposta: texto(proc, 'descResposta'),
        ocorrencias: ocorrencias(proc || e),
        nrRecibo: recibo ? texto(recibo, 'nrRecibo') : '',
      }
    })
  return {
    cdResposta: texto(status, 'cdResposta'),
    descResposta: texto(status, 'descResposta'),
    tempoEstimado: texto(status, 'tempoEstimadoConclusao'),
    ocorrencias: ocorrencias(status),
    eventos,
  }
}

export function lerIdentificadores(xml) {
  const doc = lerXml(xml)
  const r = primeiro(doc, 'retornoConsultaIdentificadoresEvts')
  if (!r) throw new Error(falhaSoap(xml) || 'Resposta da consulta de eventos não reconhecida.')
  const status = primeiro(r, 'status')
  return {
    cdResposta: texto(status, 'cdResposta'),
    descResposta: texto(status, 'descResposta'),
    eventos: todos(r, 'identificadorEvt').map((i) => ({ id: texto(i, 'id'), nrRec: texto(i, 'nrRec') })),
  }
}

export function lerDownload(xml) {
  const doc = lerXml(xml)
  const r = primeiro(doc, 'download')
  if (!r) throw new Error(falhaSoap(xml) || 'Resposta do download não reconhecida.')
  const status = filho(r, 'status') || primeiro(r, 'status')
  const arquivos = todos(r, 'arquivo').map((a) => {
    const evt = filho(a, 'evt')
    const rec = filho(a, 'rec')
    const raizEvt = evt ? filhos(evt)[0] : null
    const raizRec = rec ? filhos(rec)[0] : null
    return {
      cdResposta: texto(filho(a, 'status'), 'cdResposta'),
      descResposta: texto(filho(a, 'status'), 'descResposta'),
      id: evt?.getAttribute('Id') || '',
      xml: raizEvt ? paraTexto(raizEvt) : '',
      nrRecibo: rec?.getAttribute('nrRec') || (raizRec ? texto(raizRec, 'nrRecibo') : ''),
      dhProcessamento: raizRec ? texto(raizRec, 'dhProcessamento') : '',
    }
  })
  return { cdResposta: texto(status, 'cdResposta'), descResposta: texto(status, 'descResposta'), arquivos }
}

// ---------- Leitura dos eventos ----------

export function lerRubrica(xml) {
  const evt = elementoDoEvento(lerXml(xml))
  const ide = primeiro(evt, 'ideRubrica')
  const dados = primeiro(evt, 'dadosRubrica')
  return {
    codRubr: texto(ide, 'codRubr'),
    ideTabRubr: texto(ide, 'ideTabRubr'),
    iniValid: texto(ide, 'iniValid'),
    dscRubr: texto(dados, 'dscRubr'),
    natRubr: texto(dados, 'natRubr'),
    tpRubr: texto(dados, 'tpRubr'), // 1 provento, 2 desconto, 3 informativa, 4 informativa dedutora
    codIncCP: texto(dados, 'codIncCP'),
    codIncFGTS: texto(dados, 'codIncFGTS'),
    exclusao: Boolean(primeiro(evt, 'exclusao')),
  }
}

const ideEventoDe = (evt) => {
  const ide = filho(evt, 'ideEvento')
  return {
    indRetif: textoFilho(ide, 'indRetif'),
    indApuracao: textoFilho(ide, 'indApuracao'),
    perApur: textoFilho(ide, 'perApur'),
  }
}

export function lerRemuneracao(xml) {
  const evt = elementoDoEvento(lerXml(xml))
  const trab = filho(evt, 'ideTrabalhador')
  return {
    id: evt.getAttribute('Id'),
    ...ideEventoDe(evt),
    cpfTrab: textoFilho(trab, 'cpfTrab'),
    demonstrativos: todos(evt, 'dmDev').map((dm) => ({
      ideDmDev: textoFilho(dm, 'ideDmDev'),
      codCateg: textoFilho(dm, 'codCateg'),
      matricula: texto(dm, 'matricula'),
      itens: todos(dm, 'itensRemun').map((i) => ({
        codRubr: textoFilho(i, 'codRubr'),
        ideTabRubr: textoFilho(i, 'ideTabRubr'),
        qtdRubr: textoFilho(i, 'qtdRubr'),
        vrRubr: Number(textoFilho(i, 'vrRubr') || 0),
      })),
    })),
  }
}

export function lerPagamento(xml) {
  const evt = elementoDoEvento(lerXml(xml))
  const benef = filho(evt, 'ideBenef')
  return {
    id: evt.getAttribute('Id'),
    ...ideEventoDe(evt),
    cpfBenef: textoFilho(benef, 'cpfBenef'),
    pagamentos: todos(evt, 'infoPgto').map((p) => ({
      dtPgto: textoFilho(p, 'dtPgto'),
      tpPgto: textoFilho(p, 'tpPgto'),
      perRef: textoFilho(p, 'perRef'),
      ideDmDev: textoFilho(p, 'ideDmDev'),
      vrLiq: Number(textoFilho(p, 'vrLiq') || 0),
    })),
  }
}

export function lerFechamento(xml) {
  const evt = elementoDoEvento(lerXml(xml))
  const info = filho(evt, 'infoFech')
  const flags = {}
  for (const f of filhos(info)) flags[nome(f)] = String(f.textContent || '').trim()
  return { id: evt.getAttribute('Id'), ...ideEventoDe(evt), infoFech: flags }
}

// ---------- Evento novo a partir do anterior ----------

const formatarValor = (v) => (Math.round(Number(v) * 100) / 100).toFixed(2)

/**
 * Copia um evento periódico (S-1200, S-1210, S-1299) para outro período: novo Id, período,
 * evento original (indRetif 1, sem recibo), ambiente e aplicativo do empregador. A assinatura
 * antiga sai. Os ajustes de cada tipo vêm em `ajustar(evt)`.
 */
export function copiarEvento(xmlAnterior, { id, perApur, ambiente, ajustar }) {
  const doc = lerXml(xmlAnterior)
  for (const s of todos(doc, 'Signature')) remover(s)
  const evt = elementoDoEvento(doc)
  evt.setAttribute('Id', id)
  const ide = filho(evt, 'ideEvento')
  if (!ide) throw new Error('Evento sem ideEvento.')
  const indRetif = filho(ide, 'indRetif')
  if (indRetif) definirTexto(ide, indRetif, '1')
  remover(filho(ide, 'nrRecibo'))
  if (perApur) definirTexto(ide, filho(ide, 'perApur'), perApur)
  definirTexto(ide, filho(ide, 'tpAmb'), tpAmbDe(ambiente))
  definirTexto(ide, filho(ide, 'procEmi'), '1')
  definirTexto(ide, filho(ide, 'verProc'), VERSAO_PORTAL)
  ajustar?.(evt)
  return paraTexto(doc.documentElement)
}

// S-1200: troca os valores das rubricas (por demonstrativo e código) e, se pedido, o ideDmDev.
export function ajustarRemuneracao(valores, novosIdeDmDev = {}) {
  return (evt) => {
    for (const dm of todos(evt, 'dmDev')) {
      const ideAntigo = textoFilho(dm, 'ideDmDev')
      const porRubrica = valores[ideAntigo] || {}
      for (const item of todos(dm, 'itensRemun')) {
        const cod = textoFilho(item, 'codRubr')
        if (porRubrica[cod] === undefined) continue
        const v = Number(porRubrica[cod])
        if (!(v >= 0)) throw new Error(`Valor inválido na rubrica ${cod}.`)
        definirTexto(item, filho(item, 'vrRubr'), formatarValor(v))
      }
      // Rubricas zeradas saem do evento (o eSocial não aceita vrRubr 0 na maioria das rubricas).
      for (const item of todos(dm, 'itensRemun')) {
        if (Number(textoFilho(item, 'vrRubr')) === 0) remover(item)
      }
      if (novosIdeDmDev[ideAntigo]) definirTexto(dm, filho(dm, 'ideDmDev'), novosIdeDmDev[ideAntigo])
    }
  }
}

// S-1210: um pagamento por demonstrativo, com data, período de referência e líquido.
export function ajustarPagamento(pagamentos) {
  return (evt) => {
    const existentes = todos(evt, 'infoPgto')
    if (!existentes.length) throw new Error('S-1210 anterior sem infoPgto.')
    const modelo = existentes[0]
    for (const p of existentes) remover(p)
    const pai = filho(evt, 'ideBenef')
    for (const p of pagamentos) {
      const novo = modelo.cloneNode(true)
      definirTexto(novo, filho(novo, 'dtPgto'), p.dtPgto)
      if (p.tpPgto) definirTexto(novo, filho(novo, 'tpPgto'), p.tpPgto)
      definirTexto(novo, filho(novo, 'perRef'), p.perRef)
      definirTexto(novo, filho(novo, 'ideDmDev'), p.ideDmDev)
      definirTexto(novo, filho(novo, 'vrLiq'), formatarValor(p.vrLiq))
      pai.appendChild(novo)
    }
  }
}

// S-1299: marca se houve remuneração (S-1200) e pagamento (S-1210) no período.
export function ajustarFechamento({ evtRemun, evtPgtos }) {
  return (evt) => {
    const info = filho(evt, 'infoFech')
    if (!info) throw new Error('S-1299 anterior sem infoFech.')
    if (filho(info, 'evtRemun')) definirTexto(info, filho(info, 'evtRemun'), evtRemun ? 'S' : 'N')
    if (filho(info, 'evtPgtos')) definirTexto(info, filho(info, 'evtPgtos'), evtPgtos ? 'S' : 'N')
  }
}
