import { notFound } from 'next/navigation'
import Barra from '@/components/Barra'
import Cobrancas from '@/components/Cobrancas'
import Documentos from '@/components/Documentos'
import FichaCadastral from '@/components/FichaCadastral'
import { listarCobrancas } from '@/lib/asaas'
import { exigirAcessoCliente } from '@/lib/auth'
import { listarDocumentos } from '@/lib/documentos'
import { isoDe, pendenciasAutomaticas } from '@/lib/ficha'
import { reais } from '@/lib/formato'
import { anexoDoServico } from '@/lib/simples'
import { servicosDosCnaes } from '@/lib/cnae-servicos'
import { createAdminClient } from '@/lib/supabase/admin'
import { hojeNaBahia } from '@/lib/vencimento'
import { entrarComoCliente, excluirDocumento, excluirNotaEmitida, pedirNotaPeloEscritorio, sugerirServicoEscritorio } from '../../acoes'
import PedidoNota from '@/components/cliente/PedidoNota'
import LinksNota from '@/components/cliente/LinksNota'
import AtivarCobranca from './AtivarCobranca'
import MudarVencimento from './MudarVencimento'
import CobrancaAvulsa from './CobrancaAvulsa'
import AcordoCartao from './AcordoCartao'
import { vencidasParaCartao } from '@/lib/cartao'
import { precisaTrocarSenha } from '@/lib/auth'
import { cnpjDoEmailDeLogin, ehEmailDeLogin } from '@/lib/login'
import ListaPedidos from '@/components/cliente/ListaPedidos'
import PreviaImpostos, { ComparacaoAnexos } from '@/components/cliente/PreviaImpostos'
import { dataBR } from '@/lib/formato'
import AcoesPedido from '../../AcoesPedido'
import AcessoCliente from './AcessoCliente'
import AcoesFicha from './AcoesFicha'
import EnviarDocumentos from './EnviarDocumentos'
import NotaAutomatica from './NotaAutomatica'
import WhatsappCliente from './WhatsappCliente'
import GuiasAdmin from './GuiasAdmin'
import FolhaPagamento from './FolhaPagamento'
import ValoresAberto from './ValoresAberto'
import { lerValoresAberto } from '@/lib/valores-aberto-dados'
import { ehAdmin } from '@/lib/auth'
import { somarMeses } from '@/lib/folha'
import { lerConfigFolha, listarFolhas } from '@/lib/folha-dados'
import { ehGuia, separarGuias } from '@/lib/guias'
import Secao from '@/components/Secao'
import AtividadeCliente from './AtividadeCliente'
import { atividadeDoCliente } from '@/lib/atividade'

// Arquivos das notas aparecem só na lista de notas (com o botão de baixar), não em Documentos.
// Ler e enviar a folha ao eSocial pode levar alguns segundos.
export const maxDuration = 120

const caminhosDeNotas = (notas) => new Set((notas || []).flatMap((n) => [n.caminho_arquivo, n.caminho_xml]).filter(Boolean))

// Uma nota emitida na lista do escritório.
function NotaItem({ n, documentos }) {
  return (
    <li>
      <div>
        <strong>{reais(n.valor)}</strong> · {dataBR(n.data_emissao)}
        <div className="info">
          {n.numero ? `Nota nº ${n.numero}` : 'Sem número'}
          {n.tomador && ` · ${n.tomador}`} · lançada pelo {n.lancada_por === 'escritorio' ? 'escritório' : 'cliente'}
        </div>
        <LinksNota nota={n} documentos={documentos} />
      </div>
      <form action={excluirNotaEmitida}>
        <input type="hidden" name="id" value={n.id} />
        <button className="perigo">Excluir</button>
      </form>
    </li>
  )
}

export default async function Cliente({ params }) {
  const { id } = await params
  const usuarioLogado = await exigirAcessoCliente(id)
  const supabase = createAdminClient()
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', id).maybeSingle()
  if (!cliente) notFound()

  const { data: acesso } = await supabase.auth.admin.getUserById(id)
  const usuario = acesso?.user
  const documentos = await listarDocumentos(supabase, id)
  const { data: socios } = await supabase.from('socios').select('*').eq('cliente_id', id).order('criado_em')
  const { data: pedidos } = await supabase.from('pedidos_nota').select('*').eq('cliente_id', id).order('criado_em', { ascending: false }).limit(50)
  const { data: servicos } = await supabase.from('servicos_nota').select('*').eq('cliente_id', id).order('nome')
  const { count: notasAnteriores } = await supabase
    .from('historico_notas')
    .select('id', { count: 'exact', head: true })
    .eq('cliente_id', id)
  const { data: notas } = await supabase.from('notas_emitidas').select('*').eq('cliente_id', id).order('data_emissao', { ascending: false }).limit(500)
  // Anexo de cada nota pelo código de serviço guardado no histórico (por chave de acesso ou número).
  const { data: historico } = await supabase.from('historico_notas').select('chave_acesso, numero, cod_trib_nac').eq('cliente_id', id).limit(2000)
  const semZeros = (n) => String(n || '').replace(/^0+/, '')
  const codPorChave = new Map((historico || []).filter((h) => h.chave_acesso).map((h) => [h.chave_acesso, h.cod_trib_nac]))
  const codPorNumero = new Map((historico || []).filter((h) => h.numero).map((h) => [semZeros(h.numero), h.cod_trib_nac]))
  const notasComAnexo = (notas || []).map((n) => ({
    ...n,
    anexo: anexoDoServico(codPorChave.get(n.chave_acesso) || codPorNumero.get(semZeros(n.numero)), cliente.anexo_simples),
  }))
  const usadosPorCodigo = {}
  for (const h of historico || []) usadosPorCodigo[h.cod_trib_nac] = (usadosPorCodigo[h.cod_trib_nac] || 0) + 1
  const cnaes = servicosDosCnaes(cliente, usadosPorCodigo)
  const anoAtual = isoDe(hojeNaBahia()).slice(0, 4)
  const notasDoAno = (notas || []).filter((n) => String(n.data_emissao).startsWith(`${anoAtual}-`))
  const notasAnterioresAoAno = (notas || []).length - notasDoAno.length
  // Notas do mês atual e do anterior ficam à vista; as demais do ano, recolhidas.
  const hojeIso = isoDe(hojeNaBahia())
  const mesAtual = hojeIso.slice(0, 7)
  const mesAnterior = somarMeses(mesAtual, -1)
  const ehRecente = (n) => [mesAtual, mesAnterior].includes(String(n.data_emissao).slice(0, 7))
  // Em janeiro, o mês anterior é dezembro do ano passado: por isso busca em todas as notas.
  const notasRecentes = (notas || []).filter(ehRecente)
  const notasAntigas = notasDoAno.filter((n) => !ehRecente(n))
  const pedidosEmAberto = (pedidos || []).filter((p) => ['pendente', 'escolher_servico', 'erro'].includes(p.status)).length
  // Ficha já preenchida (importada ou lida da Receita): fica recolhida.
  const temFicha = Boolean(cliente.razao_social || cliente.cnae_principal)
  // Serviço, comércio ou misto pelos CNAEs: só comércio não vê as notas de serviço na Área do Cliente.
  const atividade = atividadeDoCliente(cliente)
  const pendencias = [
    ...(cliente.pendencias || []),
    ...pendenciasAutomaticas({ cliente, socios: socios || [], documentos, hoje: isoDe(hojeNaBahia()) }),
  ]
  // Folha (eSocial): só o administrador vê e envia.
  const verFolha = ehAdmin(usuarioLogado)
  const [folhas, configFolha] = verFolha ? await Promise.all([listarFolhas(supabase, id), lerConfigFolha(supabase, id)]) : [[], null]
  // Folha aberta só para quem tem empregado (CPF cadastrado na configuração ou folha já feita).
  const temEmpregado = Boolean(configFolha?.cpfs?.length || folhas?.length)
  const valoresAberto = await lerValoresAberto(supabase, id)
  const hoje = hojeNaBahia()
  const mesSugerido = somarMeses(`${hoje.ano}-${String(hoje.mes).padStart(2, '0')}`, -1)
  let cobrancas = []
  let erroCobrancas = false
  if (cliente.asaas_customer_id) {
    try {
      cobrancas = await listarCobrancas(cliente.asaas_customer_id)
    } catch (e) {
      console.error('Erro ao buscar cobranças no Asaas:', e)
      erroCobrancas = true
    }
  }

  return (
    <>
      <Barra titulo="Administração" inicio="/admin" />
      <main className="painel">
        <div>
          <a href="/admin">← Clientes</a>
          <h1>{cliente.nome}</h1>
          <p className="vazio">
            {ehEmailDeLogin(cliente.email) ? 'Sem e-mail de contato' : cliente.email} · {cliente.cpf_cnpj}
            {cliente.asaas_subscription_id &&
              ` · ${reais(cliente.valor_honorario)} todo dia ${cliente.dia_vencimento}`}
          </p>
          <form action={entrarComoCliente}>
            <input type="hidden" name="cliente_id" value={id} />
            <button>👁 Ver como o cliente (modo teste)</button>
          </form>
        </div>
        <div className="caixa">
          <h2>Acesso à Área do Cliente</h2>
          <AcessoCliente
            clienteId={id}
            porCnpj={Boolean(cnpjDoEmailDeLogin(usuario?.email))}
            aguardandoPrimeiroAcesso={precisaTrocarSenha(usuario)}
          />
        </div>
        <Secao
          titulo="Ficha cadastral"
          aberta={!temFicha}
          resumo={temFicha ? `preenchida${pendencias.length ? ` · ${pendencias.length} pendência${pendencias.length > 1 ? 's' : ''}` : ''}` : 'ainda não preenchida'}
        >
          <FichaCadastral cliente={cliente} socios={socios || []} pendencias={pendencias} />
          <AcoesFicha
            clienteId={id}
            temCnpj={cliente.cpf_cnpj?.length === 14}
            regime={cliente.regime_tributario}
            anexo={cliente.anexo_simples}
            pendencias={cliente.pendencias}
          />
        </Secao>
        <Secao
          titulo="Serviço ou comércio"
          aberta={atividade.classe === 'sem_cnae'}
          resumo={`${atividade.rotulo}${atividade.manual ? ' (corrigido)' : ''}${atividade.emiteNfse ? '' : ' · sem notas de serviço'}`}
        >
          <AtividadeCliente clienteId={id} atividade={atividade} />
        </Secao>
        <div className="caixa">
          <h2>Nota fiscal automática (Emissor Nacional)</h2>
          <NotaAutomatica cliente={cliente} servicos={servicos || []} notasAnteriores={notasAnteriores || 0} cnaes={cnaes} />
        </div>
        <Secao
          titulo="Pedidos de nota fiscal"
          resumo={pedidosEmAberto ? `${pedidosEmAberto} aguardando emissão` : `${(pedidos || []).length} pedido${(pedidos || []).length === 1 ? '' : 's'}`}
        >
          {!atividade.emiteNfse && (
            <p className="vazio">Cliente classificado como só comércio: ele não vê esta parte na Área do Cliente.</p>
          )}
          <details>
            <summary>Novo pedido de nota (pelo escritório)</summary>
            <PedidoNota acaoServidor={pedirNotaPeloEscritorio} sugerir={sugerirServicoEscritorio} clienteId={id} servicos={servicos || []} />
          </details>
          <ListaPedidos pedidos={pedidos || []} acoes={AcoesPedido} servicos={{ [id]: servicos || [] }} />
        </Secao>
        <div className="caixa">
          <h2>Notas emitidas e prévia de impostos</h2>
          {cliente.regime_tributario === 'Simples Nacional' && ['III', 'IV'].includes(cliente.anexo_simples) ? (
            <ComparacaoAnexos cliente={cliente} notas={notasComAnexo} hoje={isoDe(hojeNaBahia())} />
          ) : (
            <PreviaImpostos cliente={cliente} notas={notas || []} hoje={isoDe(hojeNaBahia())} />
          )}
          {notasAnterioresAoAno > 0 && (
            <p className="vazio pequeno">
              Mostrando as notas de {anoAtual}. {notasAnterioresAoAno} nota{notasAnterioresAoAno > 1 ? 's' : ''} de anos anteriores
              ficam guardadas e entram só no cálculo dos últimos 12 meses.
            </p>
          )}
          {notasRecentes.length ? (
            <ul className="lista">
              {notasRecentes.map((n) => (
                <NotaItem key={n.id} n={n} documentos={documentos} />
              ))}
            </ul>
          ) : (
            <p className="vazio">Nenhuma nota neste mês nem no mês anterior.</p>
          )}
          {notasAntigas.length > 0 && (
            <details className="mais-notas">
              <summary>
                Ver as outras {notasAntigas.length} nota{notasAntigas.length > 1 ? 's' : ''} de {anoAtual}
              </summary>
              <ul className="lista">
                {notasAntigas.map((n) => (
                  <NotaItem key={n.id} n={n} documentos={documentos} />
                ))}
              </ul>
            </details>
          )}
        </div>
        {verFolha && (
          <Secao
            titulo="Folha de pagamento (eSocial)"
            aberta={temEmpregado}
            resumo={temEmpregado ? null : 'sem empregado cadastrado'}
          >
            <FolhaPagamento
              cliente={cliente}
              config={configFolha}
              folhas={folhas}
              mesSugerido={mesSugerido}
            />
          </Secao>
        )}
        <div className="caixa">
          <h2>Enviar documentos</h2>
          <EnviarDocumentos clienteId={id} />
        </div>
        <div className="caixa">
          <h2>Valores em aberto (mostrados ao cliente)</h2>
          <ValoresAberto
            clienteId={id}
            itens={valoresAberto.itens}
            hoje={isoDe(hoje)}
            contato={{ nome: cliente.nome_fantasia || cliente.nome, telefone: cliente.telefone || cliente.telefone_receita }}
          />
        </div>
        <div className="caixa">
          <h2>Guias para pagamento</h2>
          <GuiasAdmin
            {...separarGuias(documentos, isoDe(hojeNaBahia()))}
            contato={{ nome: cliente.nome_fantasia || cliente.nome, telefone: cliente.telefone || cliente.telefone_receita }}
          />
        </div>
        <div className="caixa">
          <h2>Documentos do cliente</h2>
          <Documentos documentos={documentos.filter((d) => !ehGuia(d) && !caminhosDeNotas(notas).has(d.caminho))} excluir={excluirDocumento} />
        </div>
        <div className="caixa">
          <h2>Cobranças</h2>
          <WhatsappCliente clienteId={id} telefone={cliente.telefone} telefoneReceita={cliente.telefone_receita} />
          {cliente.asaas_subscription_id ? (
            <MudarVencimento clienteId={id} diaAtual={cliente.dia_vencimento} />
          ) : (
            <AtivarCobranca clienteId={id} valorAtual={cliente.valor_honorario} diaAtual={cliente.dia_vencimento} />
          )}
          <Cobrancas
            cobrancas={cobrancas}
            erro={erroCobrancas}
            whatsapp={{ nome: cliente.nome_fantasia || cliente.nome, telefone: cliente.telefone || cliente.telefone_receita }}
          />
          {vencidasParaCartao(cobrancas).length > 0 && (
            <details style={{ marginTop: 16 }}>
              <summary>Acordo das mensalidades vencidas no cartão</summary>
              <AcordoCartao clienteId={id} vencidas={vencidasParaCartao(cobrancas)} />
            </details>
          )}
          <details style={{ marginTop: 16 }}>
            <summary>Gerar cobrança avulsa (mês em atraso, serviço extra)</summary>
            <CobrancaAvulsa clienteId={id} valorSugerido={cliente.valor_honorario} />
          </details>
        </div>
      </main>
    </>
  )
}
