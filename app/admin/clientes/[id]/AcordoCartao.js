'use client'

import { useActionState, useState } from 'react'
import { negociarAtrasoNoCartao } from '../../acoes'
import { CARTAO_HONORARIOS, opcoesCartao } from '@/lib/cartao'
import { formatarReais } from '@/lib/obrigacoes-atraso'

// Só aparece quando o cliente tem mensalidade vencida (lib/cartao.js).
export default function AcordoCartao({ clienteId, vencidas }) {
  const [estado, acao, enviando] = useActionState(negociarAtrasoNoCartao, {})
  const total = Math.round(vencidas.reduce((t, c) => t + Number(c.value), 0) * 100) / 100
  const opcoes = opcoesCartao(total, CARTAO_HONORARIOS)
  const [n, setN] = useState(opcoes.length)
  const escolhida = opcoes.find((o) => o.parcelas === Number(n)) || opcoes[0]
  return (
    <form action={acao} className="formulario" style={{ marginTop: 12 }}>
      <input type="hidden" name="id" value={clienteId} />
      <p>
        {vencidas.length} mensalidades vencidas somam <strong>{formatarReais(total)}</strong>. No cartão, a taxa
        fica com o cliente.
      </p>
      <label>
        Parcelas
        <select name="parcelas" value={n} onChange={(e) => setN(e.target.value)}>
          {opcoes.map((o) => (
            <option key={o.parcelas} value={o.parcelas}>
              {o.parcelas}x de {formatarReais(o.parcela)} · total {formatarReais(o.total)}
            </option>
          ))}
        </select>
      </label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 'normal' }}>
        <input type="checkbox" name="confirmo" value="sim" required />
        Confirmo: gerar {escolhida.parcelas}x de {formatarReais(escolhida.parcela)} no cartão e apagar no Asaas a(s) {vencidas.length} mensalidade(s) vencida(s).
      </label>
      {estado.erro && <p className="erro">{estado.erro}</p>}
      {estado.ok && <p className="ok">{estado.ok}</p>}
      <div>
        <button disabled={enviando}>{enviando ? 'Gerando...' : 'Gerar acordo no cartão'}</button>
      </div>
    </form>
  )
}
