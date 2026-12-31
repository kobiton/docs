export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json()
    const query = typeof body?.query === 'string'
      ? body.query.trim()
      : ''

    if (!query) {
      return json({
        message: 'Enter a question.',
        results: [],
        fallback: true,
        status: 'empty_query',
      }, 400)
    }

    if (Array.from(query).length > 300) {
      return json({
        message: 'Question must be 300 characters or fewer.',
        results: [],
        fallback: true,
        status: 'query_too_long',
      }, 400)
    }

    if (!env.RAG_API_URL || !env.RAG_API_KEY) {
      console.error('Assistant upstream configuration is missing')
      return json({
        message: 'The assistant is unavailable.',
        results: [],
        fallback: true,
        status: 'service_unavailable',
      }, 503)
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-RAG-Api-Key': env.RAG_API_KEY,
    }

    const history = Array.isArray(body?.history)
      ? body.history
          .filter(message => message?.role === 'user' &&
            typeof message.content === 'string' && message.content.trim())
          .map(message => ({
            role: 'user',
            content: Array.from(message.content.trim()).slice(0, 300).join(''),
          }))
          .slice(-3)
      : []

    const upstream = await fetch(
      `${env.RAG_API_URL.replace(/\/$/, '')}/api/query`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, history }),
        signal: AbortSignal.timeout(25000),
      }
    )

    if (!upstream.ok) {
      console.error('Assistant API error:', upstream.status)
      return json({
        message: 'The assistant is unavailable. Please try again.',
        results: [],
        fallback: true,
        status: 'upstream_error',
      }, 502)
    }

    const data = await upstream.json()
    return json(data)
  } catch (err) {
    console.error('Assistant proxy error:', err)

    if (err.name === 'TimeoutError') {
      return json({
        message: 'Response timed out. Please try again.',
        results: [],
        fallback: true,
        status: 'timeout',
      }, 504)
    }

    return json({
      message: 'Something went wrong. Please try again.',
      results: [],
      fallback: true,
      status: 'error',
    }, 500)
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  })
}
