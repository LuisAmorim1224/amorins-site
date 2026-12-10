'use client'

import { useActionState, useEffect, useState } from 'react'
import { consultarCnpj } from '@/app/acoes'
import { CNPJ_ESCRITORIO, linkWhatsapp } from '@/lib/contato'
import { formatarCnpj } from '@/lib/cnpj'
import { opcoesCartao } from '@/lib/cartao'
import { mensagemDiagnostico, mensagemProcuracao } from '@/lib/consulta-cnpj'
import { formatarReais, LIMITES_CALCULADORA, orcamentoCalculadora } from '@/lib/obrigacoes-atraso'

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
      <Pagamento total={e.total} />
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

// Formas de pagamento: Pix/boleto pelo valor do orçamento ou cartão com o custo do parcelamento.
function Pagamento({ total }) {
  const opcoes = opcoesCartao(total)
  const [n, setN] = useState(opcoes.length)
  const escolhida = opcoes.find((o) => o.parcelas === Number(n)) || opcoes[0]
  return (
    <div className="pagamento">
      <p><strong>Pix ou boleto:</strong> {formatarReais(total)} à vista</p>
      <label>
        <strong>Cartão de crédito:</strong>{' '}
        <select value={n} onChange={(ev) => setN(ev.target.value)}>
          {opcoes.map((o) => (
            <option key={o.parcelas} value={o.parcelas}>
              {o.parcelas === 1 ? 'à vista' : `${o.parcelas}x`} de {formatarReais(o.parcela)}
            </option>
          ))}
        </select>{' '}
        <span className="pagamento-total">total {formatarReais(escolhida.total)}</span>
      </label>
      <small>No cartão, as taxas da operadora entram no valor. O link de pagamento é enviado depois que o orçamento for confirmado.</small>
    </div>
  )
}

const CAMPOS = {
  mei: [
    ['dasn-simei', 'Anos de DASN-SIMEI (declaração anual) em atraso', 'numero'],
    ['das-atraso', 'Tenho guias do DAS (mensais) em atraso', 'marcar'],
  ],
  simples: [
    ['pgdas-d', 'Meses de PGDAS-D em atraso', 'numero'],
    ['defis', 'Anos de DEFIS em atraso', 'numero'],
  ],
}

// O cliente diz quantas declarações estão atrasadas e vê o valor na hora.
function Calculadora({ tipo, quantidades, mudar, orcamento, titulo, texto, children }) {
  return (
    <div className="consulta-estimativa">
      <p className="estimativa-titulo">
        <strong>{titulo}</strong>
        <span>{texto}</span>
      </p>
      <div className="calculadora-campos">
        {CAMPOS[tipo].map(([codigo, rotulo, jeito]) =>
          jeito === 'marcar' ? (
            <label key={codigo} className="marcar">
              <input
                type="checkbox" checked={Boolean(Number(quantidades[codigo]))}
                onChange={(ev) => mudar({ ...quantidades, [codigo]: ev.target.checked ? 1 : 0 })}
              />
              {rotulo}
            </label>
          ) : (
            <label key={codigo}>
              {rotulo}
              <input
                type="number" min={0} max={LIMITES_CALCULADORA[codigo]} inputMode="numeric" placeholder="0"
                value={quantidades[codigo] ?? ''}
                onChange={(ev) => mudar({ ...quantidades, [codigo]: ev.target.value })}
              />
            </label>
          )
        )}
      </div>
      {orcamento && <TabelaOrcamento o={orcamento} />}
      {orcamento && <Pagamento total={orcamento.total} />}
      {children}
    </div>
  )
}

// Passo a passo da autorização de acesso (antiga procuração) no e-CAC, para o CNPJ do escritório.
function Procuracao({ r, titulo }) {
  return (
    <div className="consulta-estimativa procuracao">
      <p className="estimativa-titulo">
        <strong>{titulo}</strong>
        <span>
          Com a sua autorização a gente puxa o relatório oficial da Receita e confirma o que falta. Leva uns
          5 minutos e é feito pelo responsável da empresa, com a conta gov.br nível prata ou ouro.
        </span>
      </p>
      <ol>
        <li>Entre em <a href="https://servicos.receitafederal.gov.br" target="_blank" rel="noreferrer">servicos.receitafederal.gov.br</a> com a sua conta gov.br.</li>
        <li>Clique no seu nome (perfil) e em <strong>Representar</strong>: escolha o CNPJ {r.cnpj}.</li>
        <li>Abra <strong>Controle de Acesso</strong> &gt; <strong>Minhas Autorizações de Acesso</strong> &gt; <strong>+ Nova Autorização</strong>.</li>
        <li>Informe o CNPJ da Amorins Contábil: <strong>{formatarCnpj(CNPJ_ESCRITORIO)}</strong>.</li>
        <li>Validade de 5 anos, marque <strong>Todos os serviços</strong> e assine com o código do app gov.br.</li>
      </ol>
      <a href={linkWhatsapp(mensagemProcuracao(r))} className="botao-secundario" target="_blank" rel="noreferrer">
        Já autorizei: avisar o contador
      </a>
      <small>Não tem gov.br prata ou ouro? Fale com a gente pelo WhatsApp que mostramos a outra forma.</small>
    </div>
  )
}

function Triagem({ r, quantidades, mudar, orcamento }) {
  const [naoSei, setNaoSei] = useState(false)
  if (r.triagem === 'mei') {
    return (
      <Calculadora
        tipo="mei" quantidades={quantidades} mudar={mudar} orcamento={orcamento}
        titulo="Seu CNPJ é MEI: dá para resolver sem procuração"
        texto="Só com o CNPJ a gente vê as guias do DAS em aberto, as declarações anuais e a dívida na PGFN. Se já sabe o que falta, calcule aqui. Se não sabe, a gente confere e manda o orçamento fechado."
      >
        <a href={linkWhatsapp(mensagemDiagnostico(r, null, 'conferir'))} className="botao-secundario" target="_blank" rel="noreferrer">
          Não sei o que falta: confiram para mim
        </a>
        <p className="estimativa-nota">
          Dívidas do DAS do MEI vencidas até 13/10/2026 podem ser perdoadas a partir de 2027 (LC 238/2026). A
          gente orienta se vale pagar agora ou esperar. O valor das guias não está incluído no orçamento.
        </p>
      </Calculadora>
    )
  }
  if (r.triagem === 'simples') {
    return (
      <>
        <Calculadora
          tipo="simples" quantidades={quantidades} mudar={mudar} orcamento={orcamento}
          titulo="Sabe o que está atrasado? Calcule o valor"
          texto="O CNPJ está ativo no Simples, então a regularização é mais simples e mais barata. Informe quantas declarações faltam:"
        >
          {!naoSei && (
            <button type="button" className="botao-secundario" onClick={() => setNaoSei(true)}>
              Não sei o que está atrasado
            </button>
          )}
          <p className="estimativa-nota">
            Valores para empresa sem movimento ou com pouco movimento. Impostos (DAS) em atraso não estão
            incluídos e podem ser parcelados.
          </p>
        </Calculadora>
        {naoSei && <Procuracao r={r} titulo="Sem problema: a gente confere para você" />}
      </>
    )
  }
  if (r.triagem === 'estimativa') {
    return (
      <>
        <Estimativa e={r.estimativa} />
        <Procuracao r={r} titulo="Para confirmar o orçamento: autorize o contador no e-CAC" />
      </>
    )
  }
  if (r.triagem === 'presumido') {
    return <Procuracao r={r} titulo="Empresa fora do Simples: a gente confere e manda o orçamento" />
  }
  return null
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

// MEI inapto: a calculadora já vem com as DASN estimadas pelos dados públicos.
function quantidadesDaEstimativa(r) {
  const dasn = r.triagem === 'mei' && r.estimativa?.itens.find((i) => i.codigo === 'dasn-simei')
  return dasn ? { 'dasn-simei': Math.min(dasn.quantidade, LIMITES_CALCULADORA['dasn-simei']) } : {}
}

export function Resultado({ r, quantidadesIniciais }) {
  const [quantidades, setQuantidades] = useState(quantidadesIniciais || quantidadesDaEstimativa(r))
  const calculadora = r.triagem === 'mei' || r.triagem === 'simples'
  const orcamento = calculadora
    ? orcamentoCalculadora(r.triagem, quantidades, { inapto: r.situacao !== 'ATIVA' })
    : null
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
      <Triagem r={r} quantidades={quantidades} mudar={setQuantidades} orcamento={orcamento} />
      {r.triagem !== 'mei' && (
      <p className="consulta-aviso">
        Esta é a parte pública do cadastro. <strong>Débitos, declarações em atraso, dívida ativa e
        pendências no Simples não aparecem aqui</strong>: eles só são vistos no relatório de situação
        fiscal, que o contador consulta direto no e-CAC.
      </p>
      )}
      <a href={whats} className="botao-primario" target="_blank" rel="noreferrer">
        {r.triagem === 'estimativa' || orcamento ? 'Quero regularizar: confirmar o orçamento' : 'Falar com o contador'}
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
