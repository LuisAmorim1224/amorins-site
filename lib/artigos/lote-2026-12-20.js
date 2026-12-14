// Artigos agendados de 20/12 a 26/12/2026 (um por dia).
// Seguem o formato do artigo que mais trouxe cliques no Google (certidão do FGTS): um documento
// específico, como tirar passo a passo, por que ele não sai e como resolver.
export default [
  {
    slug: 'cartao-cnpj-comprovante-de-inscricao',
    titulo: 'Cartão CNPJ: como emitir o comprovante de inscrição e ver a situação cadastral',
    descricao:
      'Passo a passo para tirar o cartão CNPJ de graça, o que significa cada situação cadastral (ativa, suspensa, inapta, baixada) e o que fazer se não for "ativa".',
    data: '2026-12-20',
    whatsapp: 'Olá! Li o artigo sobre cartão CNPJ e a situação da minha empresa não está ativa.',
    secoes: [
      {
        p: [
          'O cartão CNPJ, chamado oficialmente de comprovante de inscrição e de situação cadastral, é o documento mais pedido por bancos, fornecedores e clientes. Ele mostra os dados da empresa e, principalmente, se o CNPJ está regular.',
        ],
      },
      {
        h2: 'Como emitir passo a passo',
        lista: [
          'Entre na página de emissão do comprovante de inscrição no site da Receita Federal.',
          'Digite o número do CNPJ e marque a verificação de segurança.',
          'Clique em consultar e, na tela seguinte, use a opção de imprimir ou salvar em PDF.',
        ],
      },
      {
        h2: 'O que significa cada situação cadastral',
        lista: [
          'Ativa: a empresa está regular no cadastro.',
          'Suspensa: há alguma pendência cadastral ou de documentação a resolver.',
          'Inapta: a empresa deixou de entregar declarações ou não foi localizada no endereço.',
          'Baixada: o CNPJ foi encerrado.',
          'Nula: o cadastro foi anulado por algum vício na inscrição.',
        ],
      },
      {
        h2: 'O site não carrega ou dá erro',
        p: [
          'Se a página demorar ou mostrar erro, tente novamente depois de alguns minutos ou em outro navegador. Se a mensagem disser que o CNPJ não existe, confira os números digitados. Uma empresa recém-aberta pode levar um ou dois dias para aparecer.',
        ],
      },
      {
        h2: 'A situação não está ativa. E agora?',
        p: [
          'Suspensa ou inapta não se resolve sozinha: é preciso entregar as declarações em atraso ou corrigir o cadastro e pedir a regularização. Quanto antes for feito, menor a multa e menor o risco de a empresa ter o CNPJ baixado.',
        ],
      },
    ],
  },
  {
    slug: 'certidao-negativa-estadual-sefaz',
    titulo: 'Certidão negativa estadual (Sefaz): como tirar e por que ela sai positiva',
    descricao:
      'Como emitir a certidão de débitos do estado no site da Sefaz, os motivos mais comuns de ela sair positiva e como regularizar o ICMS.',
    data: '2026-12-21',
    whatsapp: 'Olá! Li o artigo sobre certidão estadual e a da minha empresa saiu positiva.',
    secoes: [
      {
        p: [
          'A certidão negativa estadual mostra se a empresa tem dívidas com o estado, principalmente de ICMS. Ela é pedida em licitações, financiamentos e no cadastro de fornecedores de empresas maiores.',
        ],
      },
      {
        h2: 'Como tirar passo a passo',
        lista: [
          'Entre no site da Secretaria da Fazenda (Sefaz) do estado da empresa.',
          'Procure a opção de certidão negativa ou certidão de débitos tributários.',
          'Informe o CNPJ ou a inscrição estadual e emita o documento em PDF.',
          'Confira a validade: ela é curta e varia de estado para estado.',
        ],
      },
      {
        h2: 'Por que a certidão sai positiva',
        lista: [
          'ICMS declarado e não pago.',
          'Declarações estaduais não entregues ou entregues com erro.',
          'Parcelamento com parcelas em atraso.',
          'Inscrição estadual suspensa ou cancelada.',
        ],
      },
      {
        h2: 'Empresa só de serviço também precisa?',
        p: [
          'Quem não tem inscrição estadual normalmente consegue a certidão pelo CNPJ e ela sai negativa. Se aparecer alguma pendência, vale conferir se não existe uma inscrição estadual antiga aberta em nome da empresa.',
        ],
      },
      {
        h2: 'Como resolver',
        p: [
          'O caminho é levantar o que está em aberto, entregar o que faltou e pagar ou parcelar os débitos. Com parcelamento em dia, a empresa costuma conseguir a certidão positiva com efeitos de negativa, que vale como uma negativa.',
        ],
      },
    ],
  },
  {
    slug: 'certidao-negativa-municipal',
    titulo: 'Certidão negativa municipal: como tirar e resolver pendências na prefeitura',
    descricao:
      'Como emitir a certidão de débitos da prefeitura, os motivos de ela sair positiva (ISS, taxas, IPTU) e o que fazer para regularizar.',
    data: '2026-12-22',
    whatsapp: 'Olá! Li o artigo sobre certidão municipal e preciso regularizar a minha empresa na prefeitura.',
    secoes: [
      {
        p: [
          'A certidão negativa municipal comprova que a empresa não tem dívidas com a prefeitura. Ela é exigida em licitações, contratos públicos e, às vezes, em renovação de alvará.',
        ],
      },
      {
        h2: 'Como tirar',
        lista: [
          'Entre no portal de serviços da prefeitura da cidade onde a empresa está registrada.',
          'Procure por certidão negativa de débitos ou certidão de regularidade fiscal.',
          'Informe o CNPJ ou a inscrição municipal e emita o documento.',
        ],
      },
      {
        h2: 'Por que ela sai positiva',
        lista: [
          'ISS declarado e não pago, ou ISS de notas fiscais sem a guia correspondente.',
          'Taxas de licença ou de fiscalização em atraso.',
          'IPTU do imóvel vinculado à empresa.',
          'Declarações mensais de serviços não entregues.',
        ],
      },
      {
        h2: 'Como resolver',
        p: [
          'Primeiro, emita o extrato de débitos no portal da prefeitura para ver exatamente o que está em aberto. Depois, pague ou parcele. Muitas prefeituras fazem programas de desconto em juros e multas no fim do ano, o que pode baratear bastante a regularização.',
        ],
      },
    ],
  },
  {
    slug: 'ccmei-certificado-do-mei',
    titulo: 'CCMEI: como emitir o certificado do MEI e para que ele serve',
    descricao:
      'Passo a passo para tirar o Certificado da Condição de MEI (CCMEI) de graça, o que ele mostra e o que fazer se o MEI estiver desenquadrado ou baixado.',
    data: '2026-12-23',
    whatsapp: 'Olá! Li o artigo sobre o CCMEI e tenho dúvida sobre a situação do meu MEI.',
    secoes: [
      {
        p: [
          'O CCMEI é o documento que comprova que você é microempreendedor individual. Ele substitui o contrato social e é pedido para abrir conta PJ, alugar ponto comercial, emitir nota e fechar contratos.',
        ],
      },
      {
        h2: 'Como emitir passo a passo',
        lista: [
          'Entre no Portal do Empreendedor, na área de serviços do MEI.',
          'Escolha a opção de emitir o comprovante (CCMEI).',
          'Faça o login com a sua conta gov.br.',
          'Visualize e salve o certificado em PDF.',
        ],
      },
      {
        h2: 'O que o certificado mostra',
        p: [
          'Nome empresarial, CNPJ, endereço, atividades permitidas, data de abertura e a situação do MEI. Se alguma informação estiver errada, dá para corrigir pela própria opção de atualização cadastral do portal.',
        ],
      },
      {
        h2: 'Não consigo emitir. Por quê?',
        lista: [
          'Problema no login gov.br (nível da conta ou senha).',
          'O MEI foi desenquadrado e passou a ser microempresa.',
          'O CNPJ foi baixado ou está inapto por falta de declarações.',
        ],
      },
      {
        h2: 'Se o MEI foi desenquadrado ou ficou inapto',
        p: [
          'Nesses casos, o CCMEI deixa de valer e a empresa passa a ter outras obrigações. É hora de falar com um contador para regularizar e evitar multas.',
        ],
      },
    ],
  },
  {
    slug: 'relatorio-de-situacao-fiscal',
    titulo: 'Relatório de situação fiscal: como consultar e entender as pendências',
    descricao:
      'O que é o relatório de situação fiscal da Receita, como tirar pelo e-CAC e como ler cada tipo de pendência que aparece nele.',
    data: '2026-12-24',
    whatsapp: 'Olá! Li o artigo sobre relatório de situação fiscal e quero entender as pendências da minha empresa.',
    secoes: [
      {
        p: [
          'Quando a certidão federal não sai, o relatório de situação fiscal mostra o motivo. Ele lista tudo o que a Receita Federal e a Procuradoria da Fazenda enxergam como pendente no CNPJ.',
        ],
      },
      {
        h2: 'Como consultar',
        lista: [
          'Entre no e-CAC com a conta gov.br da empresa, certificado digital ou por procuração.',
          'Procure a opção de certidões e situação fiscal.',
          'Peça o relatório de situação fiscal e aguarde a geração do PDF.',
        ],
      },
      {
        h2: 'Como ler as pendências',
        lista: [
          'Débitos: impostos declarados e não pagos.',
          'Omissões: declarações que deveriam ter sido entregues e não foram.',
          'Processos fiscais: cobranças em análise ou discussão.',
          'Inscrições em dívida ativa: débitos já enviados para a Procuradoria.',
          'Parcelamentos: acordos ativos e se estão em dia.',
        ],
      },
      {
        h2: 'O que fazer com o relatório',
        p: [
          'Cada tipo de pendência tem um caminho: entregar a declaração, pagar ou parcelar o débito, ou contestar quando a cobrança estiver errada. Um contador consegue ler o relatório e montar o plano mais barato para a empresa voltar a tirar a certidão.',
        ],
      },
    ],
  },
  {
    slug: 'certidao-positiva-com-efeitos-de-negativa',
    titulo: 'Certidão positiva com efeitos de negativa: o que significa e quando vale',
    descricao:
      'Entenda por que a sua certidão saiu "positiva com efeitos de negativa", se ela serve para licitação e financiamento e como conseguir uma.',
    data: '2026-12-25',
    whatsapp: 'Olá! Li o artigo sobre certidão positiva com efeitos de negativa e preciso de uma para a minha empresa.',
    secoes: [
      {
        p: [
          'Muita gente se assusta ao ver a palavra "positiva" na certidão. Mas a certidão positiva com efeitos de negativa tem o mesmo valor de uma certidão negativa: ela diz que existem débitos, mas que eles estão sob controle.',
        ],
      },
      {
        h2: 'Quando ela é emitida',
        lista: [
          'Os débitos estão parcelados e as parcelas estão em dia.',
          'A cobrança está suspensa por decisão judicial ou recurso administrativo.',
          'A dívida está garantida em processo de execução fiscal.',
        ],
      },
      {
        h2: 'Ela vale para licitação e banco?',
        p: [
          'Sim. Por lei, ela tem os mesmos efeitos da certidão negativa. Quem exige a certidão não pode recusar a positiva com efeitos de negativa.',
        ],
      },
      {
        h2: 'Como conseguir',
        p: [
          'Se a certidão está saindo simplesmente positiva, o caminho mais comum é parcelar os débitos. Depois do pagamento da primeira parcela, a empresa normalmente já consegue a positiva com efeitos de negativa. Só é preciso manter as parcelas em dia para não perder o benefício.',
        ],
      },
    ],
  },
  {
    slug: 'certidao-simplificada-junta-comercial',
    titulo: 'Certidão simplificada da Junta Comercial: para que serve e como pedir',
    descricao:
      'O que é a certidão simplificada, quando ela é pedida, como solicitar pela internet na Junta Comercial e qual a diferença para a certidão de inteiro teor.',
    data: '2026-12-26',
    whatsapp: 'Olá! Li o artigo sobre certidão simplificada e preciso de ajuda com a documentação da minha empresa.',
    secoes: [
      {
        p: [
          'A certidão simplificada é um resumo oficial dos dados da empresa registrados na Junta Comercial: nome, sócios, capital, atividades, endereço e a última alteração do contrato. É muito pedida em licitações, bancos e negociações com outras empresas.',
        ],
      },
      {
        h2: 'Como pedir',
        lista: [
          'Entre no site da Junta Comercial do estado da empresa.',
          'Procure a opção de certidões e escolha a certidão simplificada.',
          'Informe o CNPJ ou o NIRE da empresa e pague a taxa, quando houver.',
          'Baixe o documento em PDF, que tem um código para conferência da autenticidade.',
        ],
      },
      {
        h2: 'Simplificada ou inteiro teor?',
        p: [
          'A simplificada traz um resumo da situação atual. A de inteiro teor é a cópia completa de um documento arquivado, como o contrato social ou uma alteração. Na dúvida, confira com quem está pedindo qual das duas é necessária.',
        ],
      },
      {
        h2: 'Os dados estão desatualizados',
        p: [
          'Se a certidão mostra sócio, endereço ou atividade que já mudaram, é sinal de que a alteração contratual não foi registrada. Vale regularizar logo, porque o cadastro desatualizado trava contratos e financiamentos.',
        ],
      },
    ],
  },
]
