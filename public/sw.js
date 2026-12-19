// Service worker do aplicativo da Área do Cliente.
// Não guarda páginas nem documentos dos clientes (são dados privados): tudo vem sempre da internet.
// Só mostra um aviso amigável quando o celular está sem conexão.
const CACHE = 'amorins-offline-v1'
const OFFLINE = '/offline.html'

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/app-icones/icone-192.png'])))
  self.skipWaiting()
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
  )
  self.clients.claim()
})

self.addEventListener('fetch', (evento) => {
  if (evento.request.mode !== 'navigate') return
  evento.respondWith(fetch(evento.request).catch(() => caches.match(OFFLINE)))
})
