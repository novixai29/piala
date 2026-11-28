export async function onRequestGet({params,env}) {
  if (!/^[a-f0-9-]{36}$/.test(params.id)) return new Response('Not found',{status:404});
  if (!env.DB) return new Response('Unavailable',{status:503});
  const row = await env.DB.prepare('SELECT mime,body FROM images WHERE id=?').bind(params.id).first();
  if (!row) return new Response('Not found',{status:404});
  return new Response(new Uint8Array(row.body),{headers:{'content-type':row.mime,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
}

