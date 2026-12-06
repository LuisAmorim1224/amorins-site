import 'server-only'
import { PASTA_CERTIFICADOS } from '@/lib/nfse'

// Folhas e configuração do eSocial guardadas como arquivos JSON na pasta privada dos
// certificados (só o servidor lê). Assim a folha funciona sem tabela nova no banco.
//   folhas/<cliente>/config.json      { ativo, ambiente, cpfs, rubricas }
//   folhas/<cliente>/<período>.json   uma folha (id = período: AAAA-MM ou AAAA)
const pasta = (clienteId) => `folhas/${clienteId}`
const valido = (perApur) => /^\d{4}(-\d{2})?$/.test(String(perApur))

async function lerJson(supabase, caminho) {
  const { data, error } = await supabase.storage.from(PASTA_CERTIFICADOS).download(caminho)
  if (error || !data) return null
  return JSON.parse(await data.text())
}

async function gravarJson(supabase, caminho, objeto) {
  const { error } = await supabase.storage
    .from(PASTA_CERTIFICADOS)
    .upload(caminho, Buffer.from(JSON.stringify(objeto)), { upsert: true, contentType: 'application/json' })
  if (error) throw new Error(`Não foi possível guardar a folha: ${error.message}`)
}

export async function lerConfigFolha(supabase, clienteId) {
  const c = (await lerJson(supabase, `${pasta(clienteId)}/config.json`)) || {}
  return {
    ativo: c.ativo === true,
    ambiente: c.ambiente === 'producao' ? 'producao' : 'homologacao',
    cpfs: Array.isArray(c.cpfs) ? c.cpfs : [],
    rubricas: Array.isArray(c.rubricas) ? c.rubricas : [], // S-1010 lidos do eSocial na primeira folha
    // Luis autorizou (06/12/2026): com isto ligado, a rotina do dia 8 envia e fecha a folha sem o clique.
    envioAutomatico: c.envioAutomatico === true && c.ambiente === 'producao',
    nomes: c.nomes && typeof c.nomes === 'object' ? c.nomes : {}, // nome de cada empregado, pelo CPF (para o holerite)
  }
}

export const cpfsDoTexto = (texto) => [...new Set(String(texto || '').match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g) || [])].map((c) => c.replace(/\D/g, ''))

export async function salvarConfigFolha(supabase, clienteId, { ativo, ambiente, cpfs = [], rubricas = [], envioAutomatico = false, nomes = {} }) {
  await gravarJson(supabase, `${pasta(clienteId)}/config.json`, {
    ativo: Boolean(ativo),
    ambiente: ambiente === 'producao' ? 'producao' : 'homologacao',
    cpfs,
    rubricas,
    envioAutomatico: Boolean(envioAutomatico) && ambiente === 'producao',
    nomes,
  })
}

export async function lerFolha(supabase, clienteId, perApur) {
  if (!valido(perApur)) return null
  return lerJson(supabase, `${pasta(clienteId)}/${perApur}.json`)
}

// Grava a folha inteira e devolve como ficou.
export async function gravarFolha(supabase, folha) {
  if (!valido(folha.per_apur)) throw new Error('Período inválido.')
  const completa = { ...folha, id: folha.per_apur, atualizado_em: new Date().toISOString() }
  await gravarJson(supabase, `${pasta(folha.cliente_id)}/${folha.per_apur}.json`, completa)
  return completa
}

export async function atualizarFolha(supabase, clienteId, perApur, mudancas) {
  const folha = await lerFolha(supabase, clienteId, perApur)
  if (!folha) throw new Error('Folha não encontrada.')
  return gravarFolha(supabase, { ...folha, ...mudancas })
}

// Folhas mais recentes primeiro.
export async function listarFolhas(supabase, clienteId, limite = 6) {
  const { data } = await supabase.storage.from(PASTA_CERTIFICADOS).list(pasta(clienteId), { limit: 200 })
  const periodos = (data || [])
    .map((a) => a.name.replace(/\.json$/, ''))
    .filter(valido)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, limite)
  return (await Promise.all(periodos.map((p) => lerFolha(supabase, clienteId, p)))).filter(Boolean)
}
