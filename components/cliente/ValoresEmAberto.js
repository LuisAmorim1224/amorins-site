import { nomeCompetencia } from '@/lib/arquivos-mes'
import { dataBR, reais } from '@/lib/formato'
import { totalEmAberto, vencido } from '@/lib/valores-aberto'

// Guias que o escritório conferiu e estão sem pagamento registrado (ex.: DAE do eSocial).
export default function ValoresEmAberto({ itens, hoje, atualizadoEm }) {
  return (
    <>
      <p className="vazio">
        Conferimos no eSocial e estas guias estão sem pagamento registrado. Os valores são os originais, sem juros e multa das que já
        venceram. Se você já pagou, envie o comprovante pelo WhatsApp ou em “Enviar arquivos”.
      </p>
      <ul className="lista">
        {itens.map((i) => (
          <li key={i.competencia + i.descricao}>
            <div>
              <strong>{nomeCompetencia(i.competencia)}</strong> · {i.descricao}
              <div className="info">{i.vencimento ? `${vencido(i, hoje) ? 'venceu' : 'vence'} em ${dataBR(i.vencimento)}` : 'vencida'}</div>
            </div>
            <span className={`etiqueta ${vencido(i, hoje) ? 'vencida' : 'aberta'}`}>{reais(i.valor)}</span>
          </li>
        ))}
      </ul>
      <p>
        <strong>Total em aberto: {reais(totalEmAberto(itens))}</strong>
        {atualizadoEm && <span className="vazio pequeno"> · conferido em {dataBR(atualizadoEm)}</span>}
      </p>
    </>
  )
}
