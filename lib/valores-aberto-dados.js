import 'server-only'
import { PASTA_CERTIFICADOS } from '@/lib/nfse'

// Valores em aberto guardados como JSON na pasta privada (só o servidor lê):
//   valores-aberto/<cliente>.json   { itens: [{ competencia, valor, vencimento, descricao }], atualizado_em }
const caminho = (clienteId) => `valores-aberto/${clienteId}.json`

export async function lerValoresAberto(supabase, clienteId) {
  const { data, error } = await supabase.storage.from(PASTA_CERTIFICADOS).download(caminho(clienteId))
  if (error || !data) return { itens: [], atualizado_em: null }
  const json = JSON.parse(await data.text())
  return { itens: Array.isArray(json.itens) ? json.itens : [], atualizado_em: json.atualizado_em || null }
}

export async function gravarValoresAberto(supabase, clienteId, itens) {
  const { error } = await supabase.storage
    .from(PASTA_CERTIFICADOS)
    .upload(caminho(clienteId), Buffer.from(JSON.stringify({ itens, atualizado_em: new Date().toISOString() })), {
      upsert: true,
      contentType: 'application/json',
    })
  if (error) throw new Error(`Não foi possível guardar os valores: ${error.message}`)
}
