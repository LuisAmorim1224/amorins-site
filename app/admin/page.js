import Barra from '@/components/Barra'
import { ehAdmin, exigirEquipe } from '@/lib/auth'
import { clientesDoSocio, ehSocio, filtrarClientes, podeCadastrarClientes } from '@/lib/equipe'
import Socios from './Socios'
import { formatarCnpj } from '@/lib/cnpj'
import { linkWhatsappPara } from '@/lib/consulta-cnpj'
import { reais } from '@/lib/formato'
import { ehEmailDeLogin } from '@/lib/login'
import { createAdminClient } from '@/lib/supabase/admin'
import ListaPedidos from '@/components/cliente/ListaPedidos'
import AcoesPedido from './AcoesPedido'
import NovoCliente from './NovoCliente'
import AtualizarNotas from './AtualizarNotas'
import { aprovarRecomendacao, excluirRecomendacao, marcarConsultaAtendida } from './acoes'
import FotoRecomendacao from './FotoRecomendacao'
import { assinatura } from '@/lib/recomendacoes'
import Secao from '@/components/Secao'
import { atividadeDoCliente } from '@/lib/atividade'
import CobrarConsulta from './CobrarConsulta'

export const metadata = { title: 'Administração · Amorins Contábil' }
export const maxDuration = 300

export default async function Admin() {
  const user = await exigirEquipe()
  const admin = ehAdmin(user)
  const supabase = createAdminClient()
  const { data: todosClientes } = await supabase.from('clientes').select('*').order('nome')
  const { data: todosPendentes } = await supabase
    .from('pedidos_nota')
    .select('*, clientes(nome)')
    .in('status', ['pendente', 'escolher_servico', 'erro'])
    .order('criado_em')
  // Sócio só enxerga os clientes liberados para ele.
  const clientes = filtrarClientes(user, todosClientes, admin)
  const pendentes = filtrarClientes(user, todosPendentes, admin)
  const { data: recomendacoes } = admin
    ? await supabase.from('recomendacoes').select('*').order('aprovado').order('criado_em', { ascending: false }).limit(30)
    : { data: [] }
  const paraRevisar = (recomendacoes || []).filter((r) => !r.aprovado).length
  const { data: consultas } = admin
    ? await supabase.from('consultas_cnpj').select('*').order('atendido').order('criado_em', { ascending: false }).limit(50)
    : { data: [] }
  const consultasNovas = (consultas || []).filter((c) => !c.atendido).length
  const { data: listaServicos } = await supabase.from('servicos_nota').select('*').order('nome')
  const servicos = {}
  for (const s of filtrarClientes(user, listaServicos, admin)) (servicos[s.cliente_id] ||= []).push(s)
  let socios = []
  if (admin) {
    const { data } = await supabase.auth.admin.listUsers({ perPage: 1000 })
    socios = (data?.users || [])
      .filter(ehSocio)
      .map((u) => ({
        id: u.id,
        email: u.email,
        nome: u.user_metadata?.nome || u.email,
        clientes: clientesDoSocio(u),
        primeiroAcesso: u.app_metadata?.trocar_senha === true,
        podeCadastrar: u.app_metadata?.pode_cadastrar === true,
      }))
  }

  return (
    <>
      <Barra titulo={admin ? 'Administração' : 'Painel do escritório'} inicio="/admin" />
      <main className="painel">
        <div className="caixa">
          <h2>Notas fiscais para emitir {pendentes?.length ? `(${pendentes.length})` : ''}</h2>
          <ListaPedidos pedidos={pendentes || []} acoes={AcoesPedido} servicos={servicos} mostrarCliente />
        </div>
        {admin && (<>
        <div className="caixa">
          <h2>Notas emitidas pelos clientes</h2>
          <AtualizarNotas />
        </div>
        </>)}
        <h1>Clientes</h1>
        <div className="caixa">
          {clientes?.length ? (
            <ul className="lista">
              {clientes.map((c) => (
                <li key={c.id}>
                  <div>
                    <a href={`/admin/clientes/${c.id}`}>
                      <strong>{c.nome}</strong>
                    </a>
                    <div className="info">
                      {ehEmailDeLogin(c.email) ? `Acesso pelo CNPJ ${formatarCnpj(c.cpf_cnpj)}` : c.email}
                      {' · '}
                      {atividadeDoCliente(c).rotulo}
                    </div>
                  </div>
                  <div className="info">
                    {c.asaas_subscription_id
                      ? `${reais(c.valor_honorario)} todo dia ${c.dia_vencimento}`
                      : 'Cobrança não ativada'}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vazio">Nenhum cliente cadastrado ainda.</p>
          )}
        </div>
        {(admin || podeCadastrarClientes(user)) && (
          <div className="caixa">
            <h2>Cadastrar cliente</h2>
            <NovoCliente />
          </div>
        )}
        {admin && (
          <>
            <div className="caixa">
              <h2>Sócios com acesso ao painel</h2>
              <p className="vazio">O sócio entra pelo mesmo login do site e só vê os clientes marcados.</p>
              <Socios socios={socios} clientes={(todosClientes || []).map((c) => ({ id: c.id, nome: c.nome }))} />
            </div>
            <Secao
              titulo="Consultas de CNPJ pelo site"
              resumo={consultasNovas ? `${consultasNovas} para atender` : `${consultas?.length || 0} recebidas`}
              aberta={consultasNovas > 0}
            >
              {consultas?.length ? (
                <ul className="lista">
                  {consultas.map((c) => (
                    <li key={c.id}>
                      <div>
                        <strong>{c.nome}</strong> · {c.razao_social || 'Empresa'} · CNPJ {formatarCnpj(c.cnpj)}
                        <div className="info">
                          {new Date(c.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Bahia', dateStyle: 'short', timeStyle: 'short' })}
                          {c.resumo ? ` · ${c.resumo}` : ''} · {c.email}
                        </div>
                        <CobrarConsulta consulta={c} />
                      </div>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <a href={linkWhatsappPara(c)} target="_blank" rel="noreferrer">WhatsApp</a>
                        <form action={marcarConsultaAtendida}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="atendido" value={c.atendido ? 'nao' : 'sim'} />
                          <button>{c.atendido ? 'Voltar para a atender' : 'Marcar atendido'}</button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="vazio">Nenhuma consulta recebida ainda. (Se der erro, rode supabase/010_consultas_cnpj.sql.)</p>
              )}
            </Secao>
            {/* Luis (09/12): recomendações recolhidas e no fim da página. */}
            <Secao
              titulo="Recomendações do site"
              resumo={paraRevisar ? `${paraRevisar} para revisar` : `${recomendacoes?.length || 0} recebidas`}
            >
              {recomendacoes?.length ? (
                <ul className="lista">
                  {recomendacoes.map((r) => (
                    <li key={r.id}>
                      <div>
                        <strong>{assinatura(r)}</strong> {r.nota ? `· ${r.nota}/5` : ''}
                        <div>{r.texto}</div>
                        <div className="info">
                          {new Date(r.criado_em).toLocaleDateString('pt-BR')}
                          {r.contato ? ` · contato: ${r.contato}` : ''} · {r.aprovado ? 'publicada no site' : 'aguardando aprovação'}
                        </div>
                        <FotoRecomendacao id={r.id} nome={r.nome} foto={r.foto} />
                      </div>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        {!r.aprovado && (
                          <form action={aprovarRecomendacao}>
                            <input type="hidden" name="id" value={r.id} />
                            <button>Publicar</button>
                          </form>
                        )}
                        <form action={excluirRecomendacao}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="perigo">{r.aprovado ? 'Tirar do site' : 'Excluir'}</button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="vazio">Nenhuma recomendação recebida ainda. (Se der erro, rode supabase/006_recomendacoes.sql.)</p>
              )}
            </Secao>
          </>
        )}
      </main>
    </>
  )
}
