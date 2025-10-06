const CACHE_NOME = 'diario-cache-v1'
const PAGINA_FALLBACK = '/offline.html'
const RECURSOS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon.svg',
  '/offline.html'
]

self.addEventListener('install', ev=>{
  console.log('[SW] install')
  self.skipWaiting()
  ev.waitUntil(
    caches.open(CACHE_NOME).then(cache=> cache.addAll(RECURSOS)).catch((err)=>{ console.warn('[SW] erro ao adicionar recursos ao cache', err) })
  )
})

self.addEventListener('activate', ev=>{
  console.log('[SW] activate')
  ev.waitUntil(
    caches.keys().then(keys=> Promise.all(keys.map(k=>{ if(k!==CACHE_NOME) return caches.delete(k)}))).then(()=> self.clients.claim())
  )
})

self.addEventListener('fetch', ev => {
  const req = ev.request

  // tratamento específico para navegações (quando o usuário abre a URL / abre pelo atalho)
  if (req.mode === 'navigate') {
    console.log('[SW] navigate request ->', req.url)
    ev.respondWith(
      // tenta primeiro encontrar algo no cache que corresponda exatamente
      caches.match(req).then(cached => {
        if (cached) {
          // devolve imediatamente do cache (bom para abrir offline)
          console.log('[SW] respondendo com cache exato para navegação')
          return cached
        }

        // caso não esteja em cache, tenta buscar na rede e atualizar o cache
        return fetch(req).then(res => {
          try {
            const copy = res.clone()
            caches.open(CACHE_NOME).then(c => c.put(req, copy))
          } catch (e) { /* ignore */ }
          return res
        }).catch(() =>
          // como fallback, devolve o shell (index.html) que está no cache
          caches.match('/index.html').then(i => i || caches.match(PAGINA_FALLBACK))
        )
      })
    )
    return
  }

  // para outros recursos (scripts, css, imagens): cache primeiro, depois rede
  console.log('[SW] fetch', req.url)
  ev.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached
      return fetch(req).then(res => {
        if (req.method === 'GET' && res && res.type !== 'opaque') {
          try {
            const copy = res.clone()
            caches.open(CACHE_NOME).then(c => c.put(req, copy))
          } catch (e) { /* ignore */ }
        }
        return res
      }).catch(() => caches.match(req))
    })
  )
})
