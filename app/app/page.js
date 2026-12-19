import InstalarApp from '@/components/app/InstalarApp'

export const metadata = {
  title: 'Aplicativo · Amorins Contábil',
  description: 'Instale o aplicativo da Área do Cliente da Amorins Contábil no seu celular.',
  alternates: { canonical: '/app' },
}

// Página para mandar ao cliente: explica e instala o aplicativo da Área do Cliente.
export default function PaginaApp() {
  return (
    <main className="login pagina-app">
      <img src="/app-icones/icone-192.png" alt="Amorins Contábil" />
      <h1>Aplicativo da Área do Cliente</h1>
      <div className="caixa">
        <p>Tenha a sua empresa no celular, com o ícone da Amorins na tela inicial:</p>
        <ul className="lista-app">
          <li>Documentos, guias e boletos do mês</li>
          <li>Pedido e acompanhamento de notas fiscais</li>
          <li>Honorários e pagamentos</li>
          <li>Envio de documentos para o escritório</li>
        </ul>
        <InstalarApp completo />
        <p className="vazio" style={{ marginTop: 16 }}>
          Não precisa baixar na loja e não ocupa espaço. Depois de instalar, é só abrir pelo ícone e entrar com o seu
          CNPJ e senha. <a href="/login">Entrar pelo navegador</a>
        </p>
      </div>
    </main>
  )
}
