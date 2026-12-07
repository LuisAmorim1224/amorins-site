'use client'

import { useActionState } from 'react'
import { linkWhatsappPara } from '@/lib/cobranca-whatsapp'
import { reais } from '@/lib/formato'
import { mensagemValoresAberto, textoDosValores, totalEmAberto } from '@/lib/valores-aberto'
import { salvarValoresAberto } from '../../acoes'

// Guias sem pagamento (ex.: DAE do eSocial) que o cliente vê na Área do Cliente.
export default function ValoresAberto({ clienteId, itens, contato, hoje }) {
  const [estado, acao, salvando] = useActionState(salvarValoresAberto, {})
  const texto = textoDosValores(itens)
  const aviso = itens.length
    ? linkWhatsappPara(contato.telefone, mensagemValoresAberto({ nome: contato.nome, itens, hoje }))
    : null
  return (
    <form action={acao} className="formulario" key={texto}>
      <input type="hidden" name="cliente_id" value={clienteId} />
      <label>
        Uma linha por guia: mês, valor e vencimento (descrição opcional). Apague a linha quando o cliente pagar.
        <textarea name="valores" rows={Math.max(4, itens.length + 1)} defaultValue={texto} placeholder="04/2026 299,88 20/05/2026 DAE eSocial (INSS e FGTS)" />
      </label>
      {itens.length > 0 && (
        <p className="vazio pequeno">
          Total em aberto: <strong>{reais(totalEmAberto(itens))}</strong> (sem juros e multa).
        </p>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar valores em aberto'}</button>
        {aviso && (
          <a href={aviso} target="_blank" rel="noreferrer" className="botao botao-whatsapp">
            Avisar o cliente pelo WhatsApp
          </a>
        )}
      </div>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      {estado?.ok && <p className="ok">{estado.ok}</p>}
    </form>
  )
}
