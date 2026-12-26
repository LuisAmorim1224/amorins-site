// Artigos agendados de 03/01 a 09/01/2027 (um por dia).
// Mesmo formato dos artigos que mais trazem cliques no Google: um documento ou serviço específico,
// passo a passo, por que ele não sai e como resolver.
export default [
  {
    slug: 'codigo-de-acesso-simples-nacional',
    titulo: 'Código de acesso do Simples Nacional: como gerar e recuperar',
    descricao:
      'Passo a passo para gerar o código de acesso do Portal do Simples Nacional, os dados que o sistema pede e o que fazer quando ele não aceita.',
    data: '2027-01-03',
    whatsapp: 'Olá! Li o artigo sobre o código de acesso do Simples e não estou conseguindo gerar o meu.',
    secoes: [
      {
        p: [
          'Para gerar o DAS, entregar a DEFIS ou pedir a opção pelo Simples, a empresa precisa entrar no Portal do Simples Nacional. Quem não tem certificado digital entra com o código de acesso.',
        ],
      },
      {
        h2: 'Como gerar passo a passo',
        lista: [
          'Entre no Portal do Simples Nacional e procure a opção de gerar código de acesso.',
          'Informe o CNPJ da empresa e o CPF do responsável.',
          'Informe o número do recibo de uma declaração de Imposto de Renda do responsável, ou o título de eleitor quando ele não declara.',
          'Responda à verificação de segurança e anote o código gerado.',
        ],
      },
      {
        h2: 'Esqueci o código',
        p: [
          'Não há como recuperar o código antigo: basta gerar um novo pelo mesmo caminho. O código anterior deixa de valer.',
        ],
      },
      {
        h2: 'O sistema não aceita os dados',
        lista: [
          'O CPF informado não é o do responsável cadastrado na Receita.',
          'O número do recibo é de outro ano ou de uma declaração retificada.',
          'O responsável não declara Imposto de Renda e precisa usar o título de eleitor.',
        ],
      },
      {
        h2: 'Uma alternativa mais prática',
        p: [
          'Com procuração no e-CAC ou certificado digital, o contador acessa tudo por você, sem depender de código.',
        ],
      },
    ],
  },
  {
    slug: 'como-emitir-darf-atrasado-sicalc',
    titulo: 'Como emitir um DARF atrasado no Sicalc',
    descricao:
      'Como gerar um DARF com multa e juros calculados no Sicalc, os campos que costumam confundir e o que fazer quando o débito já foi para a dívida ativa.',
    data: '2027-01-04',
    whatsapp: 'Olá! Li o artigo sobre DARF atrasado e preciso de ajuda para emitir a guia da minha empresa.',
    secoes: [
      {
        p: [
          'O DARF é a guia usada para pagar tributos federais fora do Simples Nacional, como IRPJ, CSLL, PIS, Cofins e retenções. Quando passa do vencimento, a guia precisa ser refeita com multa e juros.',
        ],
      },
      {
        h2: 'Passo a passo no Sicalc',
        lista: [
          'Entre no Sicalc, o programa da Receita para cálculo de acréscimos legais.',
          'Informe o código da receita (o código do tributo) e o período de apuração.',
          'Digite o valor principal e a data em que vai pagar.',
          'O sistema calcula multa e juros. Confira e emita o DARF em PDF.',
        ],
      },
      {
        h2: 'Campos que costumam confundir',
        lista: [
          'Código da receita: cada tributo e cada situação têm um código próprio.',
          'Período de apuração: é o mês ou trimestre a que o tributo se refere, não a data de pagamento.',
          'Número de referência: só é preenchido em alguns casos, como parcelamentos.',
        ],
      },
      {
        h2: 'O débito já está na dívida ativa',
        p: [
          'Nesse caso o DARF do Sicalc não serve. A guia precisa ser emitida no portal da Procuradoria da Fazenda, onde também é possível negociar com desconto.',
        ],
      },
    ],
  },
  {
    slug: 'cnpj-baixado-da-para-reativar',
    titulo: 'CNPJ baixado: dá para reativar a empresa?',
    descricao:
      'O que significa a baixa do CNPJ, quando ela pode ser anulada, o que acontece com as dívidas e quando é melhor abrir uma empresa nova.',
    data: '2027-01-05',
    whatsapp: 'Olá! Li o artigo sobre CNPJ baixado e quero saber se dá para reativar a minha empresa.',
    secoes: [
      {
        p: [
          'Quando um CNPJ aparece como "baixado", a empresa foi encerrada no cadastro da Receita. Isso pode acontecer a pedido do dono ou por decisão da própria Receita, depois de muito tempo inapta.',
        ],
      },
      {
        h2: 'Dá para reativar?',
        p: [
          'Em regra, a baixa pedida pelo próprio contribuinte é definitiva. Já a baixa feita de ofício pela Receita pode ser revertida em alguns casos, se a empresa comprovar que estava funcionando e regularizar as pendências que levaram à baixa.',
        ],
      },
      {
        h2: 'E as dívidas?',
        p: [
          'A baixa não apaga as dívidas. Elas continuam podendo ser cobradas, inclusive dos sócios. Por isso vale consultar a situação fiscal mesmo depois da baixa.',
        ],
      },
      {
        h2: 'Reativar ou abrir outra empresa?',
        lista: [
          'Reativar pode valer a pena quando a empresa tem histórico, contratos ou licenças importantes.',
          'Abrir uma nova costuma ser mais rápido quando a empresa antiga não tem nada a aproveitar.',
          'Em qualquer caso, é preciso resolver as pendências do CNPJ antigo para não travar o novo.',
        ],
      },
    ],
  },
  {
    slug: 'guia-fgts-digital-como-emitir',
    titulo: 'FGTS Digital: como emitir a guia do FGTS da empresa',
    descricao:
      'Como acessar o FGTS Digital, emitir a guia mensal por Pix, pagar FGTS atrasado e o que fazer quando a guia aparece com valor errado.',
    data: '2027-01-06',
    whatsapp: 'Olá! Li o artigo sobre o FGTS Digital e preciso de ajuda com a guia da minha empresa.',
    secoes: [
      {
        p: [
          'O FGTS dos empregados passou a ser recolhido pelo FGTS Digital, uma plataforma do governo que usa as informações enviadas no eSocial para montar a guia. O pagamento é feito por Pix.',
        ],
      },
      {
        h2: 'Como emitir a guia',
        lista: [
          'Envie e feche a folha do mês no eSocial.',
          'Entre no FGTS Digital com a conta gov.br ou o certificado digital da empresa.',
          'Vá na área de guias e emita a guia do mês.',
          'Pague pelo QR Code do Pix até o vencimento.',
        ],
      },
      {
        h2: 'A guia saiu com valor errado',
        p: [
          'Como a guia é montada a partir do eSocial, um valor errado quase sempre vem de uma informação errada na folha. A correção é feita no eSocial, e depois a guia é emitida de novo.',
        ],
      },
      {
        h2: 'FGTS atrasado',
        p: [
          'O próprio sistema permite emitir guias de meses anteriores, com os encargos. FGTS em atraso impede a emissão do certificado de regularidade, que é exigido em licitações e financiamentos.',
        ],
      },
    ],
  },
  {
    slug: 'esocial-empregador-como-funciona',
    titulo: 'eSocial do empregador: o que é e o que a empresa precisa enviar',
    descricao:
      'O que é o eSocial, quais informações a empresa com funcionários envia todo mês, os prazos e o que acontece quando os eventos ficam atrasados.',
    data: '2027-01-07',
    whatsapp: 'Olá! Li o artigo sobre o eSocial e preciso de ajuda com a folha da minha empresa.',
    secoes: [
      {
        p: [
          'O eSocial é o sistema em que a empresa informa ao governo tudo sobre os seus empregados: admissões, salários, férias, afastamentos e demissões. É a partir dele que são calculados o INSS e o FGTS.',
        ],
      },
      {
        h2: 'O que é enviado',
        lista: [
          'Cadastro da empresa e dos empregados.',
          'Admissões, antes de o empregado começar a trabalhar.',
          'A folha de pagamento de cada mês.',
          'Férias, afastamentos e desligamentos.',
        ],
      },
      {
        h2: 'Erros comuns',
        lista: [
          'Registrar o empregado depois que ele já começou a trabalhar.',
          'Fechar a folha com valor errado e gerar FGTS e INSS errados.',
          'Esquecer de fechar a folha mesmo sem movimento.',
        ],
      },
      {
        h2: 'Atrasou. E agora?',
        p: [
          'Eventos em atraso podem gerar multa e travar as guias do FGTS e do INSS. O melhor é colocar tudo em dia o quanto antes. Um contador organiza a folha e envia os eventos certos.',
        ],
      },
    ],
  },
  {
    slug: 'nota-fiscal-de-produto-mei',
    titulo: 'Nota fiscal de produto para MEI: quando precisa e como emitir',
    descricao:
      'Quando o MEI que vende mercadoria precisa emitir nota, como se habilitar na Sefaz do estado e as opções de emissor gratuito.',
    data: '2027-01-08',
    whatsapp: 'Olá! Li o artigo sobre nota fiscal de produto e quero ajuda para emitir as notas do meu MEI.',
    secoes: [
      {
        p: [
          'O MEI que vende produtos para pessoa física geralmente não é obrigado a emitir nota. Mas quando a venda é para outra empresa, a nota é obrigatória, e muitos clientes só compram de quem emite.',
        ],
      },
      {
        h2: 'O que é preciso para emitir',
        lista: [
          'Inscrição estadual ativa, na maioria dos estados.',
          'Credenciamento para emissão de nota fiscal eletrônica na Sefaz.',
          'Um emissor de nota: o do próprio estado, quando existe, ou um sistema particular.',
          'Em muitos casos, certificado digital.',
        ],
      },
      {
        h2: 'Passo a passo',
        lista: [
          'Confirme se o MEI já tem inscrição estadual.',
          'Peça o credenciamento para emissão de NF-e no portal da Sefaz.',
          'Escolha o emissor e cadastre os produtos.',
          'Emita a nota com os dados do cliente e envie o PDF e o XML.',
        ],
      },
      {
        h2: 'Não estou conseguindo emitir',
        p: [
          'Os motivos mais comuns são inscrição estadual suspensa, falta de credenciamento ou certificado vencido. Um contador identifica o problema e libera a emissão.',
        ],
      },
    ],
  },
  {
    slug: 'informe-de-rendimentos-da-empresa',
    titulo: 'Informe de rendimentos: o que a empresa precisa entregar a sócios e funcionários',
    descricao:
      'Quem tem direito ao informe de rendimentos, o que ele precisa mostrar, o prazo de entrega e como o sócio usa o documento no Imposto de Renda.',
    data: '2027-01-09',
    whatsapp: 'Olá! Li o artigo sobre informe de rendimentos e preciso preparar os da minha empresa.',
    secoes: [
      {
        p: [
          'Todo começo de ano, a empresa precisa entregar o informe de rendimentos a quem recebeu pagamentos dela no ano anterior. É esse documento que funcionários, sócios e prestadores usam para fazer a declaração de Imposto de Renda.',
        ],
      },
      {
        h2: 'Quem recebe',
        lista: [
          'Funcionários com carteira assinada.',
          'Sócios que receberam pró-labore ou distribuição de lucros.',
          'Prestadores de serviço pessoa física que tiveram imposto retido.',
        ],
      },
      {
        h2: 'O que ele mostra',
        p: [
          'Os valores pagos no ano, o imposto retido na fonte, as contribuições ao INSS e os rendimentos isentos, como a distribuição de lucros. Os valores precisam bater com o que a empresa informou ao governo.',
        ],
      },
      {
        h2: 'Prazo e cuidados',
        p: [
          'O informe deve ser entregue até o fim de fevereiro. Erros no informe levam o sócio ou o funcionário à malha fina, então vale conferir com o contador antes de enviar.',
        ],
      },
    ],
  },
]
