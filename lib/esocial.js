import 'server-only'
import https from 'node:https'
import tls from 'node:tls'
import { parsePfx } from 'open-nfse'
import { decifrar } from '@/lib/cifra'
import { PASTA_CERTIFICADOS } from '@/lib/nfse'
import { RAIZES_ICP_BRASIL } from '@/lib/icp-brasil'
import { gerarHolerite, nomeArquivoHolerite } from '@/lib/holerite'
import { emitirGuiaDctfweb, integraConfigurado } from '@/lib/integra-contador'
import { PASTA as PASTA_DOCUMENTOS } from '@/lib/documentos'
import { atualizarFolha, gravarFolha, lerConfigFolha, lerFolha, salvarConfigFolha } from '@/lib/folha-dados'
import { hojeNaBahia } from '@/lib/vencimento'
import {
  ajustarFechamento,
  ajustarPagamento,
  ajustarRemuneracao,
  assinar,
  copiarEvento,
  empregadorDe,
  enderecoServico,
  envelopeSoap,
  falhaSoap,
  idEvento,
  lerDownload,
  lerFechamento,
  lerIdentificadores,
  lerPagamento,
  lerRemuneracao,
  lerRetornoEnvio,
  lerRetornoProcessamento,
  lerRubrica,
  loteEventos,
  pedidoConsultaLote,
  pedidoDownloadPorId,
  pedidoIdentificadoresEmpregador,
  pedidoIdentificadoresTabela,
  pedidoIdentificadoresTrabalhador,
  tipoDoEvento,
  transmissorDoCertificado,
} from '@/lib/esocial-xml'
import { anoDe, ehAnual, janelasDeRecepcao, mapaDeRubricas, periodoAnterior, proximoPerRef, resumoDemonstrativo, somarMeses, somarMesesNaData, sugerirValores } from '@/lib/folha'

// ---------- Conexão ----------

const CA = [...tls.rootCertificates, RAIZES_ICP_BRASIL]

async function contexto(supabase, cliente, ambienteEnvio) {
  if (!cliente.certificado_caminho) throw new Error('O cliente ainda não tem certificado A1 cadastrado (mesmo campo da nota fiscal).')
  const { data, error } = await supabase.storage.from(PASTA_CERTIFICADOS).download(cliente.certificado_caminho)
  if (error) throw new Error(`Não foi possível ler o certificado: ${error.message}`)
  const cert = parsePfx(Buffer.from(await data.arrayBuffer()), decifrar(cliente.certificado_senha))
  return {
    cert,
    empregador: empregadorDe(cliente.cpf_cnpj),
    transmissor: transmissorDoCertificado(cert.subject, cliente.cpf_cnpj),
    ambienteEnvio: ambienteEnvio === 'producao' ? 'producao' : 'homologacao',
  }
}

function postar(url, acao, corpo, cert) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        key: cert.keyPem,
        cert: cert.certPem,
        ca: CA,
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: `"${acao}"`,
          'Content-Length': Buffer.byteLength(corpo),
        },
        timeout: 45_000,
      },
      (res) => {
        const partes = []
        res.on('data', (c) => partes.push(c))
        res.on('end', () => resolve({ status: res.statusCode, texto: Buffer.concat(partes).toString('utf8') }))
      },
    )
    req.on('timeout', () => req.destroy(new Error('O eSocial demorou demais para responder.')))
    req.on('error', reject)
    req.end(corpo)
  })
}

const quedaDeConexao = (e) => /ECONNRESET|ETIMEDOUT|ECONNREFUSED|EPIPE|socket hang up|demorou demais/i.test(`${e?.message} ${e?.code}`)

async function chamar(ctx, servico, ambiente, metodo, parametro, conteudo) {
  const { url, ns, acao } = enderecoServico(servico, ambiente)
  const acaoCompleta = servico === 'identificadores' || servico === 'download' ? `${acao}${metodo}` : acao
  const corpo = envelopeSoap(ns, metodo, parametro, conteudo)
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await postar(url, acaoCompleta, corpo, ctx.cert)
      if (r.status >= 400 && !/Envelope/.test(r.texto)) throw new Error(`eSocial respondeu HTTP ${r.status}.`)
      const falha = falhaSoap(r.texto)
      if (falha) throw new Error(`eSocial: ${falha}`)
      return r.texto
    } catch (e) {
      if (/certificate|self.signed|unable to (get|verify)/i.test(`${e.message} ${e.code}`))
        throw new Error(`Falha na conexão segura com o eSocial (${e.code || e.message}).`)
      if (tentativa >= 3 || !quedaDeConexao(e)) throw e
      await new Promise((ok) => setTimeout(ok, 1500 * tentativa))
    }
  }
}

// ---------- Leitura no eSocial (download de eventos) ----------
// Sempre na produção, onde estão os eventos de verdade (só lê, não altera nada).
// Regras do eSocial: não funciona do dia 1 ao 7 de cada mês e aceita no máximo 10 acessos por dia
// (consultas + downloads). Por isso o portal só lê o eSocial na primeira folha de cada cliente;
// depois copia os eventos que ele mesmo enviou no mês anterior.

const RESPOSTAS_OK = new Set(['200', '201', '202', '203', ''])

function conferirResposta(r) {
  if (!RESPOSTAS_OK.has(r.cdResposta) && !r.eventos?.length && !r.arquivos?.length) {
    const dica = r.cdResposta === '405' ? ' (limite de 10 consultas por dia; tente amanhã)' : ''
    throw new Error(`eSocial (${r.cdResposta}): ${r.descResposta}${dica}`)
  }
  return r
}

async function idsEmpregador(ctx, tpEvt, perApur) {
  const pedido = assinar(pedidoIdentificadoresEmpregador(ctx.empregador, tpEvt, perApur), ctx.cert)
  const xml = await chamar(ctx, 'identificadores', 'producao', 'ConsultarIdentificadoresEventosEmpregador', 'consultaEventosEmpregador', pedido)
  return conferirResposta(lerIdentificadores(xml)).eventos
}

async function idsTabela(ctx, tpEvt) {
  const pedido = assinar(pedidoIdentificadoresTabela(ctx.empregador, tpEvt), ctx.cert)
  const xml = await chamar(ctx, 'identificadores', 'producao', 'ConsultarIdentificadoresEventosTabela', 'consultaEventosTabela', pedido)
  return conferirResposta(lerIdentificadores(xml)).eventos
}

async function idsTrabalhador(ctx, cpf, dtIni, dtFim) {
  const pedido = assinar(pedidoIdentificadoresTrabalhador(ctx.empregador, cpf, dtIni, dtFim), ctx.cert)
  const xml = await chamar(ctx, 'identificadores', 'producao', 'ConsultarIdentificadoresEventosTrabalhador', 'consultaEventosTrabalhador', pedido)
  return conferirResposta(lerIdentificadores(xml)).eventos
}

async function baixar(ctx, ids) {
  const arquivos = []
  for (let i = 0; i < ids.length; i += 50) {
    const pedido = assinar(pedidoDownloadPorId(ctx.empregador, ids.slice(i, i + 50)), ctx.cert)
    const r = conferirResposta(lerDownload(await chamar(ctx, 'download', 'producao', 'SolicitarDownloadEventosPorId', 'solicitacao', pedido)))
    arquivos.push(...r.arquivos.filter((a) => a.xml))
  }
  return arquivos.sort((a, b) => String(a.dhProcessamento).localeCompare(String(b.dhProcessamento)))
}

// Último evento válido de cada trabalhador (a retificação substitui o original).
function ultimoPorCpf(arquivos, ler, campoCpf) {
  const porCpf = new Map()
  for (const xml of arquivos) {
    const dados = { ...ler(xml), xml }
    porCpf.set(dados[campoCpf], dados)
  }
  return [...porCpf.values()]
}

function montarPeriodo(xmls, perApur) {
  const doPeriodo = xmls.filter((x) => x.perApur === perApur)
  const fech = doPeriodo.filter((x) => x.tipo === 'S-1299')
  return {
    remuneracoes: ultimoPorCpf(
      doPeriodo.filter((x) => x.tipo === 'S-1200').map((x) => x.xml),
      lerRemuneracao,
      'cpfTrab',
    ),
    pagamentos: ultimoPorCpf(
      doPeriodo.filter((x) => x.tipo === 'S-1210').map((x) => x.xml),
      lerPagamento,
      'cpfBenef',
    ),
    fechamento: fech.length ? { ...lerFechamento(fech[fech.length - 1].xml), xml: fech[fech.length - 1].xml } : null,
  }
}

const vazio = () => ({ remuneracoes: [], pagamentos: [], fechamento: null })

// Primeira folha do cliente: lê no eSocial o período anterior (para copiar) e o atual (para não
// repetir). Usa 6 acessos com 1 empregado: rubricas, 2 fechamentos, 2 janelas do trabalhador, download.
async function lerDoEsocial(ctx, cpfs, perApur, anterior) {
  const hoje = hojeNaBahia()
  if (hoje.dia <= 7) throw new Error('O eSocial não libera a consulta de eventos do dia 1 ao 7 de cada mês. Prepare esta prévia a partir do dia 8.')
  if (!cpfs.length) throw new Error('Informe o CPF do empregado na configuração da folha (o eSocial só consulta a folha pelo CPF).')
  const ids = new Set()
  for (const i of await idsTabela(ctx, 'S-1010')) ids.add(i.id)
  for (const p of [anterior, perApur]) for (const i of await idsEmpregador(ctx, 'S-1299', p)) ids.add(i.id)
  for (const cpf of cpfs) for (const j of janelasDeRecepcao(anterior)) for (const i of await idsTrabalhador(ctx, cpf, j.dtIni, j.dtFim)) ids.add(i.id)
  const arquivos = ids.size ? await baixar(ctx, [...ids]) : []
  const xmls = []
  const rubricas = []
  for (const a of arquivos) {
    const tipo = tipoDoEvento(a.xml)
    if (tipo === 'S-1010') rubricas.push(lerRubrica(a.xml))
    else if (['S-1200', 'S-1210', 'S-1299'].includes(tipo)) xmls.push({ tipo, xml: a.xml, perApur: lerFechamento(a.xml).perApur })
  }
  return { rubricas, ant: montarPeriodo(xmls, anterior), atual: montarPeriodo(xmls, perApur) }
}

// Folhas seguintes: copia o que o próprio portal enviou e o eSocial aceitou no período anterior.
function periodoDoPortal(folha) {
  const e = folha?.status === 'fechada' ? folha.enviados : null
  if (!e) return null
  return {
    remuneracoes: (e.remuneracoes || []).map((xml) => ({ ...lerRemuneracao(xml), xml })),
    pagamentos: (e.pagamentos || []).map((xml) => ({ ...lerPagamento(xml), xml })),
    fechamento: e.fechamento ? { ...lerFechamento(e.fechamento), xml: e.fechamento } : null,
  }
}

// ---------- Prévia da folha ----------

const liquidoDo = (remuneracao, ideDmDev, rubricas) => {
  const dm = remuneracao?.demonstrativos.find((d) => d.ideDmDev === ideDmDev)
  return dm ? resumoDemonstrativo(dm.itens, rubricas, anoDe(remuneracao.perApur)).liquido : null
}

/**
 * Monta a prévia da folha de um período (AAAA-MM, ou AAAA para o 13º) a partir da folha anterior
 * e guarda como rascunho. Não envia nada.
 */
export async function prepararFolha(supabase, cliente, perApur) {
  if (!/^\d{4}(-\d{2})?$/.test(perApur)) throw new Error('Período inválido.')
  const existente = await lerFolha(supabase, cliente.id, perApur)
  if (existente && (!['rascunho', 'erro'].includes(existente.status) || existente.lotes?.some((l) => l.cdResposta === '201')))
    throw new Error('Esta folha já foi enviada ao eSocial; não dá para refazer a prévia.')
  const config = await lerConfigFolha(supabase, cliente.id)
  const ctx = await contexto(supabase, cliente)
  const anual = ehAnual(perApur)
  const anterior = periodoAnterior(perApur)
  const avisos = []

  let ant = periodoDoPortal(await lerFolha(supabase, cliente.id, anterior))
  let atual = vazio()
  let rubricasLista = config.rubricas || []
  if (!ant || !rubricasLista.length) {
    const lido = await lerDoEsocial(ctx, config.cpfs, perApur, anterior)
    ant = lido.ant
    atual = lido.atual
    rubricasLista = lido.rubricas
    await salvarConfigFolha(supabase, cliente.id, { ...config, rubricas: rubricasLista })
  }
  if (atual.fechamento) throw new Error(`A folha de ${perApur} já está fechada no eSocial (S-1299 enviado).`)
  if (!ant.remuneracoes.length)
    throw new Error(
      `Não achei no eSocial a folha de ${anterior} deste CPF para copiar (procurei nos eventos recebidos em ${janelasDeRecepcao(anterior)
        .map((j) => j.dtIni.slice(0, 7))
        .join(' e ')}). Confira o CPF do empregado.`,
    )
  if (!ant.fechamento) throw new Error(`A folha de ${anterior} ainda não foi fechada no eSocial. Feche a anterior primeiro.`)
  const rubricas = mapaDeRubricas(rubricasLista)
  const ano = anoDe(perApur)

  // S-1200: um por trabalhador, copiado do período anterior (pula quem já tem S-1200 no período).
  const jaEnviados = new Set(atual.remuneracoes.map((r) => r.cpfTrab))
  const trabalhadores = []
  for (const r of ant.remuneracoes) {
    if (jaEnviados.has(r.cpfTrab)) {
      avisos.push(`O S-1200 de ${perApur} do CPF ${r.cpfTrab} já está no eSocial; não vou mandar de novo.`)
      continue
    }
    const demonstrativos = r.demonstrativos.map((dm) => {
      const { valores, mudancas } = sugerirValores(dm.itens, rubricas, ano)
      const itens = dm.itens.map((i) => ({ ...i, vrRubr: valores[i.codRubr], rubrica: rubricas[`${i.ideTabRubr}|${i.codRubr}`] || null }))
      return { ...dm, itens, mudancas, resumo: resumoDemonstrativo(itens, rubricas, ano) }
    })
    trabalhadores.push({ cpf: r.cpfTrab, modelo: r.xml, demonstrativos })
  }

  // S-1210 (só nas folhas mensais): pagamentos feitos no mês, repetindo o padrão do mês anterior.
  let pagamentos = []
  if (!anual) {
    const jaPagos = new Set(atual.pagamentos.map((p) => p.cpfBenef))
    if (atual.pagamentos.length) avisos.push('Já existe S-1210 neste período; os pagamentos informados não serão enviados de novo.')
    // Dezembro: o 13º do ano (folha anual já fechada pelo portal) e a data em que foi pago no ano anterior.
    const dezembro = perApur.endsWith('-12')
    const doAnoAnterior = dezembro ? periodoDoPortal(await lerFolha(supabase, cliente.id, somarMeses(perApur, -12)))?.pagamentos || [] : []
    const remuneracaoAnual = dezembro ? periodoDoPortal(await lerFolha(supabase, cliente.id, perApur.slice(0, 4)))?.remuneracoes || [] : []
    if (dezembro && !doAnoAnterior.length) avisos.push('Confira se o pagamento do 13º precisa entrar no S-1210 de dezembro: o portal não tem a folha de dezembro do ano passado para copiar.')
    for (const p of ant.pagamentos) {
      if (jaPagos.has(p.cpfBenef)) continue
      const itens = []
      for (const i of p.pagamentos.filter((x) => !ehAnual(x.perRef))) {
        const perRef = proximoPerRef(i.perRef)
        // Folha do próprio período (vai neste lote) ou de período já enviado (S-1200 anterior).
        const novo = perRef === perApur ? trabalhadores.find((t) => t.cpf === p.cpfBenef) : null
        let vrLiq = null
        let ideDmDev = i.ideDmDev
        if (novo) {
          const dm = novo.demonstrativos.find((d) => d.ideDmDev === i.ideDmDev) || novo.demonstrativos[0]
          ideDmDev = dm.ideDmDev
          vrLiq = dm.resumo.liquido
        } else if (perRef === anterior) {
          const rem = ant.remuneracoes.find((r) => r.cpfTrab === p.cpfBenef)
          const dm = rem?.demonstrativos.find((d) => d.ideDmDev === i.ideDmDev) || rem?.demonstrativos[0]
          ideDmDev = dm?.ideDmDev || i.ideDmDev
          vrLiq = liquidoDo(rem, ideDmDev, rubricas)
        }
        if (vrLiq === null) {
          avisos.push(`Não consegui calcular o líquido pago em ${perApur} referente a ${perRef}; confira o valor.`)
          vrLiq = i.vrLiq
        }
        itens.push({ dtPgto: somarMesesNaData(i.dtPgto, 1), tpPgto: i.tpPgto, perRef, ideDmDev, vrLiq })
      }
      // 13º pago em dezembro: repete a data do ano anterior e usa o S-1200 anual já enviado.
      const anoAnt = doAnoAnterior.find((x) => x.cpfBenef === p.cpfBenef)
      for (const i of anoAnt?.pagamentos.filter((x) => ehAnual(x.perRef)) || []) {
        const rem = remuneracaoAnual.find((r) => r.cpfTrab === p.cpfBenef)
        if (!rem) {
          avisos.push(`O 13º de ${perApur.slice(0, 4)} ainda não foi enviado; envie a folha do 13º antes de fechar dezembro.`)
          continue
        }
        const dm = rem.demonstrativos.find((d) => d.ideDmDev === i.ideDmDev) || rem.demonstrativos[0]
        itens.push({
          dtPgto: somarMesesNaData(i.dtPgto, 12),
          tpPgto: i.tpPgto,
          perRef: perApur.slice(0, 4),
          ideDmDev: dm.ideDmDev,
          vrLiq: liquidoDo(rem, dm.ideDmDev, rubricas),
        })
      }
      if (itens.length) pagamentos.push({ cpf: p.cpfBenef, modelo: p.xml, itens })
    }
    for (const it of pagamentos.flatMap((p) => p.itens))
      if (it.dtPgto.slice(0, 7) !== perApur) avisos.push(`Data de pagamento ${it.dtPgto} fora de ${perApur}; confira.`)
  }

  const folha = {
    cliente_id: cliente.id,
    per_apur: perApur,
    ambiente: config.ambiente,
    status: 'rascunho',
    base: {
      empregador: ctx.empregador,
      anterior,
      fechamentoModelo: ant.fechamento.xml,
      jaTemRemuneracao: atual.remuneracoes.length > 0,
      jaTemPagamento: atual.pagamentos.length > 0,
    },
    trabalhadores,
    pagamentos,
    avisos,
    lotes: [],
    erro: null,
  }
  return gravarFolha(supabase, folha)
}

// ---------- Envio ----------

function montarEventos(folha, ctx, { fechamento }) {
  let seq = 1
  const agora = new Date()
  const proximoId = () => idEvento(ctx.empregador, agora, seq++)
  if (fechamento) {
    const temPgto = folha.pagamentos.length > 0 || folha.base.jaTemPagamento
    const temRem = folha.trabalhadores.length > 0 || folha.base.jaTemRemuneracao
    return [
      copiarEvento(folha.base.fechamentoModelo, {
        id: proximoId(),
        perApur: folha.per_apur,
        ambiente: folha.ambiente,
        ajustar: ajustarFechamento({ evtRemun: temRem, evtPgtos: temPgto }),
      }),
    ]
  }
  const eventos = []
  for (const t of folha.trabalhadores) {
    const valores = Object.fromEntries(t.demonstrativos.map((dm) => [dm.ideDmDev, Object.fromEntries(dm.itens.map((i) => [i.codRubr, i.vrRubr]))]))
    eventos.push(copiarEvento(t.modelo, { id: proximoId(), perApur: folha.per_apur, ambiente: folha.ambiente, ajustar: ajustarRemuneracao(valores) }))
  }
  for (const p of folha.pagamentos) {
    eventos.push(copiarEvento(p.modelo, { id: proximoId(), perApur: folha.per_apur, ambiente: folha.ambiente, ajustar: ajustarPagamento(p.itens) }))
  }
  return eventos
}

async function enviarLote(supabase, folha, ctx, tipo) {
  const semAssinatura = montarEventos(folha, ctx, { fechamento: tipo === 'fechamento' })
  const eventos = semAssinatura.map((x) => assinar(x, ctx.cert))
  // Guarda os eventos enviados: depois de aceitos, viram o modelo da folha do mês seguinte.
  const n = folha.trabalhadores.length
  const enviados =
    tipo === 'fechamento'
      ? { ...(folha.enviados || {}), fechamento: semAssinatura[0] }
      : { ...(folha.enviados || {}), remuneracoes: semAssinatura.slice(0, n), pagamentos: semAssinatura.slice(n) }
  const lote = loteEventos({ grupo: 3, empregador: ctx.empregador, transmissor: ctx.transmissor, eventos })
  const r = lerRetornoEnvio(await chamar(ctx, 'envio', folha.ambiente, 'EnviarLoteEventos', 'loteEventos', lote))
  const registro = { tipo, enviado_em: new Date().toISOString(), protocolo: r.protocolo, cdResposta: r.cdResposta, descResposta: r.descResposta, ocorrencias: r.ocorrencias, eventos: [] }
  const lotes = [...(folha.lotes || []), registro]
  // 201 = lote recebido; o resultado de cada evento sai na consulta.
  const status = r.cdResposta === '201' ? (tipo === 'fechamento' ? 'fechando' : 'enviada') : 'erro'
  const erro = status === 'erro' ? `Lote recusado (${r.cdResposta}): ${r.descResposta}` : null
  return atualizarFolha(supabase, folha.cliente_id, folha.per_apur, { lotes, status, erro, enviados })
}

/**
 * Aprovação do Luis: envia os S-1200 e S-1210 da prévia. O S-1299 (fechamento) vai sozinho na
 * consulta seguinte, só depois que o eSocial aceitar todos os eventos da folha.
 */
export async function transmitirFolha(supabase, cliente, folhaId, aprovadoPor) {
  const folha = await lerFolha(supabase, cliente.id, folhaId)
  if (!folha) throw new Error('Folha não encontrada.')
  if (!['rascunho', 'erro'].includes(folha.status) || folha.lotes?.some((l) => l.tipo === 'fechamento' && l.cdResposta === '201'))
    throw new Error('Esta folha já foi enviada.')
  const ctx = await contexto(supabase, cliente, folha.ambiente)
  Object.assign(folha, await atualizarFolha(supabase, cliente.id, folha.per_apur, { aprovado_por: aprovadoPor, aprovado_em: new Date().toISOString() }))
  const jaAceita = folha.lotes?.some((l) => l.tipo === 'folha' && l.eventos?.length && l.eventos.every((e) => e.cdResposta === '201'))
  if (!folha.trabalhadores.length && !folha.pagamentos.length) return enviarLote(supabase, folha, ctx, 'fechamento')
  if (jaAceita) return enviarLote(supabase, folha, ctx, 'fechamento')
  return enviarLote(supabase, folha, ctx, 'folha')
}

export async function consultarFolha(supabase, cliente, folhaId) {
  const folha = await lerFolha(supabase, cliente.id, folhaId)
  if (!folha) throw new Error('Folha não encontrada.')
  const pendente = [...(folha.lotes || [])].reverse().find((l) => l.cdResposta === '201' && !l.processado)
  if (!pendente) return folha
  const ctx = await contexto(supabase, cliente, folha.ambiente)
  const r = lerRetornoProcessamento(await chamar(ctx, 'consulta', folha.ambiente, 'ConsultarLoteEventos', 'consulta', pedidoConsultaLote(pendente.protocolo)))
  // 101 = lote ainda em processamento.
  if (r.cdResposta === '101') return { ...folha, aguardando: r.tempoEstimado || true }
  pendente.processado = true
  pendente.cdProcessamento = r.cdResposta
  pendente.descProcessamento = r.descResposta
  pendente.eventos = r.eventos
  const todosOk = r.eventos.length > 0 && r.eventos.every((e) => e.cdResposta === '201' || e.cdResposta === '202')
  let status = folha.status
  let erro = null
  if (!todosOk) {
    status = 'erro'
    erro = r.eventos
      .filter((e) => !['201', '202'].includes(e.cdResposta))
      .flatMap((e) => (e.ocorrencias.length ? e.ocorrencias.map((o) => `[${o.codigo}] ${o.descricao}`) : [`[${e.cdResposta}] ${e.descResposta}`]))
      .join(' ')
    if (!erro) erro = `Lote ${r.cdResposta}: ${r.descResposta}`
  } else if (pendente.tipo === 'fechamento') status = 'fechada'
  let atualizada = await atualizarFolha(supabase, cliente.id, folha.per_apur, { lotes: folha.lotes, status, erro })
  if (status === 'fechada') {
    try {
      atualizada = await publicarHolerites(supabase, cliente, atualizada)
    } catch (e) {
      console.error('Holerite não publicado:', e)
    }
  }
  // Folha aceita: agora sim manda o fechamento (S-1299), dentro da mesma aprovação.
  if (todosOk && pendente.tipo === 'folha') return enviarLote(supabase, atualizada, ctx, 'fechamento')
  return atualizada
}

// Folha fechada: gera o holerite de cada empregado e põe na Área do Cliente (Documentos, tipo folha).
export async function publicarHolerites(supabase, cliente, folha) {
  const config = await lerConfigFolha(supabase, cliente.id)
  const competencia = ehAnual(folha.per_apur) ? `${folha.per_apur}-12` : folha.per_apur
  const holerites = []
  for (const t of folha.trabalhadores || []) {
    for (const [i, dm] of (t.demonstrativos || []).entries()) {
      const pdf = await gerarHolerite({
        empregador: { nome: cliente.nome, cnpj: cliente.cpf_cnpj },
        empregado: { nome: config.nomes[t.cpf], cpf: t.cpf },
        perApur: folha.per_apur,
        demonstrativo: dm,
      })
      let nome = nomeArquivoHolerite(folha.per_apur, config.nomes[t.cpf], t.cpf)
      if (i > 0) nome = nome.replace(/\.pdf$/, ` (${i + 1}).pdf`)
      const caminho = `${cliente.id}/${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`
      const { error } = await supabase.storage.from(PASTA_DOCUMENTOS).upload(caminho, pdf, { upsert: true, contentType: 'application/pdf' })
      if (error) throw new Error(error.message)
      const registro = { caminho, cliente_id: cliente.id, tipo: 'folha', origem: 'escritorio', competencia }
      const { error: erroInfo } = await supabase.from('documentos_info').upsert(registro)
      if (erroInfo) await supabase.from('documentos_info').upsert({ caminho, cliente_id: cliente.id, tipo: 'folha', origem: 'escritorio' })
      holerites.push(caminho)
    }
  }
  return atualizarFolha(supabase, cliente.id, folha.per_apur, { holerites, holerites_em: new Date().toISOString() })
}

// Vencimento das guias da folha: dia 20 do mês seguinte (13º: 20/12 do ano).
// Dia 20 que cai em sábado ou domingo é antecipado para a sexta (feriados não entram na conta).
export function vencimentoGuiaFolha(perApur) {
  const base = ehAnual(perApur) ? `${perApur}-12-20` : `${somarMeses(perApur, 1)}-20`
  const d = new Date(`${base}T12:00:00Z`)
  const recuo = { 0: 2, 6: 1 }[d.getUTCDay()] || 0
  d.setUTCDate(d.getUTCDate() - recuo)
  return d.toISOString().slice(0, 10)
}

// Folha fechada: tira a guia (DAE: INSS + FGTS) pela DCTFWeb no Integra Contador e põe na
// Área do Cliente como "Guia de imposto", com vencimento.
export async function publicarGuiaFolha(supabase, cliente, folha) {
  if (folha.status !== 'fechada') throw new Error('A guia só sai depois que a folha fecha no eSocial.')
  if (folha.ambiente !== 'producao') throw new Error('Folha de teste (produção restrita) não gera guia.')
  // Assina o termo de autorização com o certificado do próprio cliente: dispensa procuração no e-CAC.
  const ctx = await contexto(supabase, cliente, folha.ambiente)
  const pdf = await emitirGuiaDctfweb(cliente.cpf_cnpj, folha.per_apur, { nome: cliente.nome, certificado: ctx.cert })
  const competencia = ehAnual(folha.per_apur) ? `${folha.per_apur}-12` : folha.per_apur
  const caminho = `${cliente.id}/${folha.per_apur} DAE INSS e FGTS.pdf`
  const { error } = await supabase.storage.from(PASTA_DOCUMENTOS).upload(caminho, pdf, { upsert: true, contentType: 'application/pdf' })
  if (error) throw new Error(error.message)
  const registro = { caminho, cliente_id: cliente.id, tipo: 'guia', origem: 'escritorio', validade: vencimentoGuiaFolha(folha.per_apur), competencia }
  const { error: erroInfo } = await supabase.from('documentos_info').upsert(registro)
  if (erroInfo) await supabase.from('documentos_info').upsert({ ...registro, competencia: undefined })
  return atualizarFolha(supabase, cliente.id, folha.per_apur, { guia: caminho, guia_em: new Date().toISOString(), erro_guia: null })
}

// Valores editados pelo escritório na prévia (antes de aprovar).
export async function salvarValoresFolha(supabase, clienteId, folhaId, valores, datas) {
  const folha = await lerFolha(supabase, clienteId, folhaId)
  if (!folha || !['rascunho', 'erro'].includes(folha.status)) throw new Error('Esta folha não pode mais ser alterada.')
  if (folha.lotes?.some((l) => l.cdResposta === '201')) throw new Error('Esta folha já foi recebida pelo eSocial; não dá para alterar por aqui.')
  const ano = anoDe(folha.per_apur)
  const rubricasDe = (dm) => Object.fromEntries(dm.itens.filter((i) => i.rubrica).map((i) => [`${i.ideTabRubr}|${i.codRubr}`, i.rubrica]))
  const trabalhadores = folha.trabalhadores.map((t) => ({
    ...t,
    demonstrativos: t.demonstrativos.map((dm) => {
      const itens = dm.itens.map((i) => {
        const v = valores[`${t.cpf}|${dm.ideDmDev}|${i.codRubr}`]
        return v === undefined ? i : { ...i, vrRubr: Math.round(Number(v) * 100) / 100 }
      })
      return { ...dm, itens, resumo: resumoDemonstrativo(itens, rubricasDe(dm), ano) }
    }),
  }))
  const pagamentos = folha.pagamentos.map((p) => ({
    ...p,
    itens: p.itens.map((i, n) => {
      const t = trabalhadores.find((x) => x.cpf === p.cpf)
      const dm = i.perRef === folha.per_apur ? t?.demonstrativos.find((d) => d.ideDmDev === i.ideDmDev) : null
      const dt = datas[`${p.cpf}|${n}`]
      return { ...i, dtPgto: /^\d{4}-\d{2}-\d{2}$/.test(dt || '') ? dt : i.dtPgto, vrLiq: dm ? dm.resumo.liquido : i.vrLiq }
    }),
  }))
  await atualizarFolha(supabase, clienteId, folha.per_apur, { trabalhadores, pagamentos, status: 'rascunho', erro: null })
}

// Rotina diária, do dia 8 ao 15 (o eSocial bloqueia consultas do dia 1 ao 7):
// 1) prepara a folha do mês anterior de cada cliente com a folha ligada no portal;
// 2) se o cliente tem envio automático (autorizado pelo Luis), envia e fecha sozinho, desde que a
//    folha não tenha avisos; com aviso, fica esperando o "Aprovar e enviar";
// 3) acompanha as folhas já enviadas até o fechamento (S-1299 vai depois que a folha é aceita).
// Prepara no máximo uma vez por dia, para não gastar o limite de 10 consultas diárias do eSocial.
export async function prepararFolhasDoMes(supabase, hoje = hojeNaBahia()) {
  const resultado = { preparadas: [], enviadas: [], fechadas: [], aguardando: [], jaExistiam: [], erros: [] }
  if (hoje.dia < 8 || hoje.dia > 15) return resultado
  const perApur = periodoAnterior(`${hoje.ano}-${String(hoje.mes).padStart(2, '0')}`)
  const { data: clientes, error } = await supabase.from('clientes').select('*').not('certificado_caminho', 'is', null)
  if (error) throw new Error(error.message)
  for (const cliente of clientes || []) {
    const config = await lerConfigFolha(supabase, cliente.id)
    if (!config.ativo || !config.cpfs.length) continue
    const nome = `${cliente.nome} (${perApur})`
    try {
      let folha = await lerFolha(supabase, cliente.id, perApur)
      if (!folha) {
        folha = await prepararFolha(supabase, cliente, perApur)
        resultado.preparadas.push(nome)
      } else resultado.jaExistiam.push(nome)

      const podeEnviar =
        config.envioAutomatico && folha.ambiente === 'producao' && folha.status === 'rascunho' && !folha.avisos?.length && !folha.lotes?.length
      if (podeEnviar) {
        folha = await transmitirFolha(supabase, cliente, folha.per_apur, 'envio automático (autorizado pelo Luis)')
        resultado.enviadas.push(nome)
      }
      // Acompanha o que já foi enviado: consulta o lote e, com a folha aceita, manda o fechamento.
      for (let i = 0; i < 4 && folha.status !== 'erro' && folha.status !== 'fechada' && folha.lotes?.length; i++) {
        await new Promise((ok) => setTimeout(ok, 15000))
        folha = await consultarFolha(supabase, cliente, folha.per_apur)
      }
      // Guia: a DCTFWeb do MEI é montada pela Receita alguns minutos depois do fechamento; se ainda
      // não estiver pronta, a rotina tenta de novo no dia seguinte.
      if (folha.status === 'fechada' && !folha.guia && folha.ambiente === 'producao' && integraConfigurado()) {
        try {
          folha = await publicarGuiaFolha(supabase, cliente, folha)
          resultado.guias = [...(resultado.guias || []), nome]
        } catch (e) {
          await atualizarFolha(supabase, cliente.id, folha.per_apur, { erro_guia: e.message })
          resultado.erros.push(`${nome} (guia): ${e.message}`)
        }
      }
      if (folha.status === 'fechada') resultado.fechadas.push(nome)
      else if (folha.status === 'erro') resultado.erros.push(`${nome}: ${folha.erro}`)
      else if (folha.lotes?.length) resultado.aguardando.push(nome)
    } catch (e) {
      resultado.erros.push(`${nome}: ${e.message}`)
    }
  }
  return resultado
}
