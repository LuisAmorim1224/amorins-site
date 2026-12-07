// Termo de Autorização do Integra Contador (Autentica Procurador). Quando o próprio contribuinte
// assina o termo com o certificado dele, o escritório (contratante) faz os pedidos em nome dele
// sem precisar de procuração eletrônica no e-CAC.

const atributo = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tipoDe = (numero) => (String(numero).replace(/\D/g, '').length === 11 ? 'PF' : 'PJ')
const data = (d) => d.toISOString().slice(0, 10).replace(/-/g, '')

const TERMO =
  'Autorizo a empresa CONTRATANTE, identificada neste termo de autorização como DESTINATÁRIO, a executar as requisições dos serviços web disponibilizados pela API INTEGRA CONTADOR, onde terei o papel de AUTOR PEDIDO DE DADOS no corpo da mensagem enviada na requisição do serviço web. Esse termo de autorização está assinado digitalmente com o certificado digital do PROCURADOR ou OUTORGADO DO CONTRIBUINTE responsável, identificado como AUTOR DO PEDIDO DE DADOS.'
const AVISO =
  'O acesso a estas informações foi autorizado pelo próprio PROCURADOR ou OUTORGADO DO CONTRIBUINTE, responsável pela informação, via assinatura digital. É dever do destinatário da autorização e consumidor deste acesso observar a adoção de base legal para o tratamento dos dados recebidos conforme artigos 7º ou 11º da LGPD (Lei n.º 13.709, de 14 de agosto de 2018), aos direitos do titular dos dados (art. 9º, 17 e 18, da LGPD) e aos princípios que norteiam todos os tratamentos de dados no Brasil (art. 6º, da LGPD).'
const FINALIDADE =
  'A finalidade única e exclusiva desse TERMO DE AUTORIZAÇÃO, é garantir que o CONTRATANTE apresente a API INTEGRA CONTADOR esse consentimento do PROCURADOR ou OUTORGADO DO CONTRIBUINTE assinado digitalmente, para que possa realizar as requisições dos serviços web da API INTEGRA CONTADOR em nome do AUTOR PEDIDO DE DADOS (PROCURADOR ou OUTORGADO DO CONTRIBUINTE).'

// XML ainda sem assinatura. Vigência curta (fim do ano seguinte), refeito quando o token vence.
export function termoDeAutorizacao({ contratante, autor, hoje = new Date() }) {
  const vigencia = new Date(Date.UTC(hoje.getUTCFullYear() + 1, 11, 31))
  return (
    '<termoDeAutorizacao><dados>' +
    '<sistema id="API Integra Contador" />' +
    `<termo texto="${atributo(TERMO)}" />` +
    `<avisoLegal texto="${atributo(AVISO)}" />` +
    `<finalidade texto="${atributo(FINALIDADE)}" />` +
    `<dataAssinatura data="${data(hoje)}" />` +
    `<vigencia data="${data(vigencia)}" />` +
    `<destinatario numero="${atributo(contratante.numero)}" nome="${atributo(contratante.nome)}" tipo="${tipoDe(contratante.numero)}" papel="contratante" />` +
    `<assinadoPor numero="${atributo(autor.numero)}" nome="${atributo(autor.nome)}" tipo="${tipoDe(autor.numero)}" papel="autor pedido de dados" />` +
    '</dados></termoDeAutorizacao>'
  )
}
