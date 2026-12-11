'use client'

import { useActionState } from 'react'
import { mudarDiaVencimento } from '../../acoes'

export default function MudarVencimento({ clienteId, diaAtual }) {
  const [estado, acao, enviando] = useActionState(mudarDiaVencimento, {})
  return (
    <form action={acao} className="formulario" style={{ marginBottom: 16 }}>
      <input type="hidden" name="id" value={clienteId} />
      <label>
        Dia do vencimento dos honorários (1 a 28)
        <input name="dia" required inputMode="numeric" type="number" min={1} max={28} defaultValue={diaAtual || 5} />
      </label>
      <p className="vazio">
        Muda também a parcela que já está em aberto (mesmo valor, só a data). Parcela já vencida não muda.
      </p>
      {estado.erro && <p className="erro">{estado.erro}</p>}
      {estado.ok && <p className="ok">{estado.ok}</p>}
      <div>
        <button disabled={enviando}>{enviando ? 'Salvando...' : 'Mudar vencimento'}</button>
      </div>
    </form>
  )
}
