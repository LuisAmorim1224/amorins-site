// Cálculos da folha (sem rede): INSS do empregado, FGTS, contribuição patronal, líquido,
// e o plano da folha de um período a partir da folha anterior.

// Salário mínimo nacional por ano (R$).
export const SALARIO_MINIMO = { 2025: 1518, 2026: 1621 }

// INSS do empregado: tabela progressiva (limite superior de cada faixa e alíquota).
// 2026: Portaria Interministerial MPS/MF nº 13/2026.
export const TABELA_INSS = {
  2025: [
    [1518.0, 0.075],
    [2793.88, 0.09],
    [4190.83, 0.12],
    [8157.41, 0.14],
  ],
  2026: [
    [1621.0, 0.075],
    [2902.84, 0.09],
    [4354.27, 0.12],
    [8475.55, 0.14],
  ],
}

// Contribuição patronal do MEI sobre o salário do empregado (CPP) e FGTS.
export const ALIQUOTA_CPP_MEI = 0.03
export const ALIQUOTA_FGTS = 0.08

// Arredonda para centavos (meio centavo para cima), sem o erro de ponto flutuante (121,575 → 121,58).
const centavos = (v) => Math.round(Number((Number(v) * 100).toFixed(6))) / 100

export function inssEmpregado(base, ano) {
  const tabela = TABELA_INSS[ano]
  if (!tabela) throw new Error(`Tabela do INSS de ${ano} ainda não cadastrada no portal.`)
  let resto = Math.max(0, Number(base) || 0)
  let anterior = 0
  let total = 0
  for (const [limite, aliquota] of tabela) {
    const faixa = Math.min(resto, limite - anterior)
    if (faixa <= 0) break
    total += faixa * aliquota
    resto -= faixa
    anterior = limite
  }
  // O eSocial despreza a fração de centavo (1.621,00 × 7,5% = 121,575 → 121,57), como no
  // Relatório Consolidado de Remunerações.
  return Math.floor(Number((total * 100).toFixed(6))) / 100
}

// ---------- Períodos ----------

export const ehAnual = (perApur) => /^\d{4}$/.test(perApur)
export const anoDe = (perApur) => Number(String(perApur).slice(0, 4))

export function somarMeses(aaaaMm, n) {
  const [a, m] = aaaaMm.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

export const periodoAnterior = (perApur) => (ehAnual(perApur) ? String(Number(perApur) - 1) : somarMeses(perApur, -1))

// Mesma data n meses depois (dia 31 vira o último dia do mês, se preciso).
export function somarMesesNaData(data, n) {
  const [a, m, d] = data.split('-').map(Number)
  const mes = somarMeses(`${a}-${String(m).padStart(2, '0')}`, n)
  const [na, nm] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(na, nm, 0)).getUTCDate()
  return `${mes}-${String(Math.min(d, ultimo)).padStart(2, '0')}`
}

// Período de referência do pagamento seguinte: mensal soma 1 mês; 13º (anual) soma 1 ano.
export const proximoPerRef = (perRef) => (ehAnual(perRef) ? String(Number(perRef) + 1) : somarMeses(perRef, 1))

// ---------- Janelas de recepção (consulta de eventos do trabalhador) ----------

// Data e hora no horário de Brasília (AAAA-MM-DDThh:mm:ss).
function dataHora(d) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const v = (t) => p.find((x) => x.type === t).value
  return `${v('year')}-${v('month')}-${v('day')}T${v('hour')}:${v('minute')}:${v('second')}`
}

// Meses em que os eventos de um período costumam ser recebidos: os dois seguintes ao período
// (o 13º, em dezembro e janeiro). Cada janela tem no máximo 31 dias e termina 1 hora antes de agora.
export function janelasDeRecepcao(perApur, agora = new Date()) {
  const primeiro = ehAnual(perApur) ? `${perApur}-12` : somarMeses(perApur, 1)
  const limite = dataHora(new Date(agora.getTime() - 61 * 60 * 1000))
  return [primeiro, somarMeses(primeiro, 1)]
    .map((mes) => {
      const [a, m] = mes.split('-').map(Number)
      const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
      const fim = `${mes}-${String(ultimo).padStart(2, '0')}T23:59:59`
      return { dtIni: `${mes}-01T00:00:00`, dtFim: fim < limite ? fim : limite }
    })
    .filter((j) => j.dtIni < j.dtFim)
}

export const nomePeriodo = (perApur) => {
  if (ehAnual(perApur)) return `13º salário ${perApur}`
  const [a, m] = perApur.split('-')
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  return `${meses[Number(m) - 1]}/${a}`
}

// ---------- Resumo de um demonstrativo ----------

const BASE_INSS = new Set(['11', '12', '15', '16', '21', '22'])
const BASE_CPP = new Set(['11', '12', '13', '14', '21', '22'])
const BASE_FGTS = new Set(['11', '12', '21'])
const DESCONTO_INSS = new Set(['31', '32'])

const sinal = (r) => (r?.tpRubr === '2' ? -1 : r?.tpRubr === '1' ? 1 : 0)
const chaveRubrica = (codRubr, ideTabRubr) => `${ideTabRubr || ''}|${codRubr}`
export const rubricaDe = (rubricas, item) =>
  rubricas[chaveRubrica(item.codRubr, item.ideTabRubr)] || Object.values(rubricas).find((r) => r.codRubr === item.codRubr) || null

export function mapaDeRubricas(lista) {
  const mapa = {}
  for (const r of lista || []) if (!r.exclusao) mapa[chaveRubrica(r.codRubr, r.ideTabRubr)] = r
  return mapa
}

export function resumoDemonstrativo(itens, rubricas, ano) {
  let proventos = 0
  let descontos = 0
  let baseInss = 0
  let baseCpp = 0
  let baseFgts = 0
  let inssDescontado = 0
  const desconhecidas = []
  for (const item of itens) {
    const r = rubricaDe(rubricas, item)
    if (!r) desconhecidas.push(item.codRubr)
    const v = Number(item.vrRubr) || 0
    if (r?.tpRubr === '1') proventos += v
    if (r?.tpRubr === '2') descontos += v
    if (r && BASE_INSS.has(r.codIncCP)) baseInss += sinal(r) * v
    if (r && BASE_CPP.has(r.codIncCP)) baseCpp += sinal(r) * v
    if (r && BASE_FGTS.has(r.codIncFGTS)) baseFgts += sinal(r) * v
    if (r && DESCONTO_INSS.has(r.codIncCP)) inssDescontado += v
  }
  const resumo = {
    proventos: centavos(proventos),
    descontos: centavos(descontos),
    liquido: centavos(proventos - descontos),
    baseInss: centavos(baseInss),
    inssDescontado: centavos(inssDescontado),
    inssCalculado: TABELA_INSS[ano] ? inssEmpregado(baseInss, ano) : null,
    cppPatronal: centavos(baseCpp * ALIQUOTA_CPP_MEI),
    baseFgts: centavos(baseFgts),
    fgts: centavos(baseFgts * ALIQUOTA_FGTS),
    desconhecidas,
  }
  resumo.avisos = []
  if (desconhecidas.length) resumo.avisos.push(`Rubricas sem cadastro lido no eSocial: ${desconhecidas.join(', ')}.`)
  if (resumo.inssCalculado !== null && Math.abs(resumo.inssCalculado - resumo.inssDescontado) > 0.01)
    resumo.avisos.push(`INSS descontado (${resumo.inssDescontado.toFixed(2)}) diferente do calculado pela tabela (${resumo.inssCalculado.toFixed(2)}).`)
  return resumo
}

/**
 * Valores sugeridos para o período novo: repete os do período anterior; se o salário era o
 * mínimo do ano anterior e o mínimo mudou, passa para o novo; e refaz o desconto do INSS pela
 * tabela do ano. Devolve { [codRubr]: valor } e as mudanças feitas, para mostrar na prévia.
 */
export function sugerirValores(itens, rubricas, ano) {
  const valores = {}
  const mudancas = []
  const minimoAnterior = SALARIO_MINIMO[ano - 1]
  const minimoAtual = SALARIO_MINIMO[ano]
  for (const item of itens) {
    let v = Number(item.vrRubr) || 0
    const r = rubricaDe(rubricas, item)
    if (r?.tpRubr === '1' && r.natRubr === '1000' && minimoAnterior && minimoAtual && v === minimoAnterior && minimoAtual !== v) {
      mudancas.push(`Salário de ${minimoAnterior.toFixed(2)} para o mínimo de ${ano} (${minimoAtual.toFixed(2)}).`)
      v = minimoAtual
    }
    valores[item.codRubr] = v
  }
  const comNovos = itens.map((i) => ({ ...i, vrRubr: valores[i.codRubr] }))
  const descontoInss = itens.filter((i) => DESCONTO_INSS.has(rubricaDe(rubricas, i)?.codIncCP))
  if (descontoInss.length === 1 && TABELA_INSS[ano]) {
    const { baseInss } = resumoDemonstrativo(comNovos, rubricas, ano)
    const novo = inssEmpregado(baseInss, ano)
    const cod = descontoInss[0].codRubr
    if (Math.abs(novo - valores[cod]) > 0.005) {
      mudancas.push(`INSS do empregado refeito pela tabela de ${ano}: ${valores[cod].toFixed(2)} → ${novo.toFixed(2)}.`)
      valores[cod] = novo
    }
  }
  return { valores, mudancas }
}
