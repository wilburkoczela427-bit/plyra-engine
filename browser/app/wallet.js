(() => {
  'use strict'

  const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const WALLETS = [
    {
      name: 'Phantom',
      domain: 'phantom.com',
      injected: () => firstProvider([window.phantom?.solana, window.solana?.isPhantom ? window.solana : null]),
      deepLink: pageUrl => `https://phantom.com/ul/browse/${encodeURIComponent(pageUrl)}?ref=${encodeURIComponent(referenceUrl())}`
    },
    {
      name: 'Solflare',
      domain: 'solflare.com',
      injected: () => firstProvider([window.solflare, window.solana?.isSolflare ? window.solana : null]),
      deepLink: pageUrl => `https://solflare.com/ul/v1/browse/${encodeURIComponent(pageUrl)}?ref=${encodeURIComponent(referenceUrl())}`
    },
    {
      name: 'Backpack',
      domain: 'backpack.app',
      injected: () => firstProvider([window.backpack?.solana, window.backpack]),
      deepLink: pageUrl => `https://backpack.app/ul/v1/browse/${encodeURIComponent(pageUrl)}?ref=${encodeURIComponent(referenceUrl())}`
    }
  ]

  let activeConnect = null
  let fallbackWrap = null
  let fallbackCopy = null
  let fallbackUrl = null

  function isProvider(value) {
    return !!value && typeof value.connect === 'function'
  }

  function firstProvider(values) {
    for (const value of values) {
      if (isProvider(value)) return value
    }
    return null
  }

  function existingProvider(index) {
    try {
      return typeof providers === 'function' ? providers()[index] : null
    } catch {
      return null
    }
  }

  function injectedProvider(index) {
    const wallet = WALLETS[index]
    if (!wallet) return null
    return firstProvider([wallet.injected(), existingProvider(index)])
  }

  function referenceUrl() {
    return location.origin && location.origin !== 'null' ? location.origin : location.href
  }

  function isMobile() {
    const userAgent = navigator.userAgent || ''
    const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
    return touchMac || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(userAgent)
  }

  function publicKeyText(value) {
    if (typeof value === 'string') return value.trim()
    if (value == null) return ''
    try {
      if (typeof value.toBase58 === 'function') return String(value.toBase58()).trim()
    } catch {}
    try {
      if (typeof value.toString === 'function') {
        const text = String(value).trim()
        return text && text !== '[object Object]' ? text : ''
      }
    } catch {}
    return ''
  }

  function extractPublicKey(result, provider) {
    const values = [
      result && typeof result === 'object' ? result.publicKey : null,
      result,
      provider?.publicKey
    ]
    for (const value of values) {
      const key = publicKeyText(value)
      if (key) return key
    }
    return ''
  }

  function validPublicKey(value) {
    const key = publicKeyText(value)
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(key)) return false
    const leadingZeroes = key.match(/^1*/)[0].length
    let decoded = 0n
    for (const character of key) {
      decoded = decoded * 58n + BigInt(BASE58.indexOf(character))
    }
    return leadingZeroes + (decoded ? Math.ceil(decoded.toString(16).length / 2) : 0) === 32
  }

  function isRejection(error) {
    const code = error?.code ?? error?.error?.code
    if (code === 4001 || code === '4001' || code === 'USER_REJECTED') return true
    const message = [error?.name, error?.message, error?.reason, error?.error?.message]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return /rejected|declined|denied|cancelled|canceled|closed by user|connection closed/.test(message)
  }

  function hideFallback() {
    if (!fallbackWrap) return
    fallbackWrap.hidden = true
    fallbackWrap.style.display = 'none'
    if (fallbackCopy) fallbackCopy.textContent = 'Copy page link'
  }

  function ensureFallback() {
    if (fallbackWrap) return true
    const dialog = document.querySelector('dialog')
    if (!dialog) return false

    fallbackWrap = document.createElement('div')
    fallbackWrap.id = 'wallet-deeplink-fallback'
    fallbackWrap.hidden = true
    fallbackWrap.style.cssText = 'display:none;gap:10px;margin-top:16px'

    fallbackCopy = document.createElement('button')
    fallbackCopy.type = 'button'
    fallbackCopy.textContent = 'Copy page link'
    fallbackCopy.style.cssText = 'width:100%;padding:10px 14px;border:1px solid #379878;border-radius:10px;background:#0a4835;color:#f9fffc;font:inherit;cursor:pointer'

    fallbackUrl = document.createElement('input')
    fallbackUrl.type = 'text'
    fallbackUrl.readOnly = true
    fallbackUrl.setAttribute('aria-label', 'Page link')
    fallbackUrl.style.cssText = 'width:100%;padding:9px 10px;border:1px solid #277d60;border-radius:8px;background:#00140e;color:#d2dcd6;font:13px/1.4 monospace;text-overflow:ellipsis'

    fallbackCopy.addEventListener('click', async () => {
      const value = fallbackUrl.value
      let copied = false
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value)
          copied = true
        }
      } catch {}
      if (!copied) {
        try {
          fallbackUrl.focus()
          fallbackUrl.select()
          copied = typeof document.execCommand === 'function' && document.execCommand('copy')
        } catch {}
      }
      fallbackCopy.textContent = copied ? 'Copied page link' : 'Select and copy'
      if (!copied) {
        fallbackUrl.focus()
        fallbackUrl.select()
      }
    })

    fallbackWrap.append(fallbackCopy, fallbackUrl)
    dialog.append(fallbackWrap)
    dialog.addEventListener('close', hideFallback)
    return true
  }

  function showDialog(title, body, url, linkText) {
    if (typeof show !== 'function') return null
    const dialog = document.querySelector('dialog')
    if (!dialog) return null
    if (dialog.open) dialog.close()
    hideFallback()
    show(title, body, url)
    const link = dialog.querySelector('a')
    if (link) {
      if (url) link.href = url
      if (linkText) link.textContent = linkText
    }
    return dialog
  }

  function notify(title, body, url, linkText) {
    showDialog(title, body, url, linkText)
    hideFallback()
  }

  function showMobileFallback(wallet, deepLink, pageUrl) {
    const dialog = showDialog(
      wallet.name + ' on mobile',
      `Opening ${wallet.name}… If nothing happens, tap “Open ${wallet.name}” or copy the page link and paste it into ${wallet.name}’s in-app browser.`,
      deepLink,
      `Open ${wallet.name} ↗`
    )

    if (ensureFallback()) {
      fallbackWrap.hidden = false
      fallbackWrap.style.display = 'grid'
      fallbackUrl.value = pageUrl
      fallbackCopy.textContent = 'Copy page link'
    }

    if (dialog) {
      const link = dialog.querySelector('a')
      if (link) link.href = deepLink
    }

    try {
      const opened = window.open(deepLink, '_blank')
      if (opened) {
        try {
          opened.opener = null
        } catch {}
      }
    } catch {}
  }

  function showDesktopFallback(wallet, pageUrl) {
    const dialog = showDialog(
      wallet.name + ' not detected',
      `Install ${wallet.name}, return to Plyra and select it again. You can also copy this page link to reopen it after installing. No signature is requested.`,
      'https://' + wallet.domain,
      `Install ${wallet.name} ↗`
    )
    if (ensureFallback() && dialog) {
      fallbackWrap.hidden = false
      fallbackWrap.style.display = 'grid'
      fallbackUrl.value = pageUrl
      fallbackCopy.textContent = 'Copy page link'
    }
  }

  async function connectInjected(index, button, provider) {
    const meta = WALLETS[index]
    const label = button.querySelector('span')
    activeConnect = { button, index }
    button.disabled = true
    button.setAttribute('aria-busy', 'true')
    if (label) label.textContent = 'Connecting…'

    try {
      let result
      try {
        result = await provider.connect()
      } catch (error) {
        if (isRejection(error)) {
          notify(
            'Connection cancelled',
            `You declined the ${meta.name} connection request. No account was connected and no signature was requested.`
          )
        } else {
          notify(
            'Connection not completed',
            `Unlock ${meta.name} and try again. Plyra only requests a public address and never asks for a signature.`
          )
        }
        return
      }

      const key = extractPublicKey(result, provider)
      if (!validPublicKey(key)) {
        notify(
          'Invalid wallet response',
          `${meta.name} did not return a valid Solana public address. Select a single account and try again.`
        )
        return
      }

      // balance.js keeps the connected wallet and enter() attaches its
      // disconnect/accountChanged listeners. Do not replace those listeners.
      wallet = provider
      enter(index, key)
    } finally {
      button.disabled = false
      button.removeAttribute('aria-busy')
      activeConnect = null
      syncLabels()
    }
  }

  function handleProvider(index, button) {
    if (activeConnect) return
    const wallet = WALLETS[index]
    if (!wallet) return

    const provider = injectedProvider(index)
    if (provider) {
      return connectInjected(index, button, provider)
    }

    const pageUrl = location.href
    if (isMobile()) {
      const label = button.querySelector('span')
      if (label) label.textContent = 'Opening…'
      showMobileFallback(wallet, wallet.deepLink(pageUrl), pageUrl)
      setTimeout(syncLabels, 1800)
      return
    }

    showDesktopFallback(wallet, pageUrl)
  }

  function syncLabels() {
    document.querySelectorAll('.provider').forEach((button, index) => {
      if (button.disabled || activeConnect?.button === button) return
      const label = button.querySelector('span')
      const wallet = WALLETS[index]
      if (!label || !wallet) return
      label.textContent = injectedProvider(index)
        ? 'Connect →'
        : isMobile()
          ? `Open in ${wallet.name} →`
          : 'Install ↗'
    })
  }

  function focusWalletChoice() {
    const provider = document.querySelector('.provider')
    if (!provider) return
    provider.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    try {
      provider.focus({ preventScroll: true })
    } catch {
      provider.focus()
    }
  }

  function connectDisconnected() {
    if (document.body.classList.contains('connected')) return
    document.querySelector('aside')?.classList.remove('visible')
    const start = document.querySelector('#start')

    if (start?.hidden) {
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        removeEventListener('hashchange', finish)
        requestAnimationFrame(focusWalletChoice)
      }
      addEventListener('hashchange', finish, { once: true })
      setTimeout(finish, 180)
      if (typeof go === 'function') go('home')
      else location.hash = 'home'
      return
    }

    requestAnimationFrame(focusWalletChoice)
  }

  function init() {
    // Replace balance.js's per-provider onclick handlers. Enter's own
    // disconnect/accountChanged listeners are left untouched.
    document.querySelectorAll('.provider').forEach((button, index) => {
      button.onclick = null
      button.onclick = () => handleProvider(index, button)
    })

    const connectButton = document.querySelector('#connect')
    if (connectButton && !document.body.classList.contains('connected')) {
      connectButton.onclick = connectDisconnected
    }

    syncLabels()
    setTimeout(syncLabels, 500)
    setTimeout(syncLabels, 1500)
    addEventListener('focus', syncLabels)
    addEventListener('pageshow', syncLabels)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncLabels()
    })
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init, { once: true })
  else init()
})()
