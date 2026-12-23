/**
 * Kobiton AI Assistant
 *
 * Handles:
 *  - Floating assistant panel and launcher
 *  - Documentation questions through /api/query
 *  - Answer and source-link rendering
 *  - Keyboard interactions
 *
 * API: POST /api/query { query: string }
 * Response: {
 *   message,
 *   results: [{ title, source, preview, score }],
 *   fallback,
 *   status
 * }
 */

;(function () {
  'use strict'

  var RAG_API = '/api/query'

  // ── State ──────────────────────────────────────────────────────────────────
  var isOpen = false
  var isLoading = false
  var chatHistory = []

  // ── DOM references ─────────────────────────────────────────────────────────
  var panel, launcher, closeBtn, messagesEl, inputEl, sendBtn

  // ── Initialization ─────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    panel = document.getElementById('ai-assistant')
    launcher = document.getElementById('ai-launcher-btn')
    closeBtn = document.getElementById('ai-close-btn')
    messagesEl = document.getElementById('ai-messages')
    inputEl = document.getElementById('ai-input')
    sendBtn = document.getElementById('ai-send-btn')

    if (!panel || !launcher || !messagesEl || !inputEl || !sendBtn) return

    // Open or close the assistant.
    launcher.addEventListener('click', function () {
      isOpen ? closePanel() : openPanel()
    })

    // Close button.
    if (closeBtn) {
      closeBtn.addEventListener('click', closePanel)
    }

    // Close when clicking outside the assistant.
    document.addEventListener('click', function (e) {
      if (
        isOpen &&
        !panel.contains(e.target) &&
        !launcher.contains(e.target)
      ) {
        closePanel()
      }
    })

    // Keyboard shortcuts.
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        closePanel()
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        isOpen ? inputEl.focus() : openPanel()
      }
    })

    // Submit a question with Enter.
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault()
        handleSend()
      }
    })

    // Submit a question with the Send button.
    sendBtn.addEventListener('click', handleSend)
  })

  // ── Panel open / close ──────────────────────────────────────────────────────

  function openPanel() {
    isOpen = true
    panel.removeAttribute('aria-hidden')
    panel.classList.add('is-open')
    launcher.setAttribute('aria-expanded', 'true')
    launcher.classList.add('is-open')
    launcher.setAttribute('aria-label', 'Close Kobi')
    launcher.title = 'Close Kobi'

    setTimeout(function () {
      inputEl.focus()
    }, 80)
  }

  function closePanel() {
    isOpen = false

    // Return focus to the launcher if it is inside the panel.
    if (panel.contains(document.activeElement)) {
      launcher.focus()
    }

    panel.setAttribute('aria-hidden', 'true')
    panel.classList.remove('is-open')
    launcher.setAttribute('aria-expanded', 'false')
    launcher.classList.remove('is-open')
    launcher.setAttribute('aria-label', 'Open Kobi')
    launcher.title = 'Open Kobi'
  }

  // ── Chat send / receive ────────────────────────────────────────────────────

  function handleSend() {
    if (isLoading || !inputEl) return

    var query = inputEl.value.trim()
    if (!query) return

    inputEl.value = ''
    appendMessage('user', query)

    var thinkingEl = appendThinking()
    isLoading = true
    setSendState(true)

    fetchQuery(query, chatHistory.slice(-3))
      .then(function (data) {
        thinkingEl.remove()
        renderAssistantResponse(data)

        if (data.status === 'answered' ||
            data.status === 'clarification_needed' ||
            data.status === 'insufficient_evidence') {
          chatHistory.push({
            role: 'user',
            content: Array.from(query).slice(0, 300).join(''),
          })
          chatHistory = chatHistory.slice(-3)
        }
      })
      .catch(function (err) {
        thinkingEl.remove()
        appendMessage(
          'assistant',
          'Sorry, something went wrong. Please try again.',
          true
        )
        console.error('AI assistant error:', err)
      })
      .finally(function () {
        isLoading = false
        setSendState(false)
        inputEl.focus()
      })
  }

  function fetchQuery(query, history) {
    return fetch(RAG_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: query,
        history: history,
      }),
      signal: AbortSignal.timeout(30000),
    }).then(function (res) {
      if (!res.ok) {
        throw new Error('HTTP ' + res.status)
      }

      return res.json()
    })
  }

  // ── Message rendering ──────────────────────────────────────────────────────

  function appendMessage(role, text, isError) {
    var wrap = document.createElement('div')
    wrap.className =
      'ai-msg ai-msg--' +
      role +
      (isError ? ' ai-msg--error' : '')

    var bubble = document.createElement('div')
    bubble.className = 'ai-msg__bubble'
    bubble.textContent = text

    wrap.appendChild(bubble)
    messagesEl.appendChild(wrap)

    scrollToBottom()
    return wrap
  }

  function appendThinking() {
    var wrap = document.createElement('div')
    wrap.className = 'ai-msg ai-msg--assistant ai-msg--thinking'

    var bubble = document.createElement('div')
    bubble.className = 'ai-msg__bubble'

    bubble.innerHTML =
      '<span class="ai-thinking-dot"></span>' +
      '<span class="ai-thinking-dot"></span>' +
      '<span class="ai-thinking-dot"></span>'

    wrap.appendChild(bubble)
    messagesEl.appendChild(wrap)

    scrollToBottom()
    return wrap
  }

  function renderAssistantResponse(data) {
    var wrap = document.createElement('div')
    wrap.className = 'ai-msg ai-msg--assistant'

    var bubble = document.createElement('div')
    bubble.className = 'ai-msg__bubble'

    // Display the answer.
    if (data.message) {
      var answerEl = document.createElement('p')
      answerEl.className = 'ai-msg__answer'

      // Remove a legacy trailing Source: line when present.
      var parts = data.message.split(/\n\nSource:/i)
      answerEl.textContent = parts[0].trim()

      bubble.appendChild(answerEl)
    }

    // Display supporting documentation links.
    if (data.results && data.results.length) {
      var sourcesEl = document.createElement('div')
      sourcesEl.className = 'ai-msg__sources'

      var label = document.createElement('p')
      label.className = 'ai-msg__sources-label'
      label.textContent = data.fallback ? 'Related docs' : 'Sources'

      sourcesEl.appendChild(label)

      data.results.forEach(function (r) {
        if (typeof r.source !== 'string' || !r.source.trim()) return

        var url
        try {
          url = new URL(r.source, window.location.origin)
        } catch (err) {
          return
        }

        if (!['http:', 'https:'].includes(url.protocol)) return

        var link = document.createElement('a')
        link.className = 'ai-msg__source-link'
        link.href = url.href
        link.target = '_blank'
        link.rel = 'noopener noreferrer'

        var title = document.createElement('span')
        title.className = 'ai-msg__source-title'
        title.textContent = r.title || 'Documentation'

        var preview = document.createElement('span')
        preview.className = 'ai-msg__source-preview'
        preview.textContent = r.preview || ''

        link.appendChild(title)
        link.appendChild(preview)
        sourcesEl.appendChild(link)
      })

      if (sourcesEl.querySelector('.ai-msg__source-link')) {
        bubble.appendChild(sourcesEl)
      }
    }

    wrap.appendChild(bubble)
    messagesEl.appendChild(wrap)

    scrollToBottom()
  }

  function scrollToBottom() {
    if (messagesEl) {
      messagesEl.scrollTop = messagesEl.scrollHeight
    }
  }

  function setSendState(loading) {
    if (!sendBtn) return

    sendBtn.disabled = loading
    sendBtn.classList.toggle('is-loading', loading)
  }
})()
