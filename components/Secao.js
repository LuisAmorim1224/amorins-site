// Caixa do painel que recolhe e expande (sem JavaScript: usa <details>).
// `aberta` diz como a seção começa; o conteúdo continua na página, só fica escondido.
export default function Secao({ titulo, resumo, aberta = false, children }) {
  return (
    <details className="caixa secao" open={aberta}>
      <summary>
        <h2>{titulo}</h2>
        {resumo && <span className="resumo">{resumo}</span>}
      </summary>
      <div className="secao-conteudo">{children}</div>
    </details>
  )
}
