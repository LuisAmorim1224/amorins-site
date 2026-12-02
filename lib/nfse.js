import 'server-only'
import { Ambiente, NfseClient, parseNfseXml, parsePfx, ReceitaRejectionError, StatusDistribuicao, TipoDocumento, TipoEvento } from 'open-nfse'
import { cifrar, decifrar } from '@/lib/cifra'
import { PASTA } from '@/lib/documentos'
import { gerarDanfseOficial } from '@/lib/danfse'
import { layoutDe, montarDps } from '@/lib/nfse-dps'
import { sugerirServico } from '@/lib/servicos'

export const PASTA_CERTIFICADOS = 'certificados'

const ambienteDe = (cliente) => (cliente.nfse_ambiente === 'producao' ? Ambiente.Producao : Ambiente.ProducaoRestrita)

// ---------- Certificado A1 ----------

export async function salvarCertificado(supabase, clienteId, pfx, senha) {
  let cert
  try {
    cert = parsePfx(pfx, senha)
  } catch (e) {
    throw new Error(/password|senha|mac/i.test(e.message) ? 'Senha do certificado incorreta.' : `Certificado inválido: ${e.message}`)
  }
  if (cert.expiresOn < new Date()) throw new Error('Este certificado já venceu.')
  const caminho = `${clienteId}.pfx`
  const { error } = await supabase.storage
    .from(PASTA_CERTIFICADOS)
    .upload(caminho, pfx, { upsert: true, contentType: 'application/x-pkcs12' })
  if (error) throw new Error(`Não foi possível guardar o certificado: ${error.message}`)
  const { error: erroCliente } = await supabase
    .from('clientes')
    .update({
      certificado_caminho: caminho,
      certificado_senha: cifrar(senha),
      certificado_validade: cert.expiresOn.toISOString().slice(0, 10),
      certificado_titular: cert.subject.slice(0, 300),
    })
    .eq('id', clienteId)
  if (erroCliente) throw new Error(erroCliente.message)
  return cert
}

async function conexao(supabase, cliente, { soLeitura = false, layout } = {}) {
  if (!cliente.certificado_caminho) throw new Error('O cliente ainda não tem certificado A1 cadastrado.')
  const { data, error } = await supabase.storage.from(PASTA_CERTIFICADOS).download(cliente.certificado_caminho)
  if (error) throw new Error(`Não foi possível ler o certificado: ${error.message}`)
  const doCliente = soLeitura ? { ...cliente, nfse_ambiente: 'producao' } : cliente
  return new NfseClient({
    layout: layout || layoutDe(doCliente),
    // Só leitura (baixar notas já emitidas) é sempre na produção, onde estão as notas de verdade;
    // emitir segue o ambiente do cadastro do cliente.
    ambiente: soLeitura ? Ambiente.Producao : ambienteDe(cliente),
    certificado: { pfx: Buffer.from(await data.arrayBuffer()), password: decifrar(cliente.certificado_senha) },
    timeoutMs: 45_000,
  })
}

// A primeira conexão com o Emissor Nacional costuma cair (ECONNRESET) antes de qualquer
// resposta. Só nesses erros de conexão tenta de novo, até 4 vezes, esperando um pouco mais a cada vez.
const quedaDeConexao = (e) =>
  /ECONNRESET|ETIMEDOUT|ECONNREFUSED|EPIPE|socket hang up|UND_ERR_SOCKET|other side closed|Erro de rede/i.test(
    `${e?.message} ${e?.code} ${e?.cause?.code} ${e?.cause?.message}`,
  )
async function comReconexao(chamada, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      return await chamada()
    } catch (e) {
      if (i >= tentativas || !quedaDeConexao(e)) throw e
      await new Promise((ok) => setTimeout(ok, 1500 * i))
    }
  }
}

// ---------- Escolha do serviço ----------

export async function sugerirServicoDoPedido(supabase, clienteId, descricao) {
  const [{ data: servicos }, { data: historico }] = await Promise.all([
    supabase.from('servicos_nota').select('*').eq('cliente_id', clienteId).order('nome'),
    supabase
      .from('historico_notas')
      .select('descricao, cod_trib_nac, numero, data_emissao')
      .eq('cliente_id', clienteId)
      .order('data_emissao', { ascending: false })
      .limit(300),
  ])
  return sugerirServico(descricao, servicos || [], historico || [])
}

// ---------- Emissão ----------

async function municipioDoCep(cep) {
  const r = await fetch(`https://viacep.com.br/ws/${String(cep).replace(/\D/g, '')}/json/`, {
    signal: AbortSignal.timeout(10_000),
  })
  const dados = r.ok ? await r.json() : null
  if (!dados?.ibge) throw new Error('CEP da obra não encontrado.')
  return dados.ibge
}

// Nome do PDF da nota. Muda junto com o modelo do DANFSe: a próxima importação refaz os PDFs
// das notas que ainda estão no modelo antigo.
const LIMITE_ARQUIVOS_MS = 200_000

export const nomePdfNota = (base) => `${base} - DANFSe.pdf`

async function guardarArquivo(supabase, clienteId, nome, conteudo, contentType) {
  const caminho = `${clienteId}/${nome}`
  const { error } = await supabase.storage.from(PASTA).upload(caminho, conteudo, { upsert: true, contentType })
  if (error) throw new Error(error.message)
  await supabase.from('documentos_info').upsert({ caminho, cliente_id: clienteId, tipo: 'nota_fiscal', origem: 'escritorio' })
  return caminho
}

// E1235 = o XML não bate com o esquema (XSD) que o Emissor Nacional está usando. Acontece quando a
// data de troca de leiaute (NT 004 → NT 009) muda: aí vale tentar de novo no outro leiaute.
// A DPS recusada no esquema não gera nota, então reenviar com o mesmo número é seguro.
const recusaDeLeiaute = (e) =>
  e instanceof ReceitaRejectionError && (e.mensagens?.length ? e.mensagens : [e]).some((m) => m.codigo === 'E1235')
const outroLeiaute = (layout) => (layout === 'nt009' ? 'nt004' : 'nt009')

function mensagemDeErro(e) {
  if (e instanceof ReceitaRejectionError) {
    // Todas as mensagens, com o complemento: é ele que diz qual campo o Emissor Nacional recusou.
    const lista = (e.mensagens?.length ? e.mensagens : [e]).map(
      (m) => `[${m.codigo}] ${String(m.descricao || '').replace(/\.+$/, '')}${m.complemento ? ` (${m.complemento})` : ''}`,
    )
    return `Recusada pelo Emissor Nacional: ${lista.join('; ')}.`
  }
  return e?.message || 'Erro desconhecido ao emitir.'
}

/**
 * Emite a NFS-e de um pedido no Emissor Nacional, guarda XML e PDF na pasta do cliente
 * e lança a nota na prévia de impostos. Em erro, o pedido fica com status "erro" e a mensagem.
 */
export async function emitirPedido(supabase, pedidoId) {
  const { data: pedido } = await supabase.from('pedidos_nota').select('*').eq('id', pedidoId).single()
  if (!pedido || !['pendente', 'erro'].includes(pedido.status)) throw new Error('Pedido não encontrado ou já resolvido.')
  if (!pedido.servico_id) throw new Error('Escolha o serviço (código) da nota antes de emitir.')
  const [{ data: cliente }, { data: servico }] = await Promise.all([
    supabase.from('clientes').select('*').eq('id', pedido.cliente_id).single(),
    supabase.from('servicos_nota').select('*').eq('id', pedido.servico_id).single(),
  ])
  if (!cliente?.nfse_ativa) throw new Error('Emissão automática desligada para este cliente.')

  const falhar = async (mensagem) => {
    await supabase
      .from('pedidos_nota')
      .update({ status: 'erro', erro_emissao: mensagem, atualizado_em: new Date().toISOString() })
      .eq('id', pedidoId)
    return { erro: mensagem }
  }

  let nfse
  try {
    const obraMunicipio = servico.exige_obra && pedido.obra_cep ? await municipioDoCep(pedido.obra_cep) : undefined
    // O número da DPS fica gravado no pedido: se a rede cair, reenviar usa o mesmo número
    // e o Emissor Nacional não duplica a nota.
    let nDPS = pedido.n_dps
    if (!nDPS) {
      const { data, error } = await supabase.rpc('proximo_ndps', { p_cliente: cliente.id })
      if (error || !data) throw new Error(`Não foi possível numerar a DPS: ${error?.message || 'sem retorno'}`)
      nDPS = data
      await supabase.from('pedidos_nota').update({ n_dps: nDPS }).eq('id', pedidoId)
    }
    // Reenviar a mesma DPS é seguro: o Emissor Nacional identifica a nota pelo Id da DPS e não duplica.
    const emitir = async (layout) => {
      const dps = montarDps({ cliente, servico, pedido, nDPS, obraMunicipio, layout })
      await nfse?.close().catch(() => {})
      nfse = await conexao(supabase, cliente, { layout })
      return comReconexao(() => nfse.emitirDpsPronta(dps, { skipCepValidation: true }))
    }
    const layout = layoutDe(cliente)
    let r
    try {
      r = await emitir(layout)
    } catch (e) {
      if (!recusaDeLeiaute(e)) throw e
      console.warn(`Leiaute ${layout} recusado (E1235); tentando ${outroLeiaute(layout)}.`)
      r = await emitir(outroLeiaute(layout))
    }

    const numero = r.nfse.infNFSe.nNFSe
    const hoje = new Date().toISOString().slice(0, 10)
    // Nota de teste ganha prefixo no nome: não se confunde com a nota de verdade de mesmo número.
    const base = `${cliente.nfse_ambiente === 'producao' ? '' : 'TESTE homologacao - '}NFS-e ${numero}`
    const caminhoXml = await guardarArquivo(supabase, cliente.id, `${base}.xml`, r.xmlNfse, 'application/xml')
    let caminhoPdf = caminhoXml
    try {
      const pdf = await gerarDanfseOficial(r.nfse)
      caminhoPdf = await guardarArquivo(supabase, cliente.id, nomePdfNota(base), pdf, 'application/pdf')
    } catch (e) {
      console.error('DANFSe não gerado (a nota foi emitida):', e)
    }

    await supabase
      .from('pedidos_nota')
      .update({
        status: 'emitida',
        numero_nota: numero,
        chave_acesso: r.chaveAcesso,
        erro_emissao: null,
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', pedidoId)
    // Nota de homologação não tem valor fiscal: não entra no gráfico, na prévia nem no histórico.
    if (cliente.nfse_ambiente === 'producao') {
      await supabase.from('notas_emitidas').insert({
        cliente_id: cliente.id,
        numero,
        data_emissao: hoje,
        valor: pedido.valor,
        tomador: pedido.tomador_nome,
        caminho_arquivo: caminhoPdf,
        caminho_xml: caminhoXml,
        chave_acesso: r.chaveAcesso,
        pedido_id: pedido.id,
        lancada_por: 'escritorio',
      })
      await supabase.from('historico_notas').upsert(
        {
          cliente_id: cliente.id,
          chave_acesso: r.chaveAcesso,
          numero,
          data_emissao: hoje,
          descricao: pedido.descricao,
          cod_trib_nac: servico.cod_trib_nac,
          cod_nbs: servico.cod_nbs,
          valor: pedido.valor,
          tomador: pedido.tomador_nome,
          origem: 'portal',
        },
        { onConflict: 'chave_acesso' },
      )
    }
    const homologacao = cliente.nfse_ambiente !== 'producao' ? ' (HOMOLOGAÇÃO, sem valor fiscal)' : ''
    return { ok: `NFS-e nº ${numero} emitida${homologacao}. XML e PDF estão nos documentos do cliente.` }
  } catch (e) {
    console.error('Erro ao emitir NFS-e:', e)
    return falhar(mensagemDeErro(e))
  } finally {
    await nfse?.close().catch(() => {})
  }
}

// ---------- Notas anteriores do Emissor Nacional ----------

const numeros = (v) => String(v || '').replace(/\D/g, '')

/**
 * Baixa do Ambiente de Dados Nacional as notas que o cliente já emitiu (inclusive as feitas
 * à mão no site do gov.br) e guarda descrição + código de cada uma. Cria os serviços que
 * ainda não estão cadastrados.
 */
const CANCELAMENTOS = new Set([
  TipoEvento.Cancelamento,
  TipoEvento.CancelamentoPorSubstituicao,
  TipoEvento.CancelamentoDeferidoAnaliseFiscal,
  TipoEvento.CancelamentoPorOficio,
])

export async function importarNotasAnteriores(supabase, clienteId, { paginas = 20 } = {}) {
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', clienteId).single()
  const cnpj = numeros(cliente?.cpf_cnpj)
  const inicio = Date.now()
  const nfse = await conexao(supabase, cliente, { soLeitura: true })
  // Sempre do começo: são poucas notas por cliente e assim os cancelamentos também entram.
  let nsu = 0
  const notas = []
  const canceladas = new Set()
  const vistos = { documentos: 0, nfse: 0, comoTomador: 0 }
  const buscar = (ultimoNsu) => comReconexao(() => nfse.fetchByNsu({ ultimoNsu, lote: true, cnpjConsulta: cnpj }))
  try {
    for (let i = 0; i < paginas; i++) {
      const r = await buscar(nsu)
      if (r.status === StatusDistribuicao.Rejeicao) {
        const erros = r.erros.map((e) => `[${e.codigo}] ${e.descricao}${e.complemento ? ` (${e.complemento})` : ''}`).join('; ')
        throw new Error(`O Emissor Nacional recusou a consulta: ${erros || 'sem detalhe'}`)
      }
      vistos.documentos += r.documentos.length
      for (const doc of r.documentos) {
        if (doc.tipoDocumento === TipoDocumento.Evento && CANCELAMENTOS.has(doc.tipoEvento)) canceladas.add(doc.chaveAcesso)
        if (doc.tipoDocumento !== TipoDocumento.Nfse) continue
        vistos.nfse++
        const nfseDoc = parseNfseXml(doc.xmlDocumento)
        const inf = nfseDoc.infNFSe
        if (numeros(inf.emit.identificador.CNPJ) !== cnpj) {
          vistos.comoTomador++ // nota em que o cliente é só tomador
          continue
        }
        const dps = inf.DPS.infDPS
        notas.push({
          cliente_id: clienteId,
          chave_acesso: doc.chaveAcesso,
          numero: inf.nNFSe,
          data_emissao: dps.dCompet.toISOString().slice(0, 10),
          descricao: dps.serv.cServ.xDescServ,
          cod_trib_nac: dps.serv.cServ.cTribNac,
          cod_nbs: dps.serv.cServ.cNBS || null,
          _mun: dps.serv.cServ.cTribMun || null,
          valor: dps.valores.vServPrest.vServ,
          tomador: dps.toma?.xNome || null,
          origem: 'emissor_nacional',
          _nome: inf.xTribNac,
          _obra: Boolean(dps.serv.obra),
          _xml: doc.xmlDocumento,
          _doc: nfseDoc,
        })
      }
      if (r.ultimoNsu === nsu || !r.documentos.length) break
      nsu = r.ultimoNsu
    }
  } catch (e) {
    await nfse.close().catch(() => {})
    throw e
  }

  const validas = notas.filter((n) => !canceladas.has(n.chave_acesso))
  if (canceladas.size) {
    await supabase.from('historico_notas').delete().eq('cliente_id', clienteId).in('chave_acesso', [...canceladas])
    await supabase.from('notas_emitidas').delete().eq('cliente_id', clienteId).in('chave_acesso', [...canceladas])
  }
  if (validas.length) {
    const { error } = await supabase
      .from('historico_notas')
      .upsert(validas.map(({ _nome, _obra, _mun, _xml, _doc, ...n }) => n), { onConflict: 'chave_acesso' })
    if (error) throw new Error(error.message)

    // Também entram nas notas emitidas: é delas que saem o gráfico dos meses e a prévia de impostos.
    // Não duplica nota já lançada à mão (mesmo número) nem já importada (mesma chave).
    const { data: jaLancadas } = await supabase.from('notas_emitidas').select('chave_acesso, numero').eq('cliente_id', clienteId)
    const chaves = new Set((jaLancadas || []).map((n) => n.chave_acesso).filter(Boolean))
    const numerosLancados = new Set((jaLancadas || []).map((n) => String(n.numero || '').replace(/^0+/, '')).filter(Boolean))
    const novas = validas
      .filter((n) => !chaves.has(n.chave_acesso) && !numerosLancados.has(String(n.numero || '').replace(/^0+/, '')))
      .map((n) => ({
        cliente_id: clienteId,
        numero: n.numero,
        data_emissao: n.data_emissao,
        valor: n.valor,
        tomador: n.tomador,
        chave_acesso: n.chave_acesso,
        lancada_por: 'escritorio',
      }))
    if (novas.length) {
      const { error: erroNotas } = await supabase.from('notas_emitidas').insert(novas)
      if (erroNotas) throw new Error(erroNotas.message)
    }
  }
  await supabase.from('clientes').update({ nfse_ultimo_nsu: nsu }).eq('id', clienteId)

  // Serviço novo para cada código que aparece nas notas e ainda não está cadastrado.
  const { data: existentes } = await supabase.from('servicos_nota').select('cod_trib_nac').eq('cliente_id', clienteId)
  const conhecidos = new Set((existentes || []).map((s) => s.cod_trib_nac))
  const novos = new Map()
  for (const n of notas) {
    if (conhecidos.has(n.cod_trib_nac) || novos.has(n.cod_trib_nac)) continue
    novos.set(n.cod_trib_nac, {
      cliente_id: clienteId,
      nome: (n._nome || `Serviço ${n.cod_trib_nac}`).slice(0, 120),
      cod_trib_nac: n.cod_trib_nac,
      cod_nbs: n.cod_nbs,
      cod_trib_mun: n._mun,
      exige_obra: n._obra,
      retem_iss_tomador_pj: n._obra,
    })
  }
  if (novos.size) await supabase.from('servicos_nota').insert([...novos.values()])
  // Código de tributação municipal usado nas notas (ex.: Salvador): repete na próxima nota do mesmo serviço.
  const munPorCodigo = new Map()
  for (const n of notas) if (n._mun) munPorCodigo.set(n.cod_trib_nac, n._mun)
  for (const [cod, mun] of munPorCodigo) {
    await supabase.from('servicos_nota').update({ cod_trib_mun: mun }).eq('cliente_id', clienteId).eq('cod_trib_nac', cod).is('cod_trib_mun', null)
  }
  // XML e espelho (PDF) de cada nota importada que ainda não tem arquivo: ficam nos documentos
  // do cliente e aparecem para baixar na lista de notas (escritório e cliente).
  // Também refaz o PDF das notas que estão no modelo antigo (nome de arquivo diferente do atual),
  // dentro de um limite de tempo para não passar dos 5 minutos da Vercel: o que faltar fica para
  // o próximo clique ou para a rotina diária.
  let arquivos = 0
  let faltamPdfs = 0
  try {
    const { data: linhas } = await supabase
      .from('notas_emitidas')
      .select('id, chave_acesso, numero, caminho_xml, caminho_arquivo')
      .eq('cliente_id', clienteId)
      .neq('lancada_por', 'cliente')
    const porChave = new Map(validas.map((n) => [n.chave_acesso, n]))
    const porNumero = new Map(validas.map((n) => [String(n.numero || '').replace(/^0+/, ''), n]))
    const pendentes = (linhas || [])
      .map((linha) => ({ linha, n: porChave.get(linha.chave_acesso) || porNumero.get(String(linha.numero || '').replace(/^0+/, '')) }))
      .filter(({ linha, n }) => n && (!linha.caminho_xml || linha.caminho_arquivo !== `${clienteId}/${nomePdfNota(`NFS-e ${n.numero}`)}`))
    for (const [i, { linha, n }] of pendentes.entries()) {
      if (Date.now() - inicio > LIMITE_ARQUIVOS_MS) {
        faltamPdfs = pendentes.length - i
        break
      }
      const base = `NFS-e ${n.numero}`
      const caminhoXml = await guardarArquivo(supabase, clienteId, `${base}.xml`, n._xml, 'application/xml')
      let caminhoPdf = caminhoXml
      try {
        const pdf = await gerarDanfseOficial(n._doc)
        caminhoPdf = await guardarArquivo(supabase, clienteId, nomePdfNota(base), pdf, 'application/pdf')
        // O PDF do modelo antigo sai dos documentos do cliente.
        const antigo = linha.caminho_arquivo
        if (antigo && antigo !== caminhoPdf && antigo !== caminhoXml && antigo.endsWith('.pdf')) {
          await supabase.storage.from(PASTA).remove([antigo])
          await supabase.from('documentos_info').delete().eq('caminho', antigo)
        }
      } catch (e) {
        console.error(`Espelho da nota ${n.numero} não gerado:`, e)
      }
      await supabase
        .from('notas_emitidas')
        .update({ caminho_xml: caminhoXml, caminho_arquivo: caminhoPdf, chave_acesso: n.chave_acesso, data_emissao: n.data_emissao })
        .eq('id', linha.id)
      arquivos++
    }
  } finally {
    await nfse.close().catch(() => {})
  }
  return { notas: validas.length, canceladas: canceladas.size, servicosNovos: novos.size, arquivos, faltamPdfs, ...vistos, ambiente: 'producao' }
}

// Atualiza as notas de todos os clientes com certificado (rotina diária e botão do /admin).
// Só lê o Emissor Nacional: não emite nem altera nada lá.
export async function atualizarNotasDeTodos(supabase) {
  const { data: clientes, error } = await supabase.from('clientes').select('id, nome, certificado_caminho, certificado_validade').order('nome')
  if (error) throw new Error(error.message)
  const hoje = new Date().toISOString().slice(0, 10)
  const resultado = { atualizados: [], semCertificado: [], vencidos: [], erros: [] }
  for (const c of clientes || []) {
    if (!c.certificado_caminho) {
      resultado.semCertificado.push(c.nome)
      continue
    }
    if (c.certificado_validade && c.certificado_validade < hoje) {
      resultado.vencidos.push(c.nome)
      continue
    }
    try {
      const r = await importarNotasAnteriores(supabase, c.id)
      resultado.atualizados.push({ nome: c.nome, notas: r.notas })
    } catch (e) {
      console.error(`Erro ao atualizar notas de ${c.nome}:`, e)
      resultado.erros.push({ nome: c.nome, erro: e.message })
    }
  }
  return resultado
}

// Diagnóstico (só leitura): o município do cliente tem cada código de serviço parametrizado
// hoje, na homologação e na produção? Responde o E0312 ("código não administrado pelo município").
export async function conferirCodigosNoMunicipio(supabase, clienteId) {
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', clienteId).single()
  const { data: servicos } = await supabase.from('servicos_nota').select('cod_trib_nac, nome').eq('cliente_id', clienteId).order('cod_trib_nac')
  const municipio = cliente.nfse_municipio || '2927408'
  const hoje = new Date().toISOString().slice(0, 10)
  const linhas = []
  for (const ambiente of ['homologacao', 'producao']) {
    const nfse = await conexao(supabase, { ...cliente, nfse_ambiente: ambiente })
    const nome = ambiente === 'producao' ? 'Produção' : 'Homologação'
    try {
      const conv = await comReconexao(() => nfse.consultarConvenio(municipio, { useCache: false })).catch((e) => ({ mensagem: e.message }))
      const p = conv.parametrosConvenio
      linhas.push(`${nome} · convênio do município ${municipio}: ${p ? `aderente ao Emissor Nacional = ${p.aderenteEmissorNacional}, ao ambiente nacional = ${p.aderenteAmbienteNacional}` : conv.mensagem || 'sem dados'}`)
      for (const s of servicos || []) {
        const c = s.cod_trib_nac
        const pontos = `${c.slice(0, 2)}.${c.slice(2, 4)}.${c.slice(4, 6)}`
        // A API não documenta o formato; testa os usuais e mostra o que cada um respondeu.
        const tentativas = [`${c}000`, `${pontos}.000`, pontos, c]
        let achou = null
        let ultima = ''
        for (const codigo of tentativas) {
          const r = await comReconexao(() => nfse.consultarAliquota(municipio, codigo, hoje, { useCache: false })).catch((e) => ({ mensagem: e.message, aliquotas: {} }))
          const lista = Object.values(r.aliquotas || {}).flat()
          if (lista.length) {
            achou = `${codigo}: alíquota ${lista.map((a) => `${a.aliquota ?? '?'}% desde ${a.dataInicioVigencia?.toISOString?.().slice(0, 10) || '?'}`).join(', ')}`
            break
          }
          ultima += `${ultima ? ' | ' : ''}${codigo}: ${r.mensagem || 'não parametrizado'}`
        }
        linhas.push(`${nome} · ${s.cod_trib_nac.replace(/(\d{2})(\d{2})(\d{2})/, '$1.$2.$3')} ${s.nome}: ${achou || ultima}`)
      }
    } finally {
      await nfse.close().catch(() => {})
    }
  }
  return linhas
}
