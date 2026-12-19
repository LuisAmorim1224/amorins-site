// Manifesto do aplicativo: permite instalar a Área do Cliente na tela inicial do celular.
export default function manifest() {
  return {
    id: '/cliente',
    name: 'Amorins Contábil · Área do Cliente',
    short_name: 'Amorins',
    description: 'Documentos, guias, notas fiscais e honorários da sua empresa na palma da mão.',
    lang: 'pt-BR',
    start_url: '/login?origem=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#071a3d',
    icons: [
      { src: '/app-icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icones/icone-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/app-icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
