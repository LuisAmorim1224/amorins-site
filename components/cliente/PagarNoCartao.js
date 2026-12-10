'use client'

import { useActionState, useEffect, useState } from 'react'
import { pagarVencidasNoCartao } from '@/app/cliente/acoes'
import { CARTAO_HONORARIOS, opcoesCartao } from '@/lib/cartao'
import { formatarReais } from '@/lib/obrigacoes-atraso'

// Área do Cliente: mensalidades vencidas pagas no cartão, à vista ou parcelado.
export default function PagarNoCartao({ vencidas }) {
  const [estado, acao, gerando] = useActionState(pagarVencidasNoCartao, {})
  const total = Math.round(vencidas.reduce((t, c) => t + Number(c.value), 0) * 100) / 100
  const opcoes = opcoesCartao(total, CARTAO_HONORARIOS)
  const [n, setN] = useState(opcoes.length)
  const escolhida = opcoes.find((o) => o.parcelas === Number(n)) || opcoes[0]

  useEffect(() => {
    if (estado.url) window.location.href = estado.url
  }, [estado.url])

  return (
    <form action={acao} className="pagar-cartao">
      <p>
        <strong>Pague no cartão de crédito{opcoes.length > 1 ? `, em até ${opcoes.length}x` : ''}</strong>
        <span>
          {vencidas.length === 1 ? 'A mensalidade vencida' : `As ${vencidas.length} mensalidades vencidas`} somam{' '}
          {formatarReais(total)}. No cartão, as taxas da operadora entram no valor.
        </span>
      </p>
      <div className="pagar-cartao-linha">
        <select name="parcelas" value={n} onChange={(e) => setN(e.target.value)}>
          {opcoes.map((o) => (
            <option key={o.parcelas} value={o.parcelas}>
              {o.parcelas === 1 ? 'À vista' : `${o.parcelas}x`} de {formatarReais(o.parcela)} (total {formatarReais(o.total)})
            </option>
          ))}
        </select>
        <button className="botao" disabled={gerando || Boolean(estado.url)}>
          {gerando || estado.url ? 'Abrindo o pagamento...' : `Pagar ${escolhida.parcelas === 1 ? '' : `em ${escolhida.parcelas}x `}no cartão`}
        </button>
      </div>
      {estado.erro && <p className="erro">{estado.erro}</p>}
      {estado.url && <p className="vazio">Se a página não abrir, <a href={estado.url}>clique aqui</a>.</p>}
    </form>
  )
}
