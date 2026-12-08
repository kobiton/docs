const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS,
  })
}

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

    if (!env.RAG_API_URL) {
      console.error('RAG_API_URL is not configured')
      return json({
        message: 'The assistant is unavailable.',
        results: [],
        fallback: true,
        status: 'service_unavailable',
      }, 503)
    }

    const headers = {
      'Content-Type': 'application/json',
    }

    if (env.RAG_API_KEY) {
      headers['X-RAG-Api-Key'] = env.RAG_API_KEY
    }

    const upstream = await fetch(
      `${env.RAG_API_URL.replace(/\/$/, '')}/assistant`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ query }),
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
      ...CORS,
    },
  })
}
