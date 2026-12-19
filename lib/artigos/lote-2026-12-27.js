// Artigos agendados de 27/12/2026 a 02/01/2027 (um por dia).
// Mesmo formato dos artigos que mais trazem cliques no Google: um documento ou serviço específico,
// passo a passo, por que ele não sai e como resolver.
export default [
  {
    slug: 'como-emitir-das-mei',
    titulo: 'Como emitir o DAS do MEI passo a passo (e o que fazer se não gerar)',
    descricao:
      'Como gerar a guia mensal do MEI no PGMEI, pagar por boleto ou Pix, emitir guias atrasadas e resolver quando o sistema não deixa gerar.',
    data: '2026-12-27',
    whatsapp: 'Olá! Li o artigo sobre o DAS do MEI e não estou conseguindo emitir a minha guia.',
    secoes: [
      {
        p: [
          'O DAS é a guia mensal que o MEI paga para ficar em dia com o INSS e com os impostos. Ele vence todo mês, mesmo que você não tenha faturado nada.',
        ],
      },
      {
        h2: 'Como emitir passo a passo',
        lista: [
          'Entre no PGMEI, o programa gerador do DAS do MEI, pelo Portal do Empreendedor.',
          'Informe o CNPJ e faça a verificação de segurança.',
          'Escolha a opção de emitir guia de pagamento e selecione o ano.',
          'Marque o mês (ou os meses) que quer pagar e clique em apurar.',
          'Gere o PDF da guia, que pode ser paga por boleto ou Pix.',
        ],
      },
      {
        h2: 'Como pagar guias atrasadas',
        p: [
          'No mesmo PGMEI, os meses em aberto aparecem para marcar. A guia já sai com multa e juros calculados. Se forem muitos meses, pode valer mais a pena parcelar.',
        ],
      },
      {
        h2: 'O sistema não deixa gerar. Por quê?',
        lista: [
          'Débitos antigos foram enviados para a dívida ativa e precisam ser pagos em outro sistema.',
          'A declaração anual do MEI (DASN-SIMEI) do ano anterior não foi entregue.',
          'O MEI foi desenquadrado ou o CNPJ está baixado.',
          'O site está instável: tente de novo mais tarde ou em outro navegador.',
        ],
      },
      {
        h2: 'Precisa de ajuda?',
        p: [
          'Se a guia não sai ou os valores parecem errados, um contador consegue ver o que está travando e colocar o MEI em dia.',
        ],
      },
    ],
  },
  {
    slug: 'como-gerar-das-simples-nacional',
    titulo: 'Como gerar o DAS do Simples Nacional no PGDAS-D',
    descricao:
      'O passo a passo para declarar o faturamento e gerar a guia mensal do Simples Nacional, os erros mais comuns e como corrigir uma declaração errada.',
    data: '2026-12-28',
    whatsapp: 'Olá! Li o artigo sobre o DAS do Simples e preciso de ajuda com a guia da minha empresa.',
    secoes: [
      {
        p: [
          'Diferente do MEI, a empresa do Simples Nacional precisa informar todo mês quanto faturou para o sistema calcular o imposto. Isso é feito no PGDAS-D, e só depois a guia é gerada.',
        ],
      },
      {
        h2: 'Passo a passo',
        lista: [
          'Entre no PGDAS-D pelo Portal do Simples Nacional, com código de acesso ou certificado digital.',
          'Escolha o mês de apuração.',
          'Informe a receita do mês separada por tipo de atividade (venda, serviço, com ou sem retenção).',
          'Confira o cálculo e transmita a declaração.',
          'Gere o DAS e pague até o vencimento.',
        ],
      },
      {
        h2: 'Erros comuns',
        lista: [
          'Lançar a receita na atividade errada e pagar imposto de um anexo mais caro.',
          'Esquecer de marcar a retenção de ISS quando o cliente já reteve.',
          'Não declarar meses sem faturamento: eles também precisam ser transmitidos.',
        ],
      },
      {
        h2: 'Declarei errado. E agora?',
        p: [
          'É possível retificar a declaração no próprio PGDAS-D. Se o valor pago foi maior do que o devido, dá para pedir restituição ou compensação. Um contador confere a apuração e faz a correção sem gerar multa a mais.',
        ],
      },
    ],
  },
  {
    slug: 'cnpj-suspenso-o-que-fazer',
    titulo: 'CNPJ suspenso: o que significa e como regularizar',
    descricao:
      'Por que um CNPJ fica com a situação "suspensa", o que a empresa não consegue fazer enquanto isso e o passo a passo para voltar a ficar ativa.',
    data: '2026-12-29',
    whatsapp: 'Olá! Li o artigo sobre CNPJ suspenso e a minha empresa está nessa situação.',
    secoes: [
      {
        p: [
          'A situação "suspensa" aparece no cartão CNPJ quando a Receita encontra algum problema no cadastro da empresa. Ela é diferente da situação inapta, que acontece por falta de declarações, mas também trava a vida da empresa.',
        ],
      },
      {
        h2: 'Por que o CNPJ é suspenso',
        lista: [
          'Inconsistência nos dados cadastrais, como endereço ou sócios.',
          'Problemas na documentação apresentada na abertura ou em alterações.',
          'Pedido de baixa ainda em andamento.',
          'Pendências apontadas em procedimentos de fiscalização.',
        ],
      },
      {
        h2: 'O que a empresa não consegue fazer',
        p: [
          'Com o CNPJ suspenso, a empresa pode ter problemas para emitir nota fiscal, tirar certidões, movimentar a conta bancária e fechar contratos.',
        ],
      },
      {
        h2: 'Como regularizar',
        lista: [
          'Consulte o cartão CNPJ e o relatório de situação fiscal para descobrir o motivo.',
          'Corrija o cadastro ou apresente a documentação que a Receita pedir.',
          'Acompanhe o processo até a situação voltar para "ativa".',
        ],
      },
    ],
  },
  {
    slug: 'procuracao-ecac-para-o-contador',
    titulo: 'Procuração no e-CAC: como autorizar o contador a cuidar da empresa',
    descricao:
      'Como dar acesso ao seu contador na Receita Federal pelo e-CAC ou pelo gov.br, sem passar senha, e como cancelar a autorização quando quiser.',
    data: '2026-12-30',
    whatsapp: 'Olá! Li o artigo sobre procuração no e-CAC e quero autorizar um contador para a minha empresa.',
    secoes: [
      {
        p: [
          'Para cuidar das declarações, parcelamentos e certidões da sua empresa, o contador precisa de acesso aos sistemas da Receita. O jeito seguro de fazer isso é pela procuração eletrônica, sem precisar passar a sua senha do gov.br.',
        ],
      },
      {
        h2: 'Como fazer passo a passo',
        lista: [
          'Entre no e-CAC com a conta gov.br ou o certificado digital da empresa.',
          'Procure a opção de procurações e escolha cadastrar uma nova.',
          'Informe o CPF ou CNPJ do contador.',
          'Escolha os serviços que ele pode acessar (ou todos) e a data de validade.',
          'Confirme. A autorização vale na hora.',
        ],
      },
      {
        h2: 'Não consigo entrar no e-CAC',
        p: [
          'O acesso pelo gov.br exige conta nível prata ou ouro. Se a sua conta for bronze, dá para subir o nível validando o rosto pelo aplicativo gov.br ou entrando pelo internet banking de alguns bancos.',
        ],
      },
      {
        h2: 'Como cancelar',
        p: [
          'Na mesma área de procurações, é possível cancelar a autorização a qualquer momento, por exemplo, quando você troca de contador.',
        ],
      },
    ],
  },
  {
    slug: 'opcao-pelo-simples-nacional',
    titulo: 'Opção pelo Simples Nacional: como pedir em janeiro e não perder o prazo',
    descricao:
      'Quem pode pedir a entrada no Simples Nacional, como fazer a opção pelo portal, o prazo de janeiro e o que fazer se o pedido for negado.',
    data: '2026-12-31',
    whatsapp: 'Olá! Li o artigo sobre a opção pelo Simples Nacional e quero colocar a minha empresa no Simples.',
    secoes: [
      {
        p: [
          'A empresa que já existe e quer entrar no Simples Nacional só pode pedir uma vez por ano, em janeiro. Quem perde o prazo fica o ano inteiro em outro regime, normalmente mais caro.',
        ],
      },
      {
        h2: 'Como pedir passo a passo',
        lista: [
          'Entre no Portal do Simples Nacional com certificado digital ou código de acesso.',
          'Escolha a opção de solicitação de opção pelo Simples Nacional.',
          'Confira os dados da empresa e confirme o pedido.',
          'Acompanhe o resultado pelo mesmo portal.',
        ],
      },
      {
        h2: 'Qual o prazo',
        p: [
          'O pedido pode ser feito até o último dia útil de janeiro. Se for aceito, a empresa entra no Simples desde o começo do ano.',
        ],
      },
      {
        h2: 'Por que o pedido é negado',
        lista: [
          'Dívidas com a Receita, o estado ou a prefeitura sem parcelamento.',
          'Atividade que não pode estar no Simples.',
          'Falta de inscrição municipal ou estadual, quando é exigida.',
          'Sócio que participa de outra empresa em situações não permitidas.',
        ],
      },
      {
        h2: 'Dá para resolver ainda em janeiro',
        p: [
          'Se o motivo for dívida ou cadastro, regularizar ainda dentro do prazo permite que o pedido seja aceito. Por isso vale fazer a opção logo no começo do mês e ter tempo para corrigir o que aparecer.',
        ],
      },
    ],
  },
  {
    slug: 'inscricao-estadual-como-tirar',
    titulo: 'Inscrição estadual: quem precisa e como tirar',
    descricao:
      'O que é a inscrição estadual, quais empresas são obrigadas a ter, como pedir na Sefaz e o que acontece se a inscrição for suspensa.',
    data: '2027-01-01',
    whatsapp: 'Olá! Li o artigo sobre inscrição estadual e preciso de ajuda com a da minha empresa.',
    secoes: [
      {
        p: [
          'A inscrição estadual é o registro da empresa na Secretaria da Fazenda do estado. É ela que permite vender mercadorias com nota fiscal e recolher o ICMS.',
        ],
      },
      {
        h2: 'Quem precisa',
        lista: [
          'Comércio e indústria.',
          'Empresas de transporte entre cidades e estados.',
          'Empresas de comunicação e energia.',
          'MEI que vende produtos, em boa parte dos estados.',
        ],
      },
      {
        h2: 'Como tirar',
        p: [
          'Em muitos estados, a inscrição é feita junto com a abertura da empresa, pela Junta Comercial. Nos outros, o pedido é feito no portal da Sefaz, com os dados da empresa, do contador e do local de funcionamento.',
        ],
      },
      {
        h2: 'Inscrição suspensa ou cancelada',
        p: [
          'A falta de declarações estaduais ou de movimento por muito tempo pode levar à suspensão. Com a inscrição suspensa, a empresa não emite nota de venda. A regularização passa por entregar o que faltou e pedir a reativação na Sefaz.',
        ],
      },
    ],
  },
  {
    slug: 'inscricao-municipal-como-tirar',
    titulo: 'Inscrição municipal: o que é e como tirar para emitir nota de serviço',
    descricao:
      'Por que quem presta serviço precisa de inscrição municipal, como pedir na prefeitura e o que fazer quando a nota fiscal de serviço não libera.',
    data: '2027-01-02',
    whatsapp: 'Olá! Li o artigo sobre inscrição municipal e não estou conseguindo emitir nota de serviço.',
    secoes: [
      {
        p: [
          'A inscrição municipal é o cadastro da empresa na prefeitura. Para quem presta serviço, ela é essencial: sem ela não dá para emitir nota fiscal de serviço nem recolher o ISS do jeito certo.',
        ],
      },
      {
        h2: 'Como tirar',
        lista: [
          'Em muitas cidades, a inscrição sai junto com a abertura da empresa.',
          'Nas demais, o pedido é feito no portal da prefeitura, com o contrato social e os dados do endereço.',
          'Algumas prefeituras pedem vistoria ou alvará antes de liberar.',
        ],
      },
      {
        h2: 'Tenho inscrição, mas a nota não libera',
        lista: [
          'A atividade cadastrada na prefeitura não bate com o serviço que você quer emitir.',
          'Falta a autorização para emissão de nota no sistema da prefeitura ou no Emissor Nacional.',
          'Existem taxas ou ISS em atraso que bloqueiam a emissão.',
        ],
      },
      {
        h2: 'Como resolver',
        p: [
          'O contador confere o cadastro na prefeitura, ajusta as atividades e regulariza o que estiver pendente. Assim você volta a emitir nota e não perde clientes.',
        ],
      },
    ],
  },
]
