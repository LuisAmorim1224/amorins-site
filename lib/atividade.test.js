import { test } from 'node:test'
import assert from 'node:assert/strict'
import { atividadeDoCliente, tipoDoCnae } from './atividade.js'

test('tipo de cada CNAE pela divisão, com as exceções', () => {
  assert.equal(tipoDoCnae('47.11-3-02'), 'comercio') // minimercado
  assert.equal(tipoDoCnae('46.39-7-01'), 'comercio') // atacado
  assert.equal(tipoDoCnae('56.11-2-03'), 'comercio') // lanchonete/sorveteria
  assert.equal(tipoDoCnae('10.53-8-00'), 'industria') // fabricação de sorvetes
  assert.equal(tipoDoCnae('45.20-0-01'), 'servico') // mecânica
  assert.equal(tipoDoCnae('45.30-7-03'), 'comercio') // peças
  assert.equal(tipoDoCnae('33.14-7-10'), 'servico') // manutenção de máquinas
  assert.equal(tipoDoCnae('73.19-0-02'), 'servico')
  assert.equal(tipoDoCnae('77.32-2-01'), 'servico') // locação: nota 99.01.01 no Emissor Nacional
  assert.equal(tipoDoCnae('49.30-2-02'), 'transporte')
  assert.equal(tipoDoCnae('49.30-2-01'), 'servico')
  assert.equal(tipoDoCnae(''), null)
})

test('só comércio/indústria: não emite NFS-e', () => {
  const beco = {
    cnae_principal: { codigo: '56.11-2-03', descricao: 'Lanchonetes, casas de chá, de sucos e similares' },
    cnaes_secundarios: [{ codigo: '10.53-8-00', descricao: 'Fabricação de sorvetes' }],
  }
  const a = atividadeDoCliente(beco)
  assert.equal(a.classe, 'comercio')
  assert.equal(a.emiteNfse, false)
  assert.equal(a.cnaes[0].principal, true)
})

test('misto mantém as notas de serviço', () => {
  const a = atividadeDoCliente({
    cnae_principal: { codigo: '47.11-3-02' },
    cnaes_secundarios: [{ codigo: '45.20-0-01' }],
  })
  assert.equal(a.classe, 'misto')
  assert.equal(a.emiteNfse, true)
})

test('M3 é serviço', () => {
  const a = atividadeDoCliente({
    cnae_principal: { codigo: '49.30-2-01' },
    cnaes_secundarios: [{ codigo: '73.19-0-02' }, { codigo: '77.32-2-01' }, { codigo: '43.99-1-99' }],
  })
  assert.equal(a.classe, 'servico')
  assert.equal(a.emiteNfse, true)
})

test('sem CNAE não esconde as notas', () => {
  const a = atividadeDoCliente({})
  assert.equal(a.classe, 'sem_cnae')
  assert.equal(a.emiteNfse, true)
})

test('correção manual do escritório vale mais que a automática', () => {
  const a = atividadeDoCliente({ cnae_principal: { codigo: '47.11-3-02' }, atividade_manual: 'misto' })
  assert.equal(a.classe, 'misto')
  assert.equal(a.automatica, 'comercio')
  assert.equal(a.manual, true)
  assert.equal(a.emiteNfse, true)
  assert.equal(atividadeDoCliente({ cnae_principal: { codigo: '62.01-5-01' }, atividade_manual: 'comercio' }).emiteNfse, false)
  assert.equal(atividadeDoCliente({ cnae_principal: { codigo: '62.01-5-01' }, atividade_manual: 'xx' }).classe, 'servico')
})
