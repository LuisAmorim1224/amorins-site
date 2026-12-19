'use client'

import { useEffect, useState } from 'react'

// Botão "Instalar o aplicativo". Android/Chrome: abre o pedido de instalação do próprio celular.
// iPhone: o Safari não deixa abrir esse pedido, então mostra o passo a passo.
// Some quando o cliente já está usando o app instalado.
export default function InstalarApp({ completo = false }) {
  const [pedido, setPedido] = useState(null)
  const [sistema, setSistema] = useState(null)
  const [instalado, setInstalado] = useState(false)
  const [mostrarPassos, setMostrarPassos] = useState(completo)

  useEffect(() => {
    const ua = navigator.userAgent
    const iphone = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    setSistema(iphone ? 'ios' : /android/i.test(ua) ? 'android' : 'outro')
    const aberto = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    setInstalado(aberto)
    const guardar = (e) => {
      e.preventDefault()
      setPedido(e)
    }
    const pronto = () => setInstalado(true)
    window.addEventListener('beforeinstallprompt', guardar)
    window.addEventListener('appinstalled', pronto)
    return () => {
      window.removeEventListener('beforeinstallprompt', guardar)
      window.removeEventListener('appinstalled', pronto)
    }
  }, [])

  if (!sistema) return null
  if (instalado) {
    return completo ? <p className="app-instalado">Pronto! O aplicativo já está instalado neste aparelho.</p> : null
  }
  // No computador, só aparece na página de instruções.
  if (sistema === 'outro' && !pedido && !completo) return null

  async function instalar() {
    if (pedido) {
      pedido.prompt()
      const { outcome } = await pedido.userChoice
      if (outcome === 'accepted') setInstalado(true)
      setPedido(null)
    } else {
      setMostrarPassos(true)
    }
  }

  return (
    <div className="instalar-app">
      {!mostrarPassos || pedido ? (
        <button type="button" onClick={instalar} className="botao-instalar">
          <img src="/app-icones/icone-192.png" alt="" /> Instalar o aplicativo no celular
        </button>
      ) : null}
      {mostrarPassos && !pedido && <Passos sistema={sistema} />}
    </div>
  )
}

function Passos({ sistema }) {
  if (sistema === 'ios') {
    return (
      <ol className="passos-app">
        <li>Abra esta página no <strong>Safari</strong>.</li>
        <li>
          Toque no botão <strong>Compartilhar</strong> (o quadrado com a seta para cima <span aria-hidden>⬆️</span>).
        </li>
        <li>
          Role e toque em <strong>Adicionar à Tela de Início</strong>.
        </li>
        <li>
          Toque em <strong>Adicionar</strong>. O ícone da Amorins aparece junto com os outros aplicativos.
        </li>
      </ol>
    )
  }
  if (sistema === 'android') {
    return (
      <ol className="passos-app">
        <li>Abra esta página no <strong>Chrome</strong>.</li>
        <li>
          Toque nos <strong>três pontinhos</strong> (⋮) no canto de cima.
        </li>
        <li>
          Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
        </li>
        <li>Confirme. O ícone da Amorins aparece junto com os outros aplicativos.</li>
      </ol>
    )
  }
  return (
    <p className="passos-app">
      Abra <strong>www.amorinscontabilidade.com.br/app</strong> no celular e siga os passos que aparecem lá.
    </p>
  )
}
