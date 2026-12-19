import { redirect } from 'next/navigation'
import Barra from '@/components/Barra'
import Cobrancas from '@/components/Cobrancas'
import DocumentosPorPasta from '@/components/cliente/DocumentosPorPasta'
import ArquivosDoMes from '@/components/cliente/ArquivosDoMes'
import GuiasPagamento from '@/components/cliente/GuiasPagamento'
import ValoresEmAberto from '@/components/cliente/ValoresEmAberto'
import { totalEmAberto } from '@/lib/valores-aberto'
import { lerValoresAberto } from '@/lib/valores-aberto-dados'
import { nomeParaMostrar } from '@/lib/arquivos-mes'
import { dataBR, reais } from '@/lib/formato'
import { ehGuia, guiasNovas, separarGuias } from '@/lib/guias'
import { ehArquivoDeTeste, semPedidosDeTeste } from '@/lib/homologacao'
import EnviarParaEscritorio from '@/components/cliente/EnviarParaEscritorio'
import ListaPedidos from '@/components/cliente/ListaPedidos'
import NotasEmitidas from '@/components/cliente/NotasEmitidas'
import PainelResumo from '@/components/cliente/PainelResumo'
import PedidoNota from '@/components/cliente/PedidoNota'
import PreviaImpostos from '@/components/cliente/PreviaImpostos'
import FichaCadastral from '@/components/FichaCadastral'
import PrimeiroAcesso from '@/components/PrimeiroAcesso'
import TrocarSenha from '@/components/TrocarSenha'
import InstalarApp from '@/components/app/InstalarApp'
import { cobrancaEmAberto, listarCobrancas } from '@/lib/asaas'
import { vencidasParaCartao } from '@/lib/cartao'
import PagarNoCartao from '@/components/cliente/PagarNoCartao'
import { clienteEmTeste, ehEquipe, getUsuario, precisaTrocarSenha } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { sairDoModoCliente } from '@/app/admin/acoes'
import { linkWhatsapp } from '@/lib/contato'
import { listarDocumentos } from '@/lib/documentos'
import { isoDe, pendenciasAutomaticas } from '@/lib/ficha'
import { createClient } from '@/lib/supabase/server'
import { hojeNaBahia } from '@/lib/vencimento'
import { atividadeDoCliente } from '@/lib/atividade'

export const metadata = { title: 'Área do Cliente · Amorins Contábil' }

// Arquivos das notas aparecem só na lista de notas (com o botão de baixar), não em Documentos.
const caminhosDeNotas = (notas) => new Set((notas || []).flatMap((n) => [n.caminho_arquivo, n.caminho_xml]).filter(Boolean))

export default async function AreaDoCliente() {
  const usuario = await getUsuario()
  if (!usuario) redirect('/login')
  // Equipe só entra aqui no modo "ver como cliente", com os dados do cliente escolhido.
  const idTeste = await clienteEmTeste(usuario)
  if (ehEquipe(usuario) && !idTeste) redirect('/admin')
  const teste = Boolean(idTeste)
  const user = teste ? { id: idTeste } : usuario

  // Ainda com a senha inicial: mostra só a criação de senha, sem buscar nenhum dado.
  if (!teste && precisaTrocarSenha(user)) {
    return (
      <>
        <Barra titulo="Área do Cliente" inicio="/cliente" />
        <main className="painel">
          <h1>Primeiro acesso</h1>
          <div className="caixa">
            <PrimeiroAcesso />
          </div>
        </main>
      </>
    )
  }

  const hoje = isoDe(hojeNaBahia())
  const supabase = teste ? createAdminClient() : await createClient()
  const [{ data: cliente }, todosDocumentos, { data: socios }, { data: todosPedidos }, { data: notas }, valoresAberto] = await Promise.all([
    supabase.from('clientes').select('*').eq('id', user.id).single(),
    listarDocumentos(supabase, user.id),
    supabase.from('socios').select('*').eq('cliente_id', user.id).order('criado_em'),
    supabase.from('pedidos_nota').select('*').eq('cliente_id', user.id).order('criado_em', { ascending: false }).limit(50),
    supabase.from('notas_emitidas').select('*').eq('cliente_id', user.id).order('data_emissao', { ascending: false }).limit(500),
    // Fica na pasta privada: o servidor lê só o arquivo deste cliente.
    lerValoresAberto(createAdminClient(), user.id).catch(() => ({ itens: [], atualizado_em: null })),
  ])
  // Notas de teste (homologação) ficam só no painel do escritório.
  const documentos = todosDocumentos.filter((d) => !ehArquivoDeTeste(d))
  const pedidos = semPedidosDeTeste(todosPedidos, notas)
  const pendencias = cliente
    ? [...(cliente.pendencias || []), ...pendenciasAutomaticas({ cliente, socios: socios || [], documentos, hoje })]
    : []

  let cobrancas = []
  let erroCobrancas = false
  if (cliente?.asaas_customer_id) {
    try {
      cobrancas = await listarCobrancas(cliente.asaas_customer_id)
    } catch (e) {
      console.error('Erro ao buscar cobranças no Asaas:', e)
      erroCobrancas = true
    }
  }

  const proximaCobranca = cobrancas
    .filter((c) => cobrancaEmAberto(c.status))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const guias = separarGuias(documentos, hoje)
  const novas = guiasNovas(guias.emAberto)
  const outrosDocumentos = documentos.filter((d) => !ehGuia(d))
  const faturamentoMes = (notas || [])
    .filter((n) => String(n.data_emissao).startsWith(hoje.slice(0, 7)))
    .reduce((t, n) => t + Number(n.valor), 0)
  const pedidosAbertos = (pedidos || []).filter((p) => p.status === 'pendente').length
  // Só comércio não emite NFS-e: sem "Emitir nota fiscal" nem lançamento de notas de serviço.
  const emiteNfse = atividadeDoCliente(cliente).emiteNfse
  const nome = cliente?.nome_fantasia || cliente?.nome || 'cliente'

  return (
    <>
      <Barra titulo="Área do Cliente" inicio="/cliente" whatsapp={linkWhatsapp(`Olá! Sou cliente (${nome}) e preciso de ajuda.`)} />
      <nav className="submenu">
        <a href="#inicio">Início</a>
        <a href="#guias">Guias</a>
        {emiteNfse && <a href="#notas">Notas fiscais</a>}
        <a href="#impostos">Impostos</a>
        <a href="#arquivos-mes">Arquivos do mês</a>
        <a href="#documentos">Documentos</a>
        <a href="#enviar">Enviar arquivos</a>
        <a href="#empresa">Sua empresa</a>
        <a href="#honorarios">Honorários</a>
      </nav>
      {teste && (
        <form action={sairDoModoCliente} className="modo-teste">
          <span>
            👁 <strong>Modo teste:</strong> você está vendo a área de {nome}. Nada que você fizer aqui é enviado de verdade.
          </span>
          <button>Sair do modo cliente</button>
        </form>
      )}
      <main className="painel">
        <div id="inicio">
          <h1>Olá, {nome}!</h1>
          <p className="vazio">Aqui está o resumo da sua empresa hoje.</p>
        </div>
        {novas.length > 0 && (
          <a href="#guias" className="aviso-guia">
            <strong>📢 {novas.length === 1 ? 'Nova guia disponível' : `${novas.length} novas guias disponíveis`}</strong>
            <span>
              {novas
                .map((g) => `${nomeParaMostrar(g.nome, g.competencia)}${g.validade ? ` (vence em ${dataBR(g.validade)})` : ''}`)
                .join(' · ')}
            </span>
            <span className="acao">Ver e baixar →</span>
          </a>
        )}
        {valoresAberto.itens.length > 0 && (
          <a href="#valores-aberto" className="aviso-guia">
            <strong>⚠️ Valores em aberto: {reais(totalEmAberto(valoresAberto.itens))}</strong>
            <span>{valoresAberto.itens.length === 1 ? '1 guia sem pagamento registrado' : `${valoresAberto.itens.length} guias sem pagamento registrado`}</span>
            <span className="acao">Ver detalhes →</span>
          </a>
        )}
        <PainelResumo
          pendencias={pendencias.length}
          proximaCobranca={proximaCobranca}
          proximaGuia={guias.emAberto[0]}
          faturamentoMes={faturamentoMes}
          pedidosAbertos={pedidosAbertos}
        />

        <div className="caixa" id="guias">
          <h2>Guias para pagamento</h2>
          <GuiasPagamento emAberto={guias.emAberto} pagas={guias.pagas} />
        </div>

        {valoresAberto.itens.length > 0 && (
          <div className="caixa" id="valores-aberto">
            <h2>Valores em aberto</h2>
            <ValoresEmAberto itens={valoresAberto.itens} hoje={hoje} atualizadoEm={valoresAberto.atualizado_em} />
          </div>
        )}

        {emiteNfse && (
          <div className="caixa" id="notas">
            <h2>Emitir nota fiscal</h2>
            <PedidoNota />
            <h3 className="subtitulo">Seus pedidos</h3>
            <ListaPedidos pedidos={pedidos || []} />
          </div>
        )}

        <div className="caixa" id="impostos">
          <h2>Faturamento e prévia de impostos</h2>
          {cliente && <PreviaImpostos cliente={cliente} notas={notas || []} hoje={hoje} />}
          {emiteNfse && (
            <>
              <h3 className="subtitulo">Notas emitidas</h3>
              <NotasEmitidas notas={notas || []} documentos={documentos} podeLancar={!cliente?.nfse_ativa} />
            </>
          )}
        </div>

        <div className="caixa" id="arquivos-mes">
          <h2>Arquivos do mês</h2>
          <p className="vazio">Relatórios e demais arquivos que o escritório preparou para você, separados por mês.</p>
          <ArquivosDoMes documentos={outrosDocumentos.filter((d) => d.competencia)} />
        </div>

        <div className="caixa" id="documentos">
          <h2>Seus documentos</h2>
          <DocumentosPorPasta documentos={outrosDocumentos.filter((d) => !d.competencia && !caminhosDeNotas(notas).has(d.caminho))} />
        </div>

        <div className="caixa" id="enviar">
          <h2>Enviar arquivos para o escritório</h2>
          <p className="vazio">Extratos, comprovantes, notas de compra ou qualquer documento que o escritório pedir.</p>
          <EnviarParaEscritorio />
        </div>

        {cliente && (
          <div className="caixa" id="empresa">
            <h2>Sua empresa</h2>
            <FichaCadastral cliente={cliente} socios={socios || []} pendencias={pendencias} />
          </div>
        )}

        <div className="caixa" id="honorarios">
          <h2>Honorários</h2>
          <Cobrancas cobrancas={cobrancas} erro={erroCobrancas} />
          {vencidasParaCartao(cobrancas).length > 0 && <PagarNoCartao vencidas={vencidasParaCartao(cobrancas)} />}
        </div>

        {!teste && (
          <div className="caixa">
            <h2>Trocar senha</h2>
            <TrocarSenha />
          </div>
        )}

        {!teste && <InstalarApp />}
      </main>
    </>
  )
}
