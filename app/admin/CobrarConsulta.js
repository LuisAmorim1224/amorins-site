'use client'

import { useActionState, useState } from 'react'
import { gerarCobrancaConsulta } from './acoes'
import { opcoesCartao } from '@/lib/cartao'
import { formatarReais } from '@/lib/obrigacoes-atraso'

// Gera o link de pagamento (Asaas) do orçamento confirmado com quem consultou o CNPJ no site.
export default function CobrarConsulta({ consulta }) {
  const [estado, acao, gerando] = useActionState(gerarCobrancaConsulta, {})
  const [aberto, setAberto] = useState(false)
  const [valor, setValor] = useState('')
  const numero = Number(String(valor).replace(/\./g, '').replace(',', '.')) || 0
  const opcoes = numero > 0 ? opcoesCartao(numero) : []

  if (consulta.cobranca_url) {
    const texto = `Olá! Segue o link para pagamento da regularização do seu CNPJ: ${consulta.cobranca_url}`
    return (
      <div className="info">
        Cobrança de {formatarReais(consulta.cobranca_valor)} ({consulta.cobranca_forma}) ·{' '}
        <a href={consulta.cobranca_url} target="_blank" rel="noreferrer">abrir link</a> ·{' '}
        <a href={`https://wa.me/${consulta.whatsapp}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">enviar no WhatsApp</a>
      </div>
    )
  }
  if (!aberto) return <button type="button" onClick={() => setAberto(true)}>Gerar link de pagamento</button>
  return (
    <form action={acao} className="form-cobranca-consulta">
      <input type="hidden" name="id" value={consulta.id} />
      <label>
        Valor do orçamento confirmado (R$)
        <input name="valor" required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="600,00" />
      </label>
      <label>
        Forma de pagamento
        <select name="forma" defaultValue="pix-boleto">
          <option value="pix-boleto">Pix ou boleto{numero ? ` · ${formatarReais(numero)}` : ''}</option>
          {opcoes.map((o) => (
            <option key={o.parcelas} value={`cartao-${o.parcelas}x`}>
              Cartão {o.parcelas}x de {formatarReais(o.parcela)} · total {formatarReais(o.total)}
            </option>
          ))}
        </select>
      </label>
      <label className="autorizo">
        <input type="checkbox" name="confirmo" value="sim" required /> Confirmo o valor e quero gerar a cobrança no Asaas
      </label>
      <button disabled={gerando}>{gerando ? 'Gerando...' : 'Gerar cobrança'}</button>
      {estado.erro && <p className="erro">{estado.erro}</p>}
    </form>
  )
}
