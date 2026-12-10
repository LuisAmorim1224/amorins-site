'use client'

import { useActionState, useEffect, useState } from 'react'
import { consultarCnpj } from '@/app/acoes'
import { linkWhatsapp } from '@/lib/contato'
import { mensagemDiagnostico } from '@/lib/consulta-cnpj'
import { formatarReais, LIMITES_CALCULADORA, orcamentoSimples } from '@/lib/obrigacoes-atraso'

function TabelaOrcamento({ o }) {
  const comPeriodo = o.itens.some((i) => i.periodo)
  const vazio = comPeriodo ? <td className="periodo" /> : null
  return (
    <table>
      <thead>
        <tr><th>Obrigação</th>{comPeriodo && <th className="periodo">Período</th>}<th>Qtd.</th><th>Valor</th></tr>
      </thead>
      <tbody>
        {o.itens.map((i) => (
          <tr key={i.codigo}>
            <td>
              {i.nome}
              <small>{formatarReais(i.precoUnitario)} por {i.unidade}{i.periodo && <span className="so-celular"> · {i.periodo}</span>}</small>
            </td>
            {comPeriodo && <td className="periodo">{i.periodo}</td>}
            <td>{i.quantidade}</td>
            <td>{formatarReais(i.valor)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        {o.desconto > 0 && (
          <>
            <tr><td colSpan={2} className="rotulo-total">Subtotal</td>{vazio}<td>{formatarReais(o.subtotal)}</td></tr>
            <tr className="desconto"><td colSpan={2} className="rotulo-total">Desconto do pacote ({o.percentualDesconto}%)</td>{vazio}<td>− {formatarReais(o.desconto)}</td></tr>
          </>
        )}
        <tr className="total">
          <td colSpan={2} className="rotulo-total">{o.minimoAplicado ? 'Valor mínimo da regularização' : 'Total estimado'}</td>
          {vazio}
          <td>{formatarReais(o.total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

function Estimativa({ e }) {
  return (
    <div className="consulta-estimativa">
      <p className="estimativa-titulo">
        <strong>Estimativa do que falta entregar</strong>
        <span>Obrigações que essa empresa deveria ter entregue desde {e.desde}, pelo regime que aparece na Receita.</span>
      </p>
      <TabelaOrcamento o={e} />
      <p className="estimativa-nota">
        <strong>É uma estimativa.</strong> As declarações que já foram entregues só aparecem no relatório
        do e-CAC: no diagnóstico completo a gente confirma o que realmente falta e o valor pode diminuir.
        Valores para empresa sem movimento ou com pouco movimento. Multas e impostos em atraso não estão
        incluídos e podem ser parcelados.
        {e.estadual && ' Por ser comércio ou indústria, pode haver também obrigações de ICMS no estado, que conferimos no diagnóstico.'}
      </p>
    </div>
  )
}

// CNPJ ativo no MEI ou no Simples: o cliente diz quantas declarações estão atrasadas.
function Calculadora({ tipo, quantidades, mudar, orcamento }) {
  const campos = tipo === 'mei'
    ? [['dasn-simei', 'Anos de DASN-SIMEI (declaração anual do MEI) em atraso']]
    : [['pgdas-d', 'Meses de PGDAS-D em atraso'], ['defis', 'Anos de DEFIS em atraso']]
  return (
    <div className="consulta-estimativa">
      <p className="estimativa-titulo">
        <strong>Tem declaração atrasada? Calcule o valor</strong>
        <span>O CNPJ está ativo, então a regularização é mais simples e mais barata. Informe quantas faltam:</span>
      </p>
      <div className="calculadora-campos">
        {campos.map(([codigo, rotulo]) => (
          <label key={codigo}>
            {rotulo}
            <input
              type="number" min={0} max={LIMITES_CALCULADORA[codigo]} inputMode="numeric" placeholder="0"
              value={quantidades[codigo] ?? ''}
              onChange={(ev) => mudar({ ...quantidades, [codigo]: ev.target.value })}
            />
          </label>
        ))}
      </div>
      {orcamento && <TabelaOrcamento o={orcamento} />}
      <p className="estimativa-nota">
        Valores para empresa sem movimento ou com pouco movimento. Se não souber quantas faltam, a gente
        confere no e-CAC. Impostos (DAS) em atraso não estão incluídos e podem ser parcelados.
      </p>
    </div>
  )
}

// "11222333000181" enquanto digita -> "11.222.333/0001-81"
function mascaraCnpj(e) {
  const n = e.target.value.replace(/\D/g, '').slice(0, 14)
  e.target.value = n
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

export function Resultado({ r, quantidadesIniciais = {} }) {
  const [quantidades, setQuantidades] = useState(quantidadesIniciais)
  const orcamento = r.calculadora ? orcamentoSimples(quantidades) : null
  const whats = linkWhatsapp(mensagemDiagnostico(r, orcamento))
  return (
    <div className="consulta-resultado">
      <p className="consulta-empresa">
        <strong>{r.razaoSocial || 'Empresa'}</strong>
        <span>CNPJ {r.cnpj}{r.municipio ? ` · ${r.municipio}` : ''}</span>
      </p>
      <dl className="consulta-dados">
        <div><dt>Situação na Receita</dt><dd className={r.situacao === 'ATIVA' ? 'bom' : 'ruim'}>{r.situacao}</dd></div>
        <div><dt>Regime</dt><dd>{r.regime}</dd></div>
        {r.abertura && <div><dt>Abertura</dt><dd>{r.abertura}</dd></div>}
      </dl>
      {r.alertas.length > 0 ? (
        <ul className="consulta-alertas">
          {r.alertas.map((a, i) => <li key={i} className={a.nivel}>{a.texto}</li>)}
        </ul>
      ) : (
        <p className="consulta-ok">Nenhum alerta no cadastro público da Receita.</p>
      )}
      {r.estimativa && <Estimativa e={r.estimativa} />}
      {r.calculadora && <Calculadora tipo={r.calculadora} quantidades={quantidades} mudar={setQuantidades} orcamento={orcamento} />}
      <p className="consulta-aviso">
        Esta é a parte pública do cadastro. <strong>Débitos, declarações em atraso, dívida ativa e
        pendências no Simples não aparecem aqui</strong>: eles só são vistos no relatório de situação
        fiscal, que o contador consulta direto no e-CAC.
      </p>
      <a href={whats} className="botao-primario" target="_blank" rel="noreferrer">
        {r.estimativa || orcamento ? 'Quero regularizar: confirmar o orçamento' : 'Quero o diagnóstico completo'}
      </a>
    </div>
  )
}

export default function ConsultaCnpj() {
  const [estado, acao, consultando] = useActionState(consultarCnpj, {})

  // Consulta feita conta como contato no Pixel da Meta (só se o visitante aceitou os cookies).
  useEffect(() => {
    if (estado.resultado) window.fbq?.('track', 'Lead', { content_name: 'consulta-cnpj' })
  }, [estado.resultado])

  return (
    <div className="consulta-cnpj" id="consulta-cnpj">
      <div className="consulta-topo">
        <p className="rotulo">Grátis</p>
        <h3>Consulte a situação do seu CNPJ</h3>
        <p>Veja na hora se o CNPJ está ativo, inapto ou suspenso e se a empresa saiu do Simples ou do MEI.</p>
      </div>
      {estado.resultado ? (
        <Resultado r={estado.resultado} />
      ) : (
        <form action={acao} className="form-recomendacao">
          <label>
            CNPJ da empresa
            <input name="cnpj" required inputMode="numeric" placeholder="00.000.000/0000-00" onChange={mascaraCnpj} />
          </label>
          <div className="duas">
            <label>
              Seu nome
              <input name="nome" required maxLength={80} autoComplete="name" />
            </label>
            <label>
              WhatsApp com DDD
              <input name="whatsapp" required type="tel" maxLength={20} autoComplete="tel" placeholder="(71) 99999-9999" />
            </label>
          </div>
          <label>
            E-mail
            <input name="email" required type="email" maxLength={120} autoComplete="email" />
          </label>
          <label className="armadilha" aria-hidden="true">
            Site
            <input name="site" tabIndex={-1} autoComplete="off" />
          </label>
          <label className="autorizo">
            <input type="checkbox" name="autorizo" required />
            Autorizo a Amorins Contábil a entrar em contato comigo sobre esta consulta. Veja a{' '}
            <a href="/privacidade">política de privacidade</a>.
          </label>
          <button className="botao-primario" disabled={consultando}>
            {consultando ? 'Consultando...' : 'Consultar meu CNPJ'}
          </button>
          {estado.erro && <p className="erro">{estado.erro}</p>}
        </form>
      )}
    </div>
  )
}
