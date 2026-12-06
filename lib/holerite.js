import PDFDocument from 'pdfkit'
import { FONTE_NEGRITO, FONTE_REGULAR } from './danfse-recursos.js'
import { nomePeriodo } from './folha.js'
export { mensagemHolerite, nomesDoTexto, textoDosEmpregados } from './holerite-texto.js'

// Holerite (recibo de pagamento de salário) de cada empregado, montado com os valores da folha que
// o portal enviou ao eSocial. Vai para a Área do Cliente quando a folha fecha.

const so = (v) => String(v ?? '').replace(/\D/g, '')
const cpf = (v) => so(v).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
const cnpj = (v) => so(v).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Linhas do holerite a partir dos itens do demonstrativo (com a rubrica S-1010 de cada um).
export function linhasDoHolerite(itens) {
  const linhas = []
  for (const i of itens || []) {
    const r = i.rubrica || {}
    if (r.tpRubr !== '1' && r.tpRubr !== '2') continue // informativas não aparecem para o empregado
    linhas.push({
      codigo: i.codRubr,
      descricao: r.dscRubr || i.codRubr,
      referencia: i.qtdRubr ? String(i.qtdRubr).replace('.', ',') : '',
      provento: r.tpRubr === '1' ? Number(i.vrRubr) || 0 : null,
      desconto: r.tpRubr === '2' ? Number(i.vrRubr) || 0 : null,
    })
  }
  return linhas
}

// Nome do arquivo na Área do Cliente: "2026-11 Holerite José Roberto.pdf".
export function nomeArquivoHolerite(perApur, nomeEmpregado, cpfEmpregado) {
  const quem = String(nomeEmpregado || '').trim().split(/\s+/).slice(0, 2).join(' ') || `CPF final ${so(cpfEmpregado).slice(-4)}`
  return `${perApur} Holerite ${quem}.pdf`
}

// Gera o PDF de um demonstrativo. dados: { empregador: {nome, cnpj}, empregado: {nome, cpf},
// perApur, demonstrativo: {matricula, itens, resumo} }.
export function gerarHolerite({ empregador, empregado, perApur, demonstrativo }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: `Holerite ${nomePeriodo(perApur)}` } })
    const partes = []
    doc.on('data', (p) => partes.push(p))
    doc.on('end', () => resolve(Buffer.concat(partes)))
    doc.on('error', reject)
    doc.registerFont('r', FONTE_REGULAR)
    doc.registerFont('b', FONTE_NEGRITO)

    const x0 = 40
    const largura = 515
    const caixa = (y, h) => doc.lineWidth(0.7).rect(x0, y, largura, h).stroke()
    const rotulo = (t, x, y) => doc.font('r').fontSize(7).fillColor('#555').text(t, x, y)
    const valor = (t, x, y, w, opts = {}) => doc.font(opts.negrito ? 'b' : 'r').fontSize(opts.tam || 9.5).fillColor('#000').text(t, x, y, { width: w, ...opts })

    // Cabeçalho
    let y = 40
    caixa(y, 46)
    valor('RECIBO DE PAGAMENTO DE SALÁRIO', x0 + 8, y + 8, 330, { negrito: true, tam: 12 })
    valor(`Competência: ${nomePeriodo(perApur)}`, x0 + 8, y + 27, 330)

    // Empregador e empregado
    y += 54
    caixa(y, 64)
    rotulo('EMPREGADOR', x0 + 8, y + 6)
    valor(empregador.nome || '', x0 + 8, y + 16, 360, { negrito: true })
    rotulo('CNPJ', x0 + 380, y + 6)
    valor(cnpj(empregador.cnpj), x0 + 380, y + 16, 130)
    rotulo('EMPREGADO', x0 + 8, y + 34)
    valor(empregado.nome || '-', x0 + 8, y + 44, 300, { negrito: true })
    rotulo('CPF', x0 + 310, y + 34)
    valor(cpf(empregado.cpf), x0 + 310, y + 44, 100)
    rotulo('MATRÍCULA', x0 + 420, y + 34)
    valor(demonstrativo.matricula || '-', x0 + 420, y + 44, 90)

    // Tabela de verbas
    y += 72
    const cols = [
      { t: 'CÓD.', x: x0 + 8, w: 72 },
      { t: 'DESCRIÇÃO', x: x0 + 84, w: 188 },
      { t: 'REFERÊNCIA', x: x0 + 275, w: 70, a: 'right' },
      { t: 'PROVENTOS', x: x0 + 350, w: 75, a: 'right' },
      { t: 'DESCONTOS', x: x0 + 430, w: 77, a: 'right' },
    ]
    const linhas = linhasDoHolerite(demonstrativo.itens)
    const alturaTabela = Math.max(160, 22 + linhas.length * 16 + 8)
    caixa(y, alturaTabela)
    doc.moveTo(x0, y + 18).lineTo(x0 + largura, y + 18).stroke()
    for (const c of cols) doc.font('r').fontSize(7).fillColor('#555').text(c.t, c.x, y + 6, { width: c.w, align: c.a || 'left' })
    let yl = y + 24
    for (const l of linhas) {
      valor(l.codigo, cols[0].x, yl, cols[0].w)
      valor(l.descricao, cols[1].x, yl, cols[1].w)
      valor(l.referencia, cols[2].x, yl, cols[2].w, { align: 'right' })
      valor(l.provento === null ? '' : dinheiro(l.provento), cols[3].x, yl, cols[3].w, { align: 'right' })
      valor(l.desconto === null ? '' : dinheiro(l.desconto), cols[4].x, yl, cols[4].w, { align: 'right' })
      yl += 16
    }

    // Totais
    const resumo = demonstrativo.resumo || {}
    const proventos = linhas.reduce((s, l) => s + (l.provento || 0), 0)
    const descontos = linhas.reduce((s, l) => s + (l.desconto || 0), 0)
    y += alturaTabela + 8
    caixa(y, 44)
    rotulo('TOTAL DE PROVENTOS', x0 + 300, y + 6)
    valor(dinheiro(proventos), x0 + 300, y + 16, 125, { align: 'right' })
    rotulo('TOTAL DE DESCONTOS', x0 + 430, y + 6)
    valor(dinheiro(descontos), x0 + 430, y + 16, 77, { align: 'right' })
    rotulo('VALOR LÍQUIDO', x0 + 8, y + 6)
    valor(`R$ ${dinheiro(proventos - descontos)}`, x0 + 8, y + 18, 200, { negrito: true, tam: 12 })

    // Bases
    y += 52
    caixa(y, 36)
    const bases = [
      ['SALÁRIO DE CONTRIBUIÇÃO INSS', resumo.baseInss],
      ['BASE DE CÁLCULO FGTS', resumo.baseFgts],
      ['FGTS DO MÊS (8%)', resumo.fgts],
    ]
    bases.forEach(([t, v], i) => {
      rotulo(t, x0 + 8 + i * 170, y + 6)
      valor(v === null || v === undefined ? '-' : dinheiro(v), x0 + 8 + i * 170, y + 17, 160)
    })

    // Assinatura
    y += 70
    valor('Declaro ter recebido a importância líquida discriminada neste recibo.', x0, y, largura, { tam: 8.5 })
    y += 40
    doc.moveTo(x0, y).lineTo(x0 + 220, y).stroke()
    doc.moveTo(x0 + 290, y).lineTo(x0 + largura, y).stroke()
    rotulo('DATA', x0, y + 4)
    rotulo('ASSINATURA DO EMPREGADO', x0 + 290, y + 4)

    doc.end()
  })
}

