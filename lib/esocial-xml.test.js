import { test } from 'node:test'
import assert from 'node:assert/strict'
import forge from 'node-forge'
import {
  ajustarFechamento,
  ajustarPagamento,
  ajustarRemuneracao,
  assinar,
  assinaturaConfere,
  copiarEvento,
  empregadorDe,
  enderecoServico,
  idEvento,
  lerDownload,
  lerFechamento,
  lerIdentificadores,
  lerPagamento,
  lerRemuneracao,
  lerRetornoEnvio,
  lerRetornoProcessamento,
  lerRubrica,
  loteEventos,
  pedidoDownloadPorId,
  pedidoIdentificadoresEmpregador,
  pedidoIdentificadoresTrabalhador,
  transmissorDoCertificado,
} from './esocial-xml.js'

// Certificado de teste (autoassinado), gerado na hora.
function certificadoDeTeste() {
  const chaves = forge.pki.rsa.generateKeyPair(1024)
  const cert = forge.pki.createCertificate()
  cert.publicKey = chaves.publicKey
  cert.serialNumber = '01'
  cert.validity.notBefore = new Date(Date.now() - 86400000)
  cert.validity.notAfter = new Date(Date.now() + 86400000)
  const nome = [{ name: 'commonName', value: 'MARIO TESTE:12345678000199' }]
  cert.setSubject(nome)
  cert.setIssuer(nome)
  cert.sign(chaves.privateKey, forge.md.sha256.create())
  return { keyPem: forge.pki.privateKeyToPem(chaves.privateKey), certPem: forge.pki.certificateToPem(cert) }
}
const CERT = certificadoDeTeste()

const NS_REMUN = 'http://www.esocial.gov.br/schema/evt/evtRemun/v_S_01_03_00'
const S1200_OUTUBRO = `<eSocial xmlns="${NS_REMUN}"><evtRemun Id="ID1123456780000002026110510000000001"><ideEvento><indRetif>2</indRetif><nrRecibo>1.1.0000000000000000001</nrRecibo><indApuracao>1</indApuracao><perApur>2026-10</perApur><tpAmb>1</tpAmb><procEmi>2</procEmi><verProc>WEB</verProc></ideEvento><ideEmpregador><tpInsc>1</tpInsc><nrInsc>12345678</nrInsc></ideEmpregador><ideTrabalhador><cpfTrab>11122233344</cpfTrab></ideTrabalhador><dmDev><ideDmDev>FOLHA202610</ideDmDev><codCateg>101</codCateg><infoPerApur><ideEstabLot><tpInsc>1</tpInsc><nrInsc>12345678000199</nrInsc><codLotacao>LOT1</codLotacao><remunPerApur><matricula>0001</matricula><itensRemun><codRubr>eSocial1000</codRubr><ideTabRubr>S</ideTabRubr><vrRubr>1621.00</vrRubr><indApurIR>0</indApurIR></itensRemun><itensRemun><codRubr>eSocial9201</codRubr><ideTabRubr>S</ideTabRubr><vrRubr>121.57</vrRubr><indApurIR>0</indApurIR></itensRemun></remunPerApur></ideEstabLot></infoPerApur></dmDev></evtRemun><Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo/></Signature></eSocial>`

const S1210_OUTUBRO = `<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtPgtos/v_S_01_03_00"><evtPgtos Id="ID1123456780000002026110510000000002"><ideEvento><indRetif>1</indRetif><perApur>2026-10</perApur><tpAmb>1</tpAmb><procEmi>2</procEmi><verProc>WEB</verProc></ideEvento><ideEmpregador><tpInsc>1</tpInsc><nrInsc>12345678</nrInsc></ideEmpregador><ideBenef><cpfBenef>11122233344</cpfBenef><infoPgto><dtPgto>2026-10-05</dtPgto><tpPgto>1</tpPgto><perRef>2026-09</perRef><ideDmDev>FOLHA202609</ideDmDev><vrLiq>1499.43</vrLiq></infoPgto></ideBenef></evtPgtos></eSocial>`

const S1299_OUTUBRO = `<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtFechaEvPer/v_S_01_03_00"><evtFechaEvPer Id="ID1123456780000002026110510000000003"><ideEvento><indApuracao>1</indApuracao><perApur>2026-10</perApur><tpAmb>1</tpAmb><procEmi>2</procEmi><verProc>WEB</verProc></ideEvento><ideEmpregador><tpInsc>1</tpInsc><nrInsc>12345678</nrInsc></ideEmpregador><infoFech><evtRemun>S</evtRemun><evtPgtos>S</evtPgtos><evtComProd>N</evtComProd><evtContratAvNP>N</evtContratAvNP><evtInfoComplPer>N</evtInfoComplPer></infoFech></evtFechaEvPer></eSocial>`

test('empregador MEI usa a raiz do CNPJ; ID do evento com 36 posições', () => {
  const e = empregadorDe('12.345.678/0001-99')
  assert.deepEqual(e, { tpInsc: '1', nrInsc: '12345678', completo: '12345678000199' })
  const id = idEvento(e, new Date('2026-12-06T22:30:15Z'), 3)
  assert.equal(id, 'ID1123456780000002026120619301500003')
  assert.equal(id.length, 36)
})

test('transmissor sai do titular do certificado', () => {
  assert.deepEqual(transmissorDoCertificado('MARIO SERGIO:12345678000199'), { tpInsc: '1', nrInsc: '12345678000199' })
  assert.deepEqual(transmissorDoCertificado('MARIO SERGIO:12345678901'), { tpInsc: '2', nrInsc: '12345678901' })
  assert.deepEqual(transmissorDoCertificado('SEM NUMERO', '12345678000199'), { tpInsc: '1', nrInsc: '12345678000199' })
})

test('endereços de produção e de teste', () => {
  assert.match(enderecoServico('envio', 'producao').url, /webservices\.envio\.esocial\.gov\.br/)
  assert.match(enderecoServico('envio', 'homologacao').url, /producaorestrita/)
  assert.match(enderecoServico('download', 'producao').url, /webservices\.download\.esocial\.gov\.br\/.*WsSolicitarDownloadEventos/)
})

test('lê S-1200, S-1210 e S-1299', () => {
  const r = lerRemuneracao(S1200_OUTUBRO)
  assert.equal(r.perApur, '2026-10')
  assert.equal(r.cpfTrab, '11122233344')
  assert.equal(r.demonstrativos[0].ideDmDev, 'FOLHA202610')
  assert.equal(r.demonstrativos[0].matricula, '0001')
  assert.deepEqual(
    r.demonstrativos[0].itens.map((i) => [i.codRubr, i.vrRubr]),
    [
      ['eSocial1000', 1621],
      ['eSocial9201', 121.57],
    ],
  )
  const p = lerPagamento(S1210_OUTUBRO)
  assert.deepEqual(p.pagamentos[0], { dtPgto: '2026-10-05', tpPgto: '1', perRef: '2026-09', ideDmDev: 'FOLHA202609', vrLiq: 1499.43 })
  assert.equal(lerFechamento(S1299_OUTUBRO).infoFech.evtPgtos, 'S')
})

test('copia o S-1200 para novembro: novo Id e período, original, sem recibo nem assinatura antiga', () => {
  const xml = copiarEvento(S1200_OUTUBRO, {
    id: 'ID1123456780000002026120619301500001',
    perApur: '2026-11',
    ambiente: 'homologacao',
    ajustar: ajustarRemuneracao({ FOLHA202610: { eSocial1000: 1700, eSocial9201: 128.67 } }, { FOLHA202610: 'FOLHA202611' }),
  })
  assert.doesNotMatch(xml, /nrRecibo|Signature/)
  assert.match(xml, /<indRetif>1<\/indRetif>/)
  assert.match(xml, /<perApur>2026-11<\/perApur>/)
  assert.match(xml, /<tpAmb>2<\/tpAmb><procEmi>1<\/procEmi><verProc>amorins-portal-1.0<\/verProc>/)
  assert.match(xml, /Id="ID1123456780000002026120619301500001"/)
  const r = lerRemuneracao(xml)
  assert.equal(r.demonstrativos[0].ideDmDev, 'FOLHA202611')
  assert.deepEqual(
    r.demonstrativos[0].itens.map((i) => i.vrRubr),
    [1700, 128.67],
  )
  assert.match(xml, /<vrRubr>1700.00<\/vrRubr>/)
})

test('rubrica zerada sai do S-1200', () => {
  const xml = copiarEvento(S1200_OUTUBRO, { id: 'X', perApur: '2026-11', ambiente: 'producao', ajustar: ajustarRemuneracao({ FOLHA202610: { eSocial9201: 0 } }) })
  assert.equal(lerRemuneracao(xml).demonstrativos[0].itens.length, 1)
  assert.match(xml, /<tpAmb>1<\/tpAmb>/)
})

test('S-1210 e S-1299 do mês seguinte', () => {
  const pg = copiarEvento(S1210_OUTUBRO, {
    id: 'ID2',
    perApur: '2026-11',
    ambiente: 'producao',
    ajustar: ajustarPagamento([{ dtPgto: '2026-11-05', tpPgto: '1', perRef: '2026-10', ideDmDev: 'FOLHA202610', vrLiq: 1499.43 }]),
  })
  assert.deepEqual(lerPagamento(pg).pagamentos, [{ dtPgto: '2026-11-05', tpPgto: '1', perRef: '2026-10', ideDmDev: 'FOLHA202610', vrLiq: 1499.43 }])
  const fe = copiarEvento(S1299_OUTUBRO, { id: 'ID3', perApur: '2026-11', ambiente: 'producao', ajustar: ajustarFechamento({ evtRemun: true, evtPgtos: false }) })
  const f = lerFechamento(fe)
  assert.equal(f.perApur, '2026-11')
  assert.equal(f.infoFech.evtPgtos, 'N')
  assert.equal(f.infoFech.evtRemun, 'S')
})

test('assina o evento (RSA-SHA256, URI vazia) e a assinatura confere', () => {
  const xml = copiarEvento(S1200_OUTUBRO, { id: 'ID1', perApur: '2026-11', ambiente: 'producao' })
  const assinado = assinar(xml, CERT)
  assert.match(assinado, /<Reference URI="">/)
  assert.match(assinado, /rsa-sha256/)
  assert.match(assinado, /<\/Signature><\/eSocial>$/)
  assert.ok(assinaturaConfere(assinado))
  assert.ok(!assinaturaConfere(assinado.replace('1621.00', '9999.00')))
  assert.throws(() => assinar(assinado, CERT), /já está assinado/)
})

test('lote e pedidos de consulta', () => {
  const ev = assinar(copiarEvento(S1200_OUTUBRO, { id: 'IDLOTE1', perApur: '2026-11', ambiente: 'producao' }), CERT)
  const lote = loteEventos({ empregador: empregadorDe('12345678000199'), transmissor: { tpInsc: '1', nrInsc: '12345678000199' }, eventos: [ev] })
  assert.match(lote, /^<eSocial xmlns="http:\/\/www\.esocial\.gov\.br\/schema\/lote\/eventos\/envio\/v1_1_1"><envioLoteEventos grupo="3">/)
  assert.match(lote, /<evento Id="IDLOTE1"><eSocial/)
  const pedido = assinar(pedidoIdentificadoresEmpregador(empregadorDe('12345678000199'), 'S-1200', '2026-10'), CERT)
  assert.ok(assinaturaConfere(pedido))
  const trab = assinar(pedidoIdentificadoresTrabalhador(empregadorDe('12345678000199'), '11122233344', '2026-11-01T00:00:00', '2026-11-30T23:59:59'), CERT)
  assert.match(trab, /<cpfTrab>11122233344<\/cpfTrab><dtIni>2026-11-01T00:00:00<\/dtIni>/)
  assert.ok(assinaturaConfere(trab))
  assert.throws(() => pedidoDownloadPorId(empregadorDe('12345678000199'), []), /1 a 50/)
})

const soap = (corpo) => `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><R xmlns="http://x">${corpo}</R></s:Body></s:Envelope>`

test('lê retornos do envio, do processamento, dos identificadores e do download', () => {
  const envio = lerRetornoEnvio(
    soap(
      `<eSocial xmlns="http://www.esocial.gov.br/schema/lote/eventos/envio/retornoEnvio/v1_1_0"><retornoEnvioLoteEventos><ideEmpregador><tpInsc>1</tpInsc><nrInsc>12345678</nrInsc></ideEmpregador><status><cdResposta>201</cdResposta><descResposta>Lote Recebido com Sucesso.</descResposta></status><dadosRecepcaoLote><dhRecepcao>2026-12-06T19:00:00</dhRecepcao><versaoAplicativoRecepcao>1</versaoAplicativoRecepcao><protocoloEnvio>1.2.202612.0000000000000000001</protocoloEnvio></dadosRecepcaoLote></retornoEnvioLoteEventos></eSocial>`,
    ),
  )
  assert.equal(envio.cdResposta, '201')
  assert.equal(envio.protocolo, '1.2.202612.0000000000000000001')

  const proc = lerRetornoProcessamento(
    soap(
      `<eSocial xmlns="http://www.esocial.gov.br/schema/lote/eventos/envio/retornoProcessamento/v1_3_0"><retornoProcessamentoLoteEventos><status><cdResposta>201</cdResposta><descResposta>Lote processado com sucesso.</descResposta></status><retornoEventos><evento Id="IDA"><retornoEvento><eSocial xmlns="http://www.esocial.gov.br/schema/evt/retornoEvento/v1_2_1"><retornoEvento Id="R1"><processamento><cdResposta>201</cdResposta><descResposta>Sucesso.</descResposta></processamento><recibo><nrRecibo>1.1.0000000000000000099</nrRecibo></recibo></retornoEvento></eSocial></retornoEvento></evento><evento Id="IDB"><retornoEvento><eSocial xmlns="http://www.esocial.gov.br/schema/evt/retornoEvento/v1_2_1"><retornoEvento Id="R2"><processamento><cdResposta>401</cdResposta><descResposta>Erro.</descResposta><ocorrencias><ocorrencia><tipo>1</tipo><codigo>1234</codigo><descricao>Rubrica inexistente.</descricao></ocorrencia></ocorrencias></processamento></retornoEvento></eSocial></retornoEvento></evento></retornoEventos></retornoProcessamentoLoteEventos></eSocial>`,
    ),
  )
  assert.equal(proc.eventos.length, 2)
  assert.deepEqual(proc.eventos[0], { id: 'IDA', cdResposta: '201', descResposta: 'Sucesso.', ocorrencias: [], nrRecibo: '1.1.0000000000000000099' })
  assert.equal(proc.eventos[1].ocorrencias[0].descricao, 'Rubrica inexistente.')

  const ids = lerIdentificadores(
    soap(
      `<eSocial xmlns="http://www.esocial.gov.br/schema/consulta/identificadores-eventos/retorno/v1_0_0"><retornoConsultaIdentificadoresEvts><status><cdResposta>201</cdResposta><descResposta>Ok</descResposta></status><retornoIdentificadoresEvts><qtdeTotEvtsConsulta>1</qtdeTotEvtsConsulta><dhUltimoEvtRetornado>2026-11-05T10:00:00</dhUltimoEvtRetornado><identificadoresEvts><identificadorEvt><id>IDA</id><nrRec>1.1.1</nrRec></identificadorEvt></identificadoresEvts></retornoIdentificadoresEvts></retornoConsultaIdentificadoresEvts></eSocial>`,
    ),
  )
  assert.deepEqual(ids.eventos, [{ id: 'IDA', nrRec: '1.1.1' }])

  const dl = lerDownload(
    soap(
      `<eSocial xmlns="http://www.esocial.gov.br/schema/download/solicitacao/retorno/v1_0_0"><download><status><cdResposta>200</cdResposta><descResposta>Ok</descResposta></status><retornoSolicDownloadEvts><arquivos><arquivo><status><cdResposta>201</cdResposta><descResposta>Ok</descResposta></status><evt Id="ID1123456780000002026110510000000001">${S1200_OUTUBRO}</evt><rec nrRec="1.1.0000000000000000001"><eSocial xmlns="http://www.esocial.gov.br/schema/evt/retornoEvento/v1_2_1"><retornoEvento><processamento><dhProcessamento>2026-11-05T10:00:00</dhProcessamento></processamento></retornoEvento></eSocial></rec></arquivo></arquivos></retornoSolicDownloadEvts></download></eSocial>`,
    ),
  )
  assert.equal(dl.arquivos.length, 1)
  assert.equal(dl.arquivos[0].nrRecibo, '1.1.0000000000000000001')
  assert.equal(dl.arquivos[0].dhProcessamento, '2026-11-05T10:00:00')
  assert.equal(lerRemuneracao(dl.arquivos[0].xml).perApur, '2026-10')
})

test('rubrica (S-1010)', () => {
  const r = lerRubrica(
    `<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtTabRubrica/v_S_01_03_00"><evtTabRubrica Id="X"><ideEvento/><ideEmpregador/><infoRubrica><inclusao><ideRubrica><codRubr>eSocial1000</codRubr><ideTabRubr>S</ideTabRubr><iniValid>2021-01</iniValid></ideRubrica><dadosRubrica><dscRubr>Salário</dscRubr><natRubr>1000</natRubr><tpRubr>1</tpRubr><codIncCP>11</codIncCP><codIncIRRF>11</codIncIRRF><codIncFGTS>11</codIncFGTS></dadosRubrica></inclusao></infoRubrica></evtTabRubrica></eSocial>`,
  )
  assert.equal(r.dscRubr, 'Salário')
  assert.equal(r.tpRubr, '1')
  assert.equal(r.codIncCP, '11')
  assert.equal(r.exclusao, false)
})

test('termo de autorização do Integra Contador sai assinado e confere', async () => {
  const { termoDeAutorizacao } = await import('./integra-termo.js')
  const xml = assinar(termoDeAutorizacao({ contratante: { numero: '12345678000199', nome: 'ESCRITORIO' }, autor: { numero: '98765432000188', nome: 'CLIENTE' } }), certificadoDeTeste())
  assert.match(xml, /<\/dados><Signature xmlns="http:\/\/www.w3.org\/2000\/09\/xmldsig#">/)
  assert.ok(assinaturaConfere(xml))
})
