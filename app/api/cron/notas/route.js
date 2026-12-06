import { NextResponse } from 'next/server'
import { atualizarNotasDeTodos } from '@/lib/nfse'
import { prepararFolhasDoMes } from '@/lib/esocial'
import { createAdminClient } from '@/lib/supabase/admin'

// Rotina diária da Vercel (vercel.json): baixa do Emissor Nacional as notas novas de todos os clientes
// com certificado, para o gráfico e a prévia ficarem em dia. Do dia 8 ao 15 também prepara a prévia
// da folha do mês anterior de quem tem a folha ligada no portal. Só lê; não emite nem envia nada.
export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET(request) {
  // Com CRON_SECRET na Vercel, só a rotina (que manda esse segredo) consegue chamar.
  // Sem ele, aceita só a chamada marcada como rotina da Vercel.
  const segredo = process.env.CRON_SECRET
  const autorizado = segredo
    ? request.headers.get('authorization') === `Bearer ${segredo}`
    : /vercel-cron/i.test(request.headers.get('user-agent') || '')
  if (!autorizado) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 })

  const supabase = createAdminClient()
  const r = await atualizarNotasDeTodos(supabase)
  console.log('Notas atualizadas:', JSON.stringify(r))
  let folhas
  try {
    folhas = await prepararFolhasDoMes(supabase)
  } catch (e) {
    folhas = { erros: [e.message] }
  }
  console.log('Prévias de folha:', JSON.stringify(folhas))
  return NextResponse.json({ ...r, folhas })
}
