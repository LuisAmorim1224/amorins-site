import 'server-only'
import https from 'node:https'
import { CNPJ_ESCRITORIO } from '@/lib/contato'
import { assinar } from '@/lib/esocial-xml'
import { termoDeAutorizacao } from '@/lib/integra-termo'

// API Integra Contador do Serpro (pago por uso). Hoje: guia da DCTFWeb (DAE do MEI com empregado).
// Requisitos (uma vez só, ver README):
//  - contrato do Integra Contador na loja do Serpro, que gera Consumer Key e Consumer Secret;
//  - e-CNPJ A1 do escritório (a autenticação no Serpro exige o certificado);
//  - o cliente dá procuração eletrônica no e-CAC para o CNPJ do escritório.
// Variáveis na Vercel: SERPRO_CONSUMER_KEY, SERPRO_CONSUMER_SECRET,
// SERPRO_CERTIFICADO_PFX_BASE64 (o .pfx em base64) e SERPRO_CERTIFICADO_SENHA.

const URL_AUTENTICACAO = 'https://autenticacao.sapi.serpro.gov.br/authenticate'
const URL_API = () => process.env.SERPRO_INTEGRA_URL || 'https://gateway.apiserpro.serpro.gov.br/integra-contador/v1'

export class ErroIntegra extends Error {
  constructor(mensagem, codigo) {
    super(mensagem)
    this.codigo = codigo // 'sem_procuracao' | 'configuracao' | 'serpro'
  }
}

export function integraConfigurado() {
  return Boolean(
    process.env.SERPRO_CONSUMER_KEY &&
      process.env.SERPRO_CONSUMER_SECRET &&
      process.env.SERPRO_CERTIFICADO_PFX_BASE64 &&
      process.env.SERPRO_CERTIFICADO_SENHA
  )
}

const somenteNumeros = (t) => String(t || '').replace(/\D/g, '')

function postarComCertificado(url, corpo, cabecalhos) {
  const pfx = Buffer.from(process.env.SERPRO_CERTIFICADO_PFX_BASE64, 'base64')
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        pfx,
        passphrase: process.env.SERPRO_CERTIFICADO_SENHA,
        headers: { ...cabecalhos, 'Content-Length': Buffer.byteLength(corpo) },
        timeout: 30_000,
      },
      (res) => {
        let dados = ''
        res.on('data', (c) => (dados += c))
        res.on('end', () => resolve({ status: res.statusCode, corpo: dados }))
      }
    )
    req.on('timeout', () => req.destroy(new Error('Tempo esgotado na autenticação do Serpro.')))
    req.on('error', reject)
    req.end(corpo)
  })
}

let tokenEmCache = null

async function autenticar() {
  if (tokenEmCache && tokenEmCache.validoAte > Date.now() + 60_000) return tokenEmCache
  const basic = Buffer.from(`${process.env.SERPRO_CONSUMER_KEY}:${process.env.SERPRO_CONSUMER_SECRET}`).toString('base64')
  let resposta
  try {
    resposta = await postarComCertificado(URL_AUTENTICACAO, 'grant_type=client_credentials', {
      Authorization: `Basic ${basic}`,
      'Role-Type': 'TERCEIROS',
      'Content-Type': 'application/x-www-form-urlencoded',
    })
  } catch (e) {
    const senha = /mac verify|password|passphrase/i.test(e.message)
    throw new ErroIntegra(senha ? 'Senha do e-CNPJ do escritório incorreta.' : `Falha ao autenticar no Serpro: ${e.message}`, 'configuracao')
  }
  if (resposta.status !== 200) {
    throw new ErroIntegra(`O Serpro recusou a autenticação (código ${resposta.status}). Confira as chaves e o e-CNPJ.`, 'configuracao')
  }
  const dados = JSON.parse(resposta.corpo)
  tokenEmCache = {
    access: dados.access_token,
    jwt: dados.jwt_token,
    validoAte: Date.now() + Number(dados.expires_in || 1800) * 1000,
  }
  return tokenEmCache
}

async function chamar(operacao, cnpjContribuinte, { idSistema, idServico, versaoSistema = '1.0' }, dados = '', { autor, tokenProcurador } = {}) {
  const token = await autenticar()
  const corpo = {
    contratante: { numero: CNPJ_ESCRITORIO, tipo: 2 },
    autorPedidoDados: autor ? { numero: somenteNumeros(autor), tipo: somenteNumeros(autor).length === 11 ? 1 : 2 } : { numero: CNPJ_ESCRITORIO, tipo: 2 },
    contribuinte: { numero: somenteNumeros(cnpjContribuinte), tipo: 2 },
    pedidoDados: { idSistema, idServico, versaoSistema, dados },
  }
  const resposta = await fetch(`${URL_API()}/${operacao}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access}`,
      jwt_token: token.jwt,
      ...(tokenProcurador ? { autenticar_procurador_token: tokenProcurador } : {}),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(corpo),
    cache: 'no-store',
  })
  const texto = await resposta.text()
  let json = {}
  try {
    json = JSON.parse(texto)
  } catch {
    // resposta sem JSON (ex.: erro do gateway)
  }
  const mensagens = (json.mensagens || []).map((m) => `${m.codigo || ''} ${m.texto || ''}`.trim()).join(' | ')
  if (resposta.status === 304) return { status: 304, dados: {}, mensagens, etag: resposta.headers.get('etag') }
  if (!resposta.ok && resposta.status !== 202) {
    if (/procura|outorg|autoriza/i.test(mensagens)) {
      throw new ErroIntegra('A Receita ainda não encontrou a procuração eletrônica para a Amorins Contábil.', 'sem_procuracao')
    }
    throw new ErroIntegra(`O Serpro respondeu com erro (código ${resposta.status}). ${mensagens || texto.slice(0, 300)}`, 'serpro')
  }
  let conteudo = json.dados
  if (typeof conteudo === 'string' && conteudo) {
    try {
      conteudo = JSON.parse(conteudo)
    } catch {
      // mantém como texto
    }
  }
  return { status: resposta.status, dados: conteudo || {}, mensagens }
}

// Guia (DARF/DAE) da DCTFWeb de um mês já declarado. No MEI com empregado, a DCTFWeb é montada
// a partir do eSocial depois do fechamento (S-1299). perApur: "AAAA-MM" ou "AAAA" (13º).
// O contribuinte assina o Termo de Autorização com o próprio certificado A1 (o mesmo da nota e do
// eSocial): o escritório passa a pedir em nome dele, sem procuração no e-CAC. Token vale até a
// meia-noite do dia seguinte.
const tokensProcurador = new Map()

async function tokenDoContribuinte(cnpj, { nome, certificado }) {
  const chave = somenteNumeros(cnpj)
  const guardado = tokensProcurador.get(chave)
  if (guardado && guardado.validoAte > Date.now() + 60_000) return guardado.token
  const xml = assinar(termoDeAutorizacao({ contratante: { numero: CNPJ_ESCRITORIO, nome: 'AMORINS CONTABIL' }, autor: { numero: chave, nome } }), certificado)
  const r = await chamar('Apoiar', chave, { idSistema: 'AUTENTICAPROCURADOR', idServico: 'ENVIOXMLASSINADO81' }, JSON.stringify({ xml: Buffer.from(xml).toString('base64') }), { autor: chave })
  const token = r.dados?.autenticar_procurador_token || (r.etag || '').replace(/"/g, '').replace(/^autenticar_procurador_token:/, '')
  if (!token) throw new ErroIntegra(`O Serpro não aceitou o termo de autorização. ${r.mensagens}`.trim(), 'serpro')
  const expira = r.dados?.data_hora_expiracao ? Date.parse(`${r.dados.data_hora_expiracao}-03:00`) : Date.now() + 12 * 3600_000
  tokensProcurador.set(chave, { token, validoAte: expira })
  return token
}

// assinante (opcional): { nome, certificado: { keyPem, certPem } } do próprio contribuinte. Sem ele,
// o pedido vai em nome do escritório e precisa de procuração no e-CAC.
export async function emitirGuiaDctfweb(cnpj, perApur, assinante) {
  if (!integraConfigurado()) throw new ErroIntegra('O Integra Contador ainda não foi configurado.', 'configuracao')
  const opcoes = assinante ? { autor: cnpj, tokenProcurador: await tokenDoContribuinte(cnpj, assinante) } : {}
  const [ano, mes] = String(perApur).split('-')
  const dados = mes ? { categoria: 'GERAL_MENSAL', anoPA: ano, mesPA: mes } : { categoria: 'GERAL_13o_SALARIO', anoPA: ano }
  const r = await chamar('Emitir', cnpj, { idSistema: 'DCTFWEB', idServico: 'GERARGUIA31' }, JSON.stringify(dados), opcoes)
  const pdf = r.dados?.PDFByteArrayBase64
  if (!pdf) throw new ErroIntegra(`A Receita não devolveu a guia. ${r.mensagens}`.trim(), 'serpro')
  return Buffer.from(pdf, 'base64')
}
