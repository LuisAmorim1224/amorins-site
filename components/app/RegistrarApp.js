'use client'

import { useEffect } from 'react'

// Liga o service worker para o site poder ser instalado como aplicativo no celular.
export default function RegistrarApp() {
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}
