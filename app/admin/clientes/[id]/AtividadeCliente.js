'use client'

import { useActionState } from 'react'
import { salvarAtividadeCliente } from '../../acoes'

const ROTULOS = { servico: 'Serviço', comercio: 'Comércio', misto: 'Misto (serviço e comércio)', sem_cnae: 'Sem CNAE na ficha' }

// Como o cliente ficou classificado pelos CNAEs, com a opção de corrigir.
export default function AtividadeCliente({ clienteId, atividade }) {
  const [estado, acao, salvando] = useActionState(salvarAtividadeCliente, {})
  return (
    <>
      <p>
        <strong>{atividade.rotulo}</strong>
        {atividade.manual && ` (corrigido pelo escritório; pelos CNAEs seria: ${ROTULOS[atividade.automatica]})`}
        {' · '}
        {atividade.emiteNfse
          ? 'A Área do Cliente mostra "Emitir nota fiscal" e o lançamento de notas de serviço.'
          : 'Só comércio: a Área do Cliente NÃO mostra a parte de notas de serviço.'}
      </p>
      {atividade.cnaes.length > 0 && (
        <ul className="cnaes">
          {atividade.cnaes.map((c) => (
            <li key={`${c.codigo}-${c.principal}`}>
              <span className={`etiqueta ${c.tipo === 'servico' ? 'paga' : 'aberta'}`}>{c.rotulo}</span>{' '}
              <strong>{c.codigo}</strong> {c.descricao}
              {c.principal && ' (principal)'}
            </li>
          ))}
        </ul>
      )}
      <form action={acao} className="formulario" key={atividade.manual ? atividade.classe : ''}>
        <input type="hidden" name="id" value={clienteId} />
        <label>
          Corrigir a classificação
          <select name="atividade" defaultValue={atividade.manual ? atividade.classe : ''}>
            <option value="">Automática pelos CNAEs ({ROTULOS[atividade.automatica]})</option>
            <option value="servico">Serviço</option>
            <option value="misto">Misto (serviço e comércio)</option>
            <option value="comercio">Comércio (sem notas de serviço)</option>
          </select>
        </label>
        <div>
          <button disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
        </div>
        {estado?.erro && <p className="erro">{estado.erro}</p>}
        {estado?.ok && <p className="ok">{estado.ok}</p>}
      </form>
    </>
  )
}
