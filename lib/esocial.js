import 'server-only'
import https from 'node:https'
import tls from 'node:tls'
import { parsePfx } from 'open-nfse'
import { decifrar } from '@/lib/cifra'
import { PASTA_CERTIFICADOS } from '@/lib/nfse'
import { RAIZES_ICP_BRASIL } from '@/lib/icp-brasil'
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
  transmissorDoCertificado,
} from '@/lib/esocial-xml'
import { anoDe, ehAnual, mapaDeRubricas, periodoAnterior, proximoPerRef, resumoDemonstrativo, somarMeses, somarMesesNaData, sugerirValores } from '@/lib/folha'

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

// Leitura é sempre na produção, onde estão os eventos de verdade (só lê, não altera nada).
async function identificadores(ctx, tpEvt, perApur) {
  const pedido = assinar(pedidoIdentificadoresEmpregador(ctx.empregador, tpEvt, perApur), ctx.cert)
  const r = lerIdentificadores(
    await chamar(ctx, 'identificadores', 'producao', 'ConsultarIdentificadoresEventosEmpregador', 'consultaEventosEmpregador', pedido),
  )
  // 201 = consulta feita; 202/203 = nenhum evento encontrado.
  if (!['200', '201', '202', '203', ''].includes(r.cdResposta) && !r.eventos.length)
    throw new Error(`eSocial (${r.cdResposta}): ${r.descResposta}`)
  return r.eventos
}

async function identificadoresTabela(ctx, tpEvt) {
  const pedido = assinar(pedidoIdentificadoresTabela(ctx.empregador, tpEvt), ctx.cert)
  const r = lerIdentificadores(
    await chamar(ctx, 'identificadores', 'producao', 'ConsultarIdentificadoresEventosTabela', 'consultaEventosTabela', pedido),
  )
  return r.eventos
}

async function baixar(ctx, ids) {
  const arquivos = []
  for (let i = 0; i < ids.length; i += 10) {
    const pedido = assinar(pedidoDownloadPorId(ctx.empregador, ids.slice(i, i + 10)), ctx.cert)
    const r = lerDownload(await chamar(ctx, 'download', 'producao', 'SolicitarDownloadEventosPorId', 'solicitacao', pedido))
    if (!r.arquivos.length && r.cdResposta && r.cdResposta !== '200') throw new Error(`eSocial (${r.cdResposta}): ${r.descResposta}`)
    arquivos.push(...r.arquivos.filter((a) => a.xml))
  }
  return arquivos
}

// Eventos de um tipo num período, do mais antigo para o mais novo.
async function eventosDoPeriodo(ctx, tpEvt, perApur) {
  const ids = await identificadores(ctx, tpEvt, perApur)
  if (!ids.length) return []
  const arquivos = await baixar(
    ctx,
    ids.map((i) => i.id),
  )
  return arquivos.sort((a, b) => String(a.dhProcessamento).localeCompare(String(b.dhProcessamento)))
}

// Último evento válido de cada trabalhador (a retificação substitui o original).
function ultimoPorCpf(arquivos, ler, campoCpf) {
  const porCpf = new Map()
  for (const a of arquivos) {
    const dados = { ...ler(a.xml), xml: a.xml, nrRecibo: a.nrRecibo }
    porCpf.set(dados[campoCpf], dados)
  }
  return [...porCpf.values()]
}

async function lerPeriodo(ctx, perApur, { pagamentos = true } = {}) {
  const [rem, pg, fech] = await Promise.all([
    eventosDoPeriodo(ctx, 'S-1200', perApur),
    pagamentos && !ehAnual(perApur) ? eventosDoPeriodo(ctx, 'S-1210', perApur) : [],
    eventosDoPeriodo(ctx, 'S-1299', perApur),
  ])
  return {
    remuneracoes: ultimoPorCpf(rem, lerRemuneracao, 'cpfTrab'),
    pagamentos: ultimoPorCpf(pg, lerPagamento, 'cpfBenef'),
    fechamento: fech.length ? { ...lerFechamento(fech[fech.length - 1].xml), xml: fech[fech.length - 1].xml } : null,
  }
}

async function lerRubricas(ctx) {
  const ids = await identificadoresTabela(ctx, 'S-1010')
  if (!ids.length) return []
  const arquivos = await baixar(
    ctx,
    ids.map((i) => i.id),
  )
  return arquivos.map((a) => lerRubrica(a.xml))
}

// ---------- Prévia da folha ----------

const liquidoDo = (remuneracao, ideDmDev, rubricas) => {
  const dm = remuneracao?.demonstrativos.find((d) => d.ideDmDev === ideDmDev)
  return dm ? resumoDemonstrativo(dm.itens, rubricas, anoDe(remuneracao.perApur)).liquido : null
}

/**
 * Monta a prévia da folha de um período (AAAA-MM, ou AAAA para o 13º) a partir da folha anterior
 * que já está no eSocial e guarda como rascunho. Não envia nada.
 */
export async function prepararFolha(supabase, cliente, perApur) {
  if (!/^\d{4}(-\d{2})?$/.test(perApur)) throw new Error('Período inválido.')
  const { data: existente } = await supabase.from('folhas').select('status, lotes').eq('cliente_id', cliente.id).eq('per_apur', perApur).maybeSingle()
  if (existente && (!['rascunho', 'erro'].includes(existente.status) || existente.lotes?.some((l) => l.cdResposta === '201')))
    throw new Error('Esta folha já foi enviada ao eSocial; não dá para refazer a prévia.')
  const ctx = await contexto(supabase, cliente)
  const anual = ehAnual(perApur)
  const anterior = periodoAnterior(perApur)
  const [atual, ant, rubricasLista] = await Promise.all([lerPeriodo(ctx, perApur), lerPeriodo(ctx, anterior), lerRubricas(ctx)])
  if (atual.fechamento) throw new Error(`A folha de ${perApur} já está fechada no eSocial (S-1299 enviado).`)
  if (!ant.remuneracoes.length)
    throw new Error(`Não achei no eSocial a folha de ${anterior} para copiar. Faça essa uma vez no módulo web e tente de novo.`)
  if (!ant.fechamento) throw new Error(`A folha de ${anterior} ainda não foi fechada no eSocial. Feche a anterior primeiro.`)
  const rubricas = mapaDeRubricas(rubricasLista)
  const ano = anoDe(perApur)
  const avisos = []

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
    let doAnoAnterior = []
    if (perApur.endsWith('-12')) doAnoAnterior = (await lerPeriodo(ctx, somarMeses(perApur, -12))).pagamentos
    const remuneracaoAnual = perApur.endsWith('-12') ? (await lerPeriodo(ctx, perApur.slice(0, 4), { pagamentos: false })).remuneracoes : []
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
    ambiente: cliente.esocial_ambiente === 'producao' ? 'producao' : 'homologacao',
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
    atualizado_em: new Date().toISOString(),
  }
  const { data, error } = await supabase
    .from('folhas')
    .upsert(folha, { onConflict: 'cliente_id,per_apur' })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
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
  const eventos = montarEventos(folha, ctx, { fechamento: tipo === 'fechamento' }).map((x) => assinar(x, ctx.cert))
  const lote = loteEventos({ grupo: 3, empregador: ctx.empregador, transmissor: ctx.transmissor, eventos })
  const r = lerRetornoEnvio(await chamar(ctx, 'envio', folha.ambiente, 'EnviarLoteEventos', 'loteEventos', lote))
  const registro = { tipo, enviado_em: new Date().toISOString(), protocolo: r.protocolo, cdResposta: r.cdResposta, descResposta: r.descResposta, ocorrencias: r.ocorrencias, eventos: [] }
  const lotes = [...(folha.lotes || []), registro]
  // 201 = lote recebido; o resultado de cada evento sai na consulta.
  const status = r.cdResposta === '201' ? (tipo === 'fechamento' ? 'fechando' : 'enviada') : 'erro'
  const erro = status === 'erro' ? `Lote recusado (${r.cdResposta}): ${r.descResposta}` : null
  const { data, error } = await supabase
    .from('folhas')
    .update({ lotes, status, erro, atualizado_em: new Date().toISOString() })
    .eq('id', folha.id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

/**
 * Aprovação do Luis: envia os S-1200 e S-1210 da prévia. O S-1299 (fechamento) vai sozinho na
 * consulta seguinte, só depois que o eSocial aceitar todos os eventos da folha.
 */
export async function transmitirFolha(supabase, cliente, folhaId, aprovadoPor) {
  const { data: folha } = await supabase.from('folhas').select('*').eq('id', folhaId).eq('cliente_id', cliente.id).single()
  if (!folha) throw new Error('Folha não encontrada.')
  if (!['rascunho', 'erro'].includes(folha.status) || folha.lotes?.some((l) => l.tipo === 'fechamento' && l.cdResposta === '201'))
    throw new Error('Esta folha já foi enviada.')
  const ctx = await contexto(supabase, cliente, folha.ambiente)
  await supabase.from('folhas').update({ aprovado_por: aprovadoPor, aprovado_em: new Date().toISOString() }).eq('id', folha.id)
  const jaAceita = folha.lotes?.some((l) => l.tipo === 'folha' && l.eventos?.length && l.eventos.every((e) => e.cdResposta === '201'))
  if (!folha.trabalhadores.length && !folha.pagamentos.length) return enviarLote(supabase, folha, ctx, 'fechamento')
  if (jaAceita) return enviarLote(supabase, folha, ctx, 'fechamento')
  return enviarLote(supabase, folha, ctx, 'folha')
}

export async function consultarFolha(supabase, cliente, folhaId) {
  const { data: folha } = await supabase.from('folhas').select('*').eq('id', folhaId).eq('cliente_id', cliente.id).single()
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
  const { data: atualizada, error } = await supabase
    .from('folhas')
    .update({ lotes: folha.lotes, status, erro, atualizado_em: new Date().toISOString() })
    .eq('id', folha.id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  // Folha aceita: agora sim manda o fechamento (S-1299), dentro da mesma aprovação.
  if (todosOk && pendente.tipo === 'folha') return enviarLote(supabase, atualizada, ctx, 'fechamento')
  return atualizada
}

// Valores editados pelo escritório na prévia (antes de aprovar).
export async function salvarValoresFolha(supabase, clienteId, folhaId, valores, datas) {
  const { data: folha } = await supabase.from('folhas').select('*').eq('id', folhaId).eq('cliente_id', clienteId).single()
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
  const { error } = await supabase
    .from('folhas')
    .update({ trabalhadores, pagamentos, status: 'rascunho', erro: null, atualizado_em: new Date().toISOString() })
    .eq('id', folha.id)
  if (error) throw new Error(error.message)
}
