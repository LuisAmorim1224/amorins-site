'use client'

import { useActionState } from 'react'
import { aprovarFolha, consultarFolhaEnviada, emitirGuiaDaFolha, prepararFolhaDoMes, salvarConfigFolha, salvarPreviaFolha } from '../../acoes'
import { nomePeriodo } from '@/lib/folha'
import { mensagemHolerite, textoDosEmpregados } from '@/lib/holerite-texto'
import { linkWhatsappPara } from '@/lib/cobranca-whatsapp'

const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const numero = (v) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const cpf = (c) => (c?.length === 11 ? `${c.slice(0, 3)}.***.***-${c.slice(9)}` : c)
const dataBR = (d) => (d ? d.split('-').reverse().join('/') : '')
const TIPO_RUBRICA = { 1: 'Provento', 2: 'Desconto', 3: 'Informativa', 4: 'Informativa dedutora' }
const STATUS = {
  rascunho: 'Prévia (nada enviado)',
  enviada: 'Enviada, aguardando o eSocial',
  fechando: 'Aceita; fechamento enviado',
  fechada: 'Fechada no eSocial',
  erro: 'Com erro',
}

const Mensagem = ({ estado }) => (
  <>
    {estado?.erro && <p className="erro">{estado.erro}</p>}
    {estado?.ok && <p className="ok">{estado.ok}</p>}
  </>
)

function Previa({ clienteId, folha }) {
  const [estado, acao, salvando] = useActionState(salvarPreviaFolha, {})
  const editavel = ['rascunho', 'erro'].includes(folha.status) && !folha.lotes?.some((l) => l.cdResposta === '201')
  return (
    <form action={acao} className="formulario" key={folha.atualizado_em}>
      <input type="hidden" name="cliente_id" value={clienteId} />
      <input type="hidden" name="folha_id" value={folha.id} />
      {folha.trabalhadores.map((t) =>
        t.demonstrativos.map((dm) => (
          <div key={`${t.cpf}${dm.ideDmDev}`}>
            <p>
              <strong>Empregado CPF {cpf(t.cpf)}</strong>
              {dm.matricula && ` · matrícula ${dm.matricula}`}
            </p>
            <table className="tabela-folha">
              <thead>
                <tr>
                  <th>Rubrica</th>
                  <th>Tipo</th>
                  <th>Valor (R$)</th>
                </tr>
              </thead>
              <tbody>
                {dm.itens.map((i) => (
                  <tr key={i.codRubr}>
                    <td>
                      {i.rubrica?.dscRubr || 'Rubrica sem cadastro lido'} <span className="vazio pequeno">({i.codRubr})</span>
                    </td>
                    <td>{TIPO_RUBRICA[i.rubrica?.tpRubr] || '?'}</td>
                    <td>
                      {editavel ? (
                        <input name={`v:${t.cpf}|${dm.ideDmDev}|${i.codRubr}`} defaultValue={numero(i.vrRubr)} inputMode="decimal" size={10} />
                      ) : (
                        numero(i.vrRubr)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Proventos {reais(dm.resumo.proventos)} · Descontos {reais(dm.resumo.descontos)} · <strong>Líquido {reais(dm.resumo.liquido)}</strong>
            </p>
            <p className="vazio pequeno">
              Base INSS {reais(dm.resumo.baseInss)} · INSS pela tabela {dm.resumo.inssCalculado === null ? '—' : reais(dm.resumo.inssCalculado)} · FGTS
              (8%) {reais(dm.resumo.fgts)} · INSS patronal do MEI (3%) {reais(dm.resumo.cppPatronal)}. As guias saem do eSocial / FGTS Digital depois do
              fechamento.
            </p>
            {[...(dm.mudancas || []), ...(dm.resumo.avisos || [])].map((m) => (
              <p key={m} className="aviso">
                {m}
              </p>
            ))}
          </div>
        )),
      )}
      {folha.pagamentos.length > 0 && (
        <div>
          <p>
            <strong>Pagamentos feitos no período (S-1210)</strong>
          </p>
          {folha.pagamentos.map((p) =>
            p.itens.map((i, n) => (
              <p key={`${p.cpf}${n}`}>
                CPF {cpf(p.cpf)} · referente a {nomePeriodo(i.perRef)} · líquido {reais(i.vrLiq)} · pago em{' '}
                {editavel ? <input type="date" name={`d:${p.cpf}|${n}`} defaultValue={i.dtPgto} /> : dataBR(i.dtPgto)}
              </p>
            )),
          )}
        </div>
      )}
      {editavel && (
        <div>
          <button disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar valores e refazer totais'}</button>
        </div>
      )}
      <Mensagem estado={estado} />
    </form>
  )
}

function Folha({ cliente, folha }) {
  const [estadoAprovar, acaoAprovar, enviando] = useActionState(aprovarFolha, {})
  const [estadoConsulta, acaoConsulta, consultando] = useActionState(consultarFolhaEnviada, {})
  const [estadoGuia, acaoGuia, emitindo] = useActionState(emitirGuiaDaFolha, {})
  const podeAprovar = ['rascunho', 'erro'].includes(folha.status)
  const ambiente = folha.ambiente === 'producao' ? 'PRODUÇÃO (vale de verdade)' : 'produção restrita (teste)'
  const recibos = (folha.lotes || []).flatMap((l) => (l.eventos || []).filter((e) => e.nrRecibo).map((e) => `${l.tipo}: ${e.nrRecibo}`))
  return (
    <details open={folha.status !== 'fechada'} className="caixa-folha">
      <summary>
        <strong>{nomePeriodo(folha.per_apur)}</strong> · {STATUS[folha.status] || folha.status} · {folha.ambiente === 'producao' ? 'produção' : 'teste'}
      </summary>
      {(folha.avisos || []).map((a) => (
        <p key={a} className="aviso">
          {a}
        </p>
      ))}
      {folha.erro && <p className="erro">{folha.erro}</p>}
      <Previa clienteId={cliente.id} folha={folha} />
      {podeAprovar && (
        <form action={acaoAprovar} className="formulario">
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <input type="hidden" name="folha_id" value={folha.id} />
          <label>
            <input type="checkbox" name="confirmo" /> Conferi os valores e autorizo enviar e fechar a folha de {nomePeriodo(folha.per_apur)} no eSocial,
            ambiente {ambiente}.
          </label>
          <div>
            <button disabled={enviando}>{enviando ? 'Enviando...' : 'Aprovar e enviar ao eSocial'}</button>
          </div>
          <Mensagem estado={estadoAprovar} />
        </form>
      )}
      {['enviada', 'fechando'].includes(folha.status) && (
        <form action={acaoConsulta}>
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <input type="hidden" name="folha_id" value={folha.id} />
          <button disabled={consultando}>{consultando ? 'Consultando...' : 'Consultar resultado'}</button>
          <Mensagem estado={estadoConsulta} />
        </form>
      )}
      {(folha.lotes || []).map((l) => (
        <p key={l.protocolo || l.enviado_em} className="vazio pequeno">
          Lote {l.tipo === 'fechamento' ? 'de fechamento (S-1299)' : 'da folha (S-1200/S-1210)'} · protocolo {l.protocolo || '—'} · {l.descResposta}
          {l.descProcessamento && ` · ${l.descProcessamento}`}
        </p>
      ))}
      {recibos.length > 0 && <p className="vazio pequeno">Recibos: {recibos.join(' · ')}</p>}
      {folha.status === 'fechada' && folha.ambiente === 'producao' && (
        <form action={acaoGuia}>
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <input type="hidden" name="folha_id" value={folha.id} />
          {folha.guia ? (
            <p className="ok">DAE (INSS + FGTS) na Área do Cliente, em Guias.</p>
          ) : (
            folha.erro_guia && <p className="aviso">DAE ainda não saiu: {folha.erro_guia}</p>
          )}
          <button disabled={emitindo}>{emitindo ? 'Emitindo...' : folha.guia ? 'Emitir o DAE de novo' : 'Emitir DAE agora'}</button>
          <Mensagem estado={estadoGuia} />
        </form>
      )}
      {folha.holerites?.length > 0 && (
        <p className="ok">
          Holerite{folha.holerites.length > 1 ? 's' : ''} na Área do Cliente (Documentos).{' '}
          <a
            href={linkWhatsappPara(
              cliente.telefone || cliente.telefone_receita,
              mensagemHolerite({ nome: cliente.nome_fantasia || cliente.nome, perApur: folha.per_apur, comGuia: Boolean(folha.guia) }),
            )}
            target="_blank"
            rel="noreferrer"
          >
            Avisar o cliente pelo WhatsApp
          </a>
        </p>
      )}
    </details>
  )
}

export default function FolhaPagamento({ cliente, config, folhas, mesSugerido }) {
  const [estadoConfig, acaoConfig, salvandoConfig] = useActionState(salvarConfigFolha, {})
  const [estadoPrep, acaoPrep, preparando] = useActionState(prepararFolhaDoMes, {})
  return (
    <div className="formulario">
      <p className="vazio pequeno">
        Na primeira vez o portal lê no eSocial a folha do mês anterior (o eSocial só libera essa consulta do dia 8 em diante, até 10 por dia); depois repete a folha que ele mesmo enviou. Atualiza salário mínimo e INSS. Do dia 8 ao 15 a rotina das 6h
        prepara a folha do mês anterior sozinha. Sem o envio automático ligado, nada vai para o eSocial sem o seu clique em
        &quot;Aprovar e enviar&quot;. Usa o mesmo certificado A1 da nota fiscal
        {cliente.certificado_validade ? ` (vence em ${dataBR(cliente.certificado_validade)})` : ' (ainda não cadastrado)'}.
      </p>
      <form action={acaoConfig} className="formulario" key={`${config.ativo}|${config.ambiente}|${textoDosEmpregados(config.cpfs, config.nomes)}|${config.envioAutomatico}`}>
        <input type="hidden" name="cliente_id" value={cliente.id} />
        <label>
          <input type="checkbox" name="ativo" defaultChecked={config.ativo} /> Fazer a folha deste cliente pelo portal
        </label>
        <label>
          Empregado(s): nome e CPF (separe com ponto e vírgula)
          <input name="cpfs" defaultValue={textoDosEmpregados(config.cpfs, config.nomes)} placeholder="Nome do empregado - 000.000.000-00" />
        </label>
        <label>
          Ambiente de envio
          <select name="ambiente" defaultValue={config.ambiente}>
            <option value="homologacao">Produção restrita (teste, sem valor legal)</option>
            <option value="producao">Produção (folha de verdade)</option>
          </select>
        </label>
        <label>
          <input type="checkbox" name="automatico" defaultChecked={config.envioAutomatico} /> Enviar e fechar a folha sozinho no
          eSocial (produção), sem o meu clique. Se a folha vier com algum aviso, ela fica esperando a minha aprovação.
        </label>
        <div>
          <button disabled={salvandoConfig}>{salvandoConfig ? 'Salvando...' : 'Salvar configuração'}</button>
        </div>
        <Mensagem estado={estadoConfig} />
      </form>
      {config.ativo && (
        <form action={acaoPrep} className="formulario">
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <div className="duas">
            <label>
              Folha
              <select name="tipo" defaultValue="mensal">
                <option value="mensal">Mensal</option>
                <option value="13">13º salário (ano do mês escolhido)</option>
              </select>
            </label>
            <label>
              Mês
              <input type="month" name="mes" defaultValue={mesSugerido} required />
            </label>
          </div>
          <div>
            <button disabled={preparando}>{preparando ? 'Lendo o eSocial...' : 'Preparar prévia da folha'}</button>
          </div>
          <Mensagem estado={estadoPrep} />
        </form>
      )}
      {folhas.map((f) => (
        <Folha key={f.id} cliente={cliente} folha={f} />
      ))}
    </div>
  )
}
