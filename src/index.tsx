import { Hono } from 'hono'
import { serveStatic } from 'hono/cloudflare-workers'
import { cors } from 'hono/cors'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

app.use('/static/*', serveStatic({ root: './' }))
app.use('/api/*', cors())

// Favicon inline
const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#080808"/><text x="50%" y="54%" font-family="Georgia,serif" font-size="13" font-weight="bold" fill="#c4973f" text-anchor="middle" dominant-baseline="middle" letter-spacing="1">LM</text></svg>'
app.get('/favicon.svg', (c) => c.body(FAVICON_SVG, 200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }))
app.get('/favicon.ico', (c) => c.redirect('/favicon.svg', 301))

// ============================================
// API — CONTACTO
// ============================================
app.post('/api/contacto', async (c) => {
  try {
    const { nome, email, telefone, servico, mensagem } = await c.req.json()
    if (!nome || !email || !mensagem) {
      return c.json({ ok: false, erro: 'Campos obrigatórios em falta.' }, 400)
    }
    await c.env.DB.prepare(
      `INSERT INTO mensagens (nome, email, telefone, servico, mensagem) VALUES (?, ?, ?, ?, ?)`
    ).bind(nome, email, telefone || '', servico || '', mensagem).run()
    return c.json({ ok: true })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

// ============================================
// API — PORTFOLIO (público)
// ============================================
app.get('/api/portfolio', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM portfolio WHERE ativo = 1 ORDER BY destaque DESC, ordem ASC`
    ).all()
    return c.json(results)
  } catch (e: any) {
    return c.json({ erro: e.message }, 500)
  }
})

// ============================================
// API — TESTEMUNHOS (público)
// ============================================
app.get('/api/testemunhos', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM testemunhos WHERE ativo = 1 ORDER BY id DESC`
    ).all()
    return c.json(results)
  } catch (e: any) {
    return c.json({ erro: e.message }, 500)
  }
})

// ============================================
// API — CONFIGURAÇÕES (público)
// ============================================
app.get('/api/config', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT chave, valor FROM configuracoes`
    ).all()
    const config: Record<string, string> = {}
    results.forEach((r: any) => { config[r.chave] = r.valor })
    return c.json(config)
  } catch (e: any) {
    return c.json({ erro: e.message }, 500)
  }
})

// ============================================
// ADMIN — Autenticação simples
// ============================================
async function isAdmin(c: any): Promise<boolean> {
  const auth = c.req.header('Authorization') || ''
  const token = auth.replace('Bearer ', '')
  if (!token) return false
  try {
    const row = await c.env.DB.prepare(
      `SELECT id FROM admin WHERE password_hash = ?`
    ).bind(token).first()
    return !!row
  } catch {
    return false
  }
}

app.post('/api/admin/login', async (c) => {
  try {
    const { username, password } = await c.req.json()
    const row: any = await c.env.DB.prepare(
      `SELECT * FROM admin WHERE username = ? AND password_hash = ?`
    ).bind(username, password).first()
    if (!row) return c.json({ ok: false, erro: 'Credenciais inválidas.' }, 401)
    return c.json({ ok: true, token: row.password_hash })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

// ============================================
// ADMIN — Mensagens
// ============================================
app.get('/api/admin/mensagens', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM mensagens ORDER BY created_at DESC`
    ).all()
    return c.json(results)
  } catch (e: any) {
    return c.json({ erro: e.message }, 500)
  }
})

app.put('/api/admin/mensagens/:id/lida', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  await c.env.DB.prepare(`UPDATE mensagens SET lida = 1 WHERE id = ?`).bind(id).run()
  return c.json({ ok: true })
})

app.delete('/api/admin/mensagens/:id', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  await c.env.DB.prepare(`DELETE FROM mensagens WHERE id = ?`).bind(id).run()
  return c.json({ ok: true })
})

// ============================================
// ADMIN — Portfolio
// ============================================
app.get('/api/admin/portfolio', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM portfolio ORDER BY ordem ASC`
  ).all()
  return c.json(results)
})

app.post('/api/admin/portfolio', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  try {
    const { titulo, categoria, localizacao, ano, descricao, imagem_url, destaque, ordem } = await c.req.json()
    const result = await c.env.DB.prepare(
      `INSERT INTO portfolio (titulo, categoria, localizacao, ano, descricao, imagem_url, destaque, ordem) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(titulo, categoria, localizacao || '', ano || '', descricao || '', imagem_url || '', destaque ? 1 : 0, ordem || 0).run()
    return c.json({ ok: true, id: result.meta.last_row_id })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

app.put('/api/admin/portfolio/:id', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  try {
    const { titulo, categoria, localizacao, ano, descricao, imagem_url, destaque, ordem, ativo } = await c.req.json()
    await c.env.DB.prepare(
      `UPDATE portfolio SET titulo=?, categoria=?, localizacao=?, ano=?, descricao=?, imagem_url=?, destaque=?, ordem=?, ativo=? WHERE id=?`
    ).bind(titulo, categoria, localizacao || '', ano || '', descricao || '', imagem_url || '', destaque ? 1 : 0, ordem || 0, ativo ? 1 : 0, id).run()
    return c.json({ ok: true })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

app.delete('/api/admin/portfolio/:id', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  await c.env.DB.prepare(`DELETE FROM portfolio WHERE id = ?`).bind(id).run()
  return c.json({ ok: true })
})

// ============================================
// ADMIN — Testemunhos
// ============================================
app.get('/api/admin/testemunhos', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM testemunhos ORDER BY id DESC`
  ).all()
  return c.json(results)
})

app.post('/api/admin/testemunhos', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  try {
    const { nome, local_servico, texto, estrelas } = await c.req.json()
    const result = await c.env.DB.prepare(
      `INSERT INTO testemunhos (nome, local_servico, texto, estrelas) VALUES (?, ?, ?, ?)`
    ).bind(nome, local_servico || '', texto, estrelas || 5).run()
    return c.json({ ok: true, id: result.meta.last_row_id })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

app.put('/api/admin/testemunhos/:id', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  try {
    const { nome, local_servico, texto, estrelas, ativo } = await c.req.json()
    await c.env.DB.prepare(
      `UPDATE testemunhos SET nome=?, local_servico=?, texto=?, estrelas=?, ativo=? WHERE id=?`
    ).bind(nome, local_servico || '', texto, estrelas || 5, ativo ? 1 : 0, id).run()
    return c.json({ ok: true })
  } catch (e: any) {
    return c.json({ ok: false, erro: e.message }, 500)
  }
})

app.delete('/api/admin/testemunhos/:id', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const id = c.req.param('id')
  await c.env.DB.prepare(`DELETE FROM testemunhos WHERE id = ?`).bind(id).run()
  return c.json({ ok: true })
})

// ============================================
// ADMIN — Configurações
// ============================================
app.get('/api/admin/config', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM configuracoes ORDER BY chave ASC`
  ).all()
  return c.json(results)
})

app.put('/api/admin/config/:chave', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const chave = c.req.param('chave')
  const { valor } = await c.req.json()
  await c.env.DB.prepare(
    `UPDATE configuracoes SET valor=?, updated_at=CURRENT_TIMESTAMP WHERE chave=?`
  ).bind(valor, chave).run()
  return c.json({ ok: true })
})

// ============================================
// ADMIN — Alterar password
// ============================================
app.put('/api/admin/password', async (c) => {
  if (!await isAdmin(c)) return c.json({ erro: 'Não autorizado.' }, 401)
  const { nova_password } = await c.req.json()
  if (!nova_password || nova_password.length < 6) {
    return c.json({ ok: false, erro: 'Password deve ter pelo menos 6 caracteres.' }, 400)
  }
  await c.env.DB.prepare(
    `UPDATE admin SET password_hash = ? WHERE username = 'admin'`
  ).bind(nova_password).run()
  return c.json({ ok: true, token: nova_password })
})

// ============================================
// PÁGINA PRINCIPAL
// ============================================
app.get('/', (c) => c.html(homePage()))

// ============================================
// PAINEL ADMIN
// ============================================
app.get('/admin', (c) => c.html(adminPage()))
app.get('/admin/*', (c) => c.html(adminPage()))

export default app

// ============================================
// HTML — Página Principal
// ============================================
function homePage() {
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Lusamade · Carpintaria por Medida & Interiores</title>
  <meta name="description" content="Carpintaria por medida com foco no detalhe e qualidade. Cozinhas, roupeiros e interiores personalizados em todo Portugal.">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            'lusa-dark': '#080808',
            'lusa-black': '#111111',
            'lusa-charcoal': '#141414',
            'lusa-gray': '#252525',
            'lusa-mid': '#3a3a3a',
            'lusa-gold': '#c4973f',
            'lusa-gold-light': '#d9b46a',
            'lusa-gold-pale': '#e8d0a0',
            'lusa-cream': '#f8f4ed',
            'lusa-beige': '#ede5d8',
            'lusa-warm': '#b8ad9e',
            'lusa-muted': '#7a7269',
          },
          fontFamily: {
            'serif': ['Playfair Display', 'serif'],
            'sans': ['Inter', 'sans-serif'],
          }
        }
      }
    }
  </script>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { background-color: #080808; color: #f8f4ed; font-family: 'Inter', sans-serif; overflow-x: hidden; }

    /* ——— NAV ——— */
    #navbar { transition: all 0.4s ease; z-index: 50; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); background: rgba(8,8,8,0.75); }
    #navbar.scrolled { background: rgba(8,8,8,0.97); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-bottom: 1px solid rgba(196,151,63,0.15); }
    .nav-link { position: relative; color: #b8ad9e; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; transition: color 0.3s; }
    .nav-link::after { content: ''; position: absolute; bottom: -3px; left: 0; width: 0; height: 1px; background: #c4973f; transition: width 0.35s ease; }
    .nav-link:hover { color: #f8f4ed; }
    .nav-link:hover::after { width: 100%; }

    /* ——— LOGO ——— */
    .logo-mark { font-family: 'Playfair Display', serif; font-weight: 500; letter-spacing: 0.18em; }

    /* ——— HERO ——— */
    .hero-gradient { background: linear-gradient(to bottom, rgba(8,8,8,0.2) 0%, rgba(8,8,8,0.1) 30%, rgba(8,8,8,0.55) 70%, rgba(8,8,8,0.96) 100%); }
    .hero-img { width: 100%; height: 100%; object-fit: cover; }
    .hero-title { font-family: 'Playfair Display', serif; line-height: 1.02; letter-spacing: -0.02em; }
    .hero-accent { color: #c4973f; font-style: italic; }

    /* ——— TRUST BAR ——— */
    .trust-bar { background: linear-gradient(135deg, #141414, #1c1c1c); border-top: 1px solid rgba(196,151,63,0.2); border-bottom: 1px solid rgba(196,151,63,0.2); }
    .trust-dot { width: 4px; height: 4px; background: #c4973f; border-radius: 50%; }

    /* ——— BUTTONS ——— */
    .btn-gold { background: #c4973f; color: #080808; font-family: 'Inter', sans-serif; font-weight: 600; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; padding: 14px 32px; transition: all 0.3s ease; display: inline-block; }
    .btn-gold:hover { background: #d9b46a; transform: translateY(-1px); box-shadow: 0 12px 32px rgba(196,151,63,0.25); }
    .btn-ghost { border: 1px solid rgba(196,151,63,0.5); color: #c4973f; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; padding: 13px 32px; transition: all 0.3s ease; display: inline-block; }
    .btn-ghost:hover { background: rgba(196,151,63,0.08); border-color: #c4973f; }

    /* ——— DIVIDERS & ACCENTS ——— */
    .gold-bar { width: 48px; height: 2px; background: linear-gradient(90deg, #c4973f, #d9b46a); display: inline-block; }
    .section-line { height: 1px; background: linear-gradient(90deg, transparent, rgba(196,151,63,0.2), transparent); }
    .label-tag { font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 0.25em; text-transform: uppercase; color: #c4973f; }

    /* ——— SERVICES CARDS ——— */
    .svc-card { background: #0f0f0f; border: 1px solid #252525; transition: all 0.4s ease; overflow: hidden; position: relative; }
    .svc-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, #c4973f, transparent); transform: scaleX(0); transition: transform 0.4s ease; }
    .svc-card:hover { border-color: rgba(196,151,63,0.35); transform: translateY(-6px); box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
    .svc-card:hover::before { transform: scaleX(1); }
    .svc-img-wrap { width: 100%; height: 200px; overflow: hidden; background: #1a1a1a; position: relative; flex-shrink: 0; }
    .svc-img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.6s ease; display: block; }
    .svc-card:hover .svc-img { transform: scale(1.05); }

    /* ——— PORTFOLIO ——— */
    .port-item { overflow: hidden; position: relative; cursor: pointer; background: #141414; }
    .port-item img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.7s ease; display: block; position: absolute; inset: 0; }
    .port-img-wrap { width: 100%; height: 100%; position: absolute; inset: 0; }
    /* Fallback de imagem quebrada */
    .img-fallback { width: 100%; height: 100%; background: #1a1a1a; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; position: absolute; inset: 0; }
    .img-fallback i { color: rgba(196,151,63,0.4); font-size: 28px; }
    .img-fallback span { font-family: 'Playfair Display', serif; font-size: 13px; color: rgba(196,151,63,0.5); letter-spacing: 0.2em; text-transform: uppercase; }
    .port-item:hover img { transform: scale(1.06); }
    .port-overlay { position: absolute; inset: 0; background: linear-gradient(to top, rgba(8,8,8,0.92) 0%, rgba(8,8,8,0.3) 50%, transparent 100%); opacity: 0; transition: opacity 0.4s ease; display: flex; align-items: flex-end; padding: 24px; }
    .port-item:hover .port-overlay { opacity: 1; }
    .port-ver { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) scale(0.85); background: rgba(196,151,63,0.9); color: #080808; font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.15em; text-transform: uppercase; padding: 10px 20px; opacity: 0; transition: all 0.35s ease; white-space: nowrap; }
    .port-item:hover .port-ver { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    .port-cat { background: rgba(196,151,63,0.15); border: 1px solid rgba(196,151,63,0.4); color: #c4973f; font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 0.15em; text-transform: uppercase; padding: 3px 10px; display: inline-block; }

    /* ——— PROCESS ——— */
    .proc-number { font-family: 'Playfair Display', serif; font-size: 56px; font-weight: 400; color: rgba(196,151,63,0.12); line-height: 1; position: absolute; top: -8px; left: -8px; pointer-events: none; }
    .proc-card { background: #0f0f0f; border: 1px solid #252525; padding: 36px 28px 28px; position: relative; overflow: hidden; transition: border-color 0.3s ease; }
    .proc-card:hover { border-color: rgba(196,151,63,0.3); }
    .proc-icon { width: 48px; height: 48px; border: 1px solid rgba(196,151,63,0.35); display: flex; align-items: center; justify-content: center; color: #c4973f; margin-bottom: 20px; }
    .proc-connector { position: absolute; top: 50%; right: -1px; width: 2px; height: 40px; background: linear-gradient(to bottom, transparent, rgba(196,151,63,0.3), transparent); transform: translateY(-50%); }

    /* ——— TESTIMONIALS ——— */
    .test-card { background: #0f0f0f; border: 1px solid #252525; transition: border-color 0.35s ease; }
    .test-card:hover { border-color: rgba(196,151,63,0.3); }
    .test-quote { color: rgba(196,151,63,0.2); font-size: 80px; font-family: 'Playfair Display', serif; line-height: 0.8; display: block; margin-bottom: -12px; }

    /* ——— FORM ——— */
    .f-input { width: 100%; background: #0f0f0f; border: 1px solid #2a2a2a; color: #f8f4ed; padding: 13px 16px; font-family: 'Inter', sans-serif; font-size: 14px; transition: border-color 0.3s ease, box-shadow 0.3s ease; }
    .f-input:focus { outline: none; border-color: rgba(196,151,63,0.6); box-shadow: 0 0 0 3px rgba(196,151,63,0.06); }
    .f-input::placeholder { color: #4a4a4a; }
    .f-label { font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #7a7269; margin-bottom: 8px; display: block; }
    .f-required { color: #c4973f; }
    select.f-input option { background: #1a1a1a; }

    /* ——— STATS ——— */
    .stat-num { font-family: 'Playfair Display', serif; font-weight: 400; background: linear-gradient(135deg, #c4973f, #d9b46a); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }

    /* ——— ABOUT ——— */
    .about-img-frame { position: relative; }
    .about-img-frame::before { content: ''; position: absolute; bottom: -16px; right: -16px; width: 100%; height: 100%; border: 1px solid rgba(196,151,63,0.2); pointer-events: none; z-index: 0; }
    .about-img-frame img { position: relative; z-index: 1; }

    /* ——— MOBILE MENU ——— */
    .mob-menu { display: none; position: fixed; inset: 0; background: #080808; z-index: 200; flex-direction: column; align-items: center; justify-content: center; gap: 2.5rem; }
    .mob-menu.open { display: flex; }
    .mob-link { font-family: 'Playfair Display', serif; font-size: 28px; font-weight: 400; color: #f8f4ed; letter-spacing: 0.05em; transition: color 0.2s; }
    .mob-link:hover { color: #c4973f; }

    /* ——— STICKY CTA MOBILE ——— */
    .sticky-cta { display: none; position: fixed; bottom: 0; left: 0; right: 0; z-index: 90; padding: 12px 16px; background: rgba(8,8,8,0.96); border-top: 1px solid rgba(196,151,63,0.2); backdrop-filter: blur(12px); }
    @media (max-width: 768px) { .sticky-cta { display: block; } }

    /* ——— SCROLL BTN ——— */
    #toTop { position: fixed; bottom: 80px; right: 20px; width: 44px; height: 44px; background: rgba(196,151,63,0.9); color: #080808; display: flex; align-items: center; justify-content: center; opacity: 0; transition: all 0.3s ease; z-index: 80; }
    @media (min-width: 769px) { #toTop { bottom: 28px; right: 28px; } }
    #toTop:hover { background: #c4973f; }

    /* ——— ANIMATIONS ——— */
    .fade-up { opacity: 0; transform: translateY(28px); transition: opacity 0.75s ease, transform 0.75s ease; }
    .fade-up.in { opacity: 1; transform: translateY(0); }
    .fade-up.d1 { transition-delay: 0.1s; }
    .fade-up.d2 { transition-delay: 0.2s; }
    .fade-up.d3 { transition-delay: 0.3s; }
    .fade-up.d4 { transition-delay: 0.4s; }

    /* ——— CONTACT SECTION ——— */
    .contact-info-row { display: flex; align-items: center; gap: 18px; padding: 18px 0; border-bottom: 1px solid #1e1e1e; }
    .contact-icon { width: 42px; height: 42px; border: 1px solid rgba(196,151,63,0.3); display: flex; align-items: center; justify-content: center; color: #c4973f; flex-shrink: 0; }

    /* ——— FOOTER ——— */
    .footer-logo { font-family: 'Playfair Display', serif; font-weight: 500; letter-spacing: 0.2em; font-size: 20px; }
  </style>
</head>
<body>

<!-- ═══════════════════════════════════════════
     NAVBAR
═══════════════════════════════════════════ -->
<nav id="navbar" class="fixed top-0 left-0 right-0 z-50 px-6 lg:px-10 py-5 flex items-center justify-between">
  <a href="#inicio" class="logo-mark text-lg text-lusa-cream tracking-[0.18em] flex items-center gap-3">
    <span>LM</span>
    <span class="text-lusa-gold font-light text-xs tracking-[0.3em] hidden sm:inline">LUSAMADE</span>
  </a>
  <ul class="hidden md:flex items-center gap-8">
    <li><a href="#servicos" class="nav-link">Serviços</a></li>
    <li><a href="#portfolio" class="nav-link">Portfolio</a></li>
    <li><a href="#sobre" class="nav-link">Sobre</a></li>
    <li><a href="#processo" class="nav-link">Processo</a></li>
    <li>
      <a href="#contacto" class="btn-gold">Pedir Orçamento</a>
    </li>
  </ul>
  <button class="md:hidden text-lusa-cream p-2" onclick="openMenu()" aria-label="Menu">
    <svg width="22" height="16" fill="none" stroke="currentColor" stroke-width="1.5">
      <line x1="0" y1="1" x2="22" y2="1"/><line x1="0" y1="8" x2="22" y2="8"/><line x1="0" y1="15" x2="22" y2="15"/>
    </svg>
  </button>
</nav>

<!-- ═══════════════════════════════════════════
     MOBILE MENU
═══════════════════════════════════════════ -->
<div class="mob-menu" id="mobMenu">
  <button onclick="closeMenu()" class="absolute top-5 right-6 text-lusa-warm hover:text-lusa-cream transition-colors" aria-label="Fechar">
    <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
  </button>
  <div class="logo-mark text-2xl text-lusa-gold tracking-widest mb-4">LUSAMADE</div>
  <a href="#servicos" class="mob-link" onclick="closeMenu()">Serviços</a>
  <a href="#portfolio" class="mob-link" onclick="closeMenu()">Portfolio</a>
  <a href="#sobre" class="mob-link" onclick="closeMenu()">Sobre</a>
  <a href="#processo" class="mob-link" onclick="closeMenu()">Processo</a>
  <a href="#contacto" class="mob-link" onclick="closeMenu()">Contacto</a>
  <a href="#contacto" onclick="closeMenu()" class="btn-gold mt-4 text-center" style="min-width:200px">Pedir Orçamento</a>
</div>

<!-- ═══════════════════════════════════════════
     HERO
═══════════════════════════════════════════ -->
<section id="inicio" class="relative min-h-screen flex items-end pb-16 md:pb-24 overflow-hidden">
  <div class="absolute inset-0">
    <img
      src="https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1920&q=85&auto=format&fit=crop"
      alt="Cozinha por medida Lusamade"
      class="hero-img"
      id="hero-img"
      onerror="this.src='https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1920&q=80&auto=format&fit=crop'"
    >
    <div class="hero-gradient absolute inset-0"></div>
  </div>

  <div class="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 w-full">
    <div class="max-w-2xl">

      <div class="flex items-center gap-3 mb-8 fade-up">
        <span class="gold-bar"></span>
        <span class="label-tag">Carpintaria & Interiores · Portugal</span>
      </div>

      <h1 class="hero-title text-[2.8rem] md:text-[4rem] lg:text-[5rem] text-lusa-cream font-medium mb-6 fade-up d1">
        Carpintaria por medida<br>
        <span class="hero-accent">com foco no</span><br>
        detalhe e qualidade
      </h1>

      <p class="font-sans text-lusa-warm font-light text-base md:text-lg max-w-lg mb-10 leading-relaxed fade-up d2" id="hero-subtitulo">
        Soluções completas em cozinhas, roupeiros e interiores personalizados — do projeto 3D à instalação final.
      </p>

      <div class="flex flex-wrap gap-4 fade-up d3">
        <a href="#contacto" class="btn-gold">Pedir Orçamento</a>
        <a href="#portfolio" class="btn-ghost">Ver Projetos</a>
      </div>

    </div>
  </div>

  <!-- Scroll indicator -->
  <div class="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-50">
    <span class="label-tag" style="font-size:9px;color:#b8ad9e">scroll</span>
    <svg width="14" height="20" fill="none" stroke="#c4973f" stroke-width="1.5" class="animate-bounce">
      <path d="M7 1v18M1 13l6 6 6-6"/>
    </svg>
  </div>
</section>

<!-- ═══════════════════════════════════════════
     TRUST BAR
═══════════════════════════════════════════ -->
<div class="trust-bar py-5">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">
    <div class="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-0 divide-y sm:divide-y-0 sm:divide-x divide-lusa-gray">
      <div class="flex items-center gap-3 px-8 text-center sm:text-left">
        <i class="fas fa-map-marker-alt text-lusa-gold text-sm"></i>
        <span class="font-sans text-sm text-lusa-warm font-light">Atendimento em todo o país</span>
      </div>
      <div class="flex items-center gap-3 px-8 text-center sm:text-left">
        <i class="fas fa-pencil-ruler text-lusa-gold text-sm"></i>
        <span class="font-sans text-sm text-lusa-warm font-light">Projetos 100% personalizados</span>
      </div>
      <div class="flex items-center gap-3 px-8 text-center sm:text-left">
        <i class="fas fa-shield-alt text-lusa-gold text-sm"></i>
        <span class="font-sans text-sm text-lusa-warm font-light">Acompanhamento do início ao fim</span>
      </div>
    </div>
  </div>
</div>

<!-- ═══════════════════════════════════════════
     SERVIÇOS
═══════════════════════════════════════════ -->
<section id="servicos" class="py-24 md:py-36">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">

    <div class="mb-16 fade-up">
      <span class="label-tag">O que fazemos</span>
      <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-4">Serviços</h2>
      <span class="gold-bar"></span>
      <p class="font-sans text-lusa-warm font-light mt-5 max-w-lg leading-relaxed">
        Cada projeto começa com uma conversa. Desenvolvemos soluções à medida das suas necessidades, do esboço ao acabamento.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">

      <!-- Cozinhas -->
      <div class="svc-card fade-up">
        <div class="svc-img-wrap">
          <img
            src="https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=700&q=80&auto=format&fit=crop"
            alt="Cozinha por medida"
            class="svc-img"
            onerror="imgFallback(this,'Cozinha')"
            loading="lazy"
          >
        </div>
        <div class="p-7">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-8 h-8 border border-lusa-gold/30 flex items-center justify-center">
              <i class="fas fa-fire-burner text-lusa-gold text-xs"></i>
            </div>
            <h3 class="font-serif text-lg font-medium text-lusa-cream">Cozinhas por Medida</h3>
          </div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Cozinhas desenhadas e fabricadas à medida do seu espaço, com materiais duráveis e acabamentos ao detalhe.
          </p>
          <a href="#contacto" class="inline-flex items-center gap-2 mt-5 text-lusa-gold font-sans text-xs font-medium uppercase tracking-widest hover:gap-3 transition-all">
            Saber mais <i class="fas fa-arrow-right text-[10px]"></i>
          </a>
        </div>
      </div>

      <!-- Roupeiros -->
      <div class="svc-card fade-up d1">
        <div class="svc-img-wrap">
          <img
            src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=700&q=80&auto=format&fit=crop"
            alt="Roupeiro personalizado"
            class="svc-img"
            onerror="imgFallback(this,'Roupeiro')"
            loading="lazy"
          >
        </div>
        <div class="p-7">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-8 h-8 border border-lusa-gold/30 flex items-center justify-center">
              <i class="fas fa-door-open text-lusa-gold text-xs"></i>
            </div>
            <h3 class="font-serif text-lg font-medium text-lusa-cream">Roupeiros Personalizados</h3>
          </div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Roupeiros e closets concebidos para maximizar o espaço disponível, com organização funcional e visual limpo.
          </p>
          <a href="#contacto" class="inline-flex items-center gap-2 mt-5 text-lusa-gold font-sans text-xs font-medium uppercase tracking-widest hover:gap-3 transition-all">
            Saber mais <i class="fas fa-arrow-right text-[10px]"></i>
          </a>
        </div>
      </div>

      <!-- Mobiliário -->
      <div class="svc-card fade-up d2">
        <div class="svc-img-wrap">
          <img
            src="https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=700&q=80&auto=format&fit=crop"
            alt="Mobiliário à medida"
            class="svc-img"
            onerror="imgFallback(this,'Mobiliário')"
            loading="lazy"
          >
        </div>
        <div class="p-7">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-8 h-8 border border-lusa-gold/30 flex items-center justify-center">
              <i class="fas fa-couch text-lusa-gold text-xs"></i>
            </div>
            <h3 class="font-serif text-lg font-medium text-lusa-cream">Mobiliário à Medida</h3>
          </div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Estantes, mesas, aparadores e peças únicas que se encaixam no seu espaço como se sempre lá tivessem estado.
          </p>
          <a href="#contacto" class="inline-flex items-center gap-2 mt-5 text-lusa-gold font-sans text-xs font-medium uppercase tracking-widest hover:gap-3 transition-all">
            Saber mais <i class="fas fa-arrow-right text-[10px]"></i>
          </a>
        </div>
      </div>

      <!-- Projeto 3D -->
      <div class="svc-card fade-up d3">
        <div class="svc-img-wrap">
          <img
            src="https://images.unsplash.com/photo-1497366216548-37526070297c?w=700&q=80&auto=format&fit=crop"
            alt="Projeto 3D planeamento"
            class="svc-img"
            onerror="imgFallback(this,'Projeto 3D')"
            loading="lazy"
          >
        </div>
        <div class="p-7">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-8 h-8 border border-lusa-gold/30 flex items-center justify-center">
              <i class="fas fa-cube text-lusa-gold text-xs"></i>
            </div>
            <h3 class="font-serif text-lg font-medium text-lusa-cream">Projetos 3D e Planeamento</h3>
          </div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Veja o resultado antes da obra começar. Renderizações realistas para validar cada detalhe antes de fabricar.
          </p>
          <a href="#contacto" class="inline-flex items-center gap-2 mt-5 text-lusa-gold font-sans text-xs font-medium uppercase tracking-widest hover:gap-3 transition-all">
            Saber mais <i class="fas fa-arrow-right text-[10px]"></i>
          </a>
        </div>
      </div>

    </div>
  </div>
</section>

<div class="section-line"></div>

<!-- ═══════════════════════════════════════════
     PORTFOLIO
═══════════════════════════════════════════ -->
<section id="portfolio" class="py-24 md:py-36">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">

    <div class="flex flex-col md:flex-row md:items-end md:justify-between gap-8 mb-16 fade-up">
      <div>
        <span class="label-tag">Os nossos trabalhos</span>
        <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-4">Portfolio</h2>
        <span class="gold-bar"></span>
        <p class="font-sans text-lusa-warm font-light mt-5 max-w-md leading-relaxed">
          Cada projeto começa numa folha em branco e termina numa peça única. Alguns exemplos do nosso trabalho.
        </p>
      </div>
      <a href="#contacto" class="btn-ghost flex-shrink-0 self-start md:self-end">Fale Connosco</a>
    </div>

    <!-- Portfolio grid dinâmico -->
    <div id="portfolio-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 fade-up d1">
      <!-- Skeleton loading -->
      <div class="port-item" style="height:360px"><div class="img-fallback"><i class="fas fa-image"></i><span>A carregar...</span></div></div>
      <div class="port-item" style="height:360px"><div class="img-fallback"><i class="fas fa-image"></i><span>A carregar...</span></div></div>
      <div class="port-item" style="height:360px"><div class="img-fallback"><i class="fas fa-image"></i><span>A carregar...</span></div></div>
    </div>

  </div>
</section>

<div class="section-line"></div>

<!-- ═══════════════════════════════════════════
     SOBRE NÓS
═══════════════════════════════════════════ -->
<section id="sobre" class="py-24 md:py-36">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-16 xl:gap-24 items-center">

      <div class="fade-up">
        <div class="about-img-frame">
          <img
            src="https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=900&q=85&auto=format&fit=crop"
            alt="Carpinteiro Lusamade a trabalhar"
            class="w-full aspect-[4/5] object-cover"
            onerror="imgFallback(this,'Lusamade')"
            loading="lazy"
          >
        </div>
      </div>

      <div class="fade-up d1">
        <span class="label-tag">Quem somos</span>
        <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-2">
          Feito com rigor.<br>
          <em class="text-lusa-gold">Entregue com cuidado.</em>
        </h2>
        <span class="gold-bar mt-4 mb-6 block"></span>

        <p class="font-sans text-lusa-warm font-light leading-relaxed mb-5 text-[15px]" id="sobre-texto1">
          A Lusamade surgiu de uma convicção simples: a madeira trabalhada à mão, com paciência e técnica, resulta em peças que duram décadas. Não fazemos carpintaria de série — cada projeto é concebido de raiz para o espaço e para a pessoa que o vai habitar.
        </p>
        <p class="font-sans text-lusa-warm font-light leading-relaxed mb-10 text-[15px]" id="sobre-texto2">
          Trabalhamos em todo o país, sempre com o mesmo método: ouvir primeiro, projetar depois, executar com rigor. Do primeiro esboço à última visita de acompanhamento, estamos presentes.
        </p>

        <div class="grid grid-cols-2 gap-4 mb-10">
          <div class="bg-lusa-charcoal border border-lusa-gray p-5 hover:border-lusa-gold/30 transition-colors duration-300">
            <i class="fas fa-medal text-lusa-gold text-lg mb-3 block"></i>
            <h4 class="font-serif text-lusa-cream font-medium text-sm mb-1">Materiais premium</h4>
            <p class="font-sans text-xs text-lusa-muted leading-relaxed">Só usamos materiais de qualidade comprovada, selecionados ao pormenor</p>
          </div>
          <div class="bg-lusa-charcoal border border-lusa-gray p-5 hover:border-lusa-gold/30 transition-colors duration-300">
            <i class="fas fa-map-marker-alt text-lusa-gold text-lg mb-3 block"></i>
            <h4 class="font-serif text-lusa-cream font-medium text-sm mb-1">Todo o país</h4>
            <p class="font-sans text-xs text-lusa-muted leading-relaxed">Deslocamo-nos a qualquer ponto de Portugal para o seu projeto</p>
          </div>
          <div class="bg-lusa-charcoal border border-lusa-gray p-5 hover:border-lusa-gold/30 transition-colors duration-300">
            <i class="fas fa-pencil-ruler text-lusa-gold text-lg mb-3 block"></i>
            <h4 class="font-serif text-lusa-cream font-medium text-sm mb-1">100% personalizado</h4>
            <p class="font-sans text-xs text-lusa-muted leading-relaxed">Sem catálogos, sem peças standard. Tudo de raiz para si</p>
          </div>
          <div class="bg-lusa-charcoal border border-lusa-gray p-5 hover:border-lusa-gold/30 transition-colors duration-300">
            <i class="fas fa-shield-alt text-lusa-gold text-lg mb-3 block"></i>
            <h4 class="font-serif text-lusa-cream font-medium text-sm mb-1">Garantia de qualidade</h4>
            <p class="font-sans text-xs text-lusa-muted leading-relaxed">Acompanhamento pós-entrega e garantia total na execução</p>
          </div>
        </div>

        <a href="#contacto" class="btn-gold">Iniciar o meu Projeto</a>
      </div>
    </div>
  </div>
</section>

<!-- ═══════════════════════════════════════════
     STATS
═══════════════════════════════════════════ -->
<div class="bg-lusa-charcoal border-y border-lusa-gray py-12 md:py-16">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
      <div class="fade-up">
        <div class="stat-num text-5xl md:text-6xl font-light mb-2" id="stat-projetos">100+</div>
        <div class="label-tag" style="color:#7a7269">Projetos realizados</div>
      </div>
      <div class="fade-up d1">
        <div class="stat-num text-5xl md:text-6xl font-light mb-2" id="stat-anos">5+</div>
        <div class="label-tag" style="color:#7a7269">Anos de experiência</div>
      </div>
      <div class="fade-up d2">
        <div class="stat-num text-5xl md:text-6xl font-light mb-2">PT</div>
        <div class="label-tag" style="color:#7a7269">Cobertura nacional</div>
      </div>
      <div class="fade-up d3">
        <div class="stat-num text-5xl md:text-6xl font-light mb-2">24h</div>
        <div class="label-tag" style="color:#7a7269">Resposta garantida</div>
      </div>
    </div>
  </div>
</div>

<div class="section-line"></div>

<!-- ═══════════════════════════════════════════
     PROCESSO
═══════════════════════════════════════════ -->
<section id="processo" class="py-24 md:py-36">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">

    <div class="text-center mb-16 fade-up">
      <span class="label-tag">Como trabalhamos</span>
      <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-4">Do Contacto<br><em class="text-lusa-gold">à Instalação</em></h2>
      <span class="gold-bar"></span>
      <p class="font-sans text-lusa-warm font-light mt-5 max-w-lg mx-auto leading-relaxed">
        Um processo claro e transparente para que saiba sempre em que fase está o seu projeto.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">

      <div class="proc-card fade-up">
        <span class="proc-number">01</span>
        <div class="proc-icon">
          <i class="fas fa-phone-alt text-sm"></i>
        </div>
        <h3 class="font-serif text-lg font-medium text-lusa-cream mb-3">Pedido de Contacto</h3>
        <p class="font-sans text-sm text-lusa-muted font-light leading-relaxed">
          Preenche o formulário ou liga-nos. Respondemos em menos de 24 horas para marcar uma reunião sem compromisso.
        </p>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid #1e1e1e;">
          <span class="font-sans text-xs text-lusa-gold" style="letter-spacing:0.1em">RESPOSTA EM 24H</span>
        </div>
      </div>

      <div class="proc-card fade-up d1">
        <span class="proc-number">02</span>
        <div class="proc-icon">
          <i class="fas fa-file-invoice text-sm"></i>
        </div>
        <h3 class="font-serif text-lg font-medium text-lusa-cream mb-3">Análise e Orçamento</h3>
        <p class="font-sans text-sm text-lusa-muted font-light leading-relaxed">
          Visitamos o espaço, analisamos as necessidades e apresentamos um orçamento detalhado e transparente, sem surpresas.
        </p>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid #1e1e1e;">
          <span class="font-sans text-xs text-lusa-gold" style="letter-spacing:0.1em">ORÇAMENTO GRATUITO</span>
        </div>
      </div>

      <div class="proc-card fade-up d2">
        <span class="proc-number">03</span>
        <div class="proc-icon">
          <i class="fas fa-cube text-sm"></i>
        </div>
        <h3 class="font-serif text-lg font-medium text-lusa-cream mb-3">Projeto 3D</h3>
        <p class="font-sans text-sm text-lusa-muted font-light leading-relaxed">
          Desenvolvemos uma renderização 3D do resultado final. Ajustamos materiais, cores e dimensões até que a visualização corresponda ao que imagina.
        </p>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid #1e1e1e;">
          <span class="font-sans text-xs text-lusa-gold" style="letter-spacing:0.1em">REVISÕES ILIMITADAS</span>
        </div>
      </div>

      <div class="proc-card fade-up d3">
        <span class="proc-number">04</span>
        <div class="proc-icon">
          <i class="fas fa-hammer text-sm"></i>
        </div>
        <h3 class="font-serif text-lg font-medium text-lusa-cream mb-3">Produção e Instalação</h3>
        <p class="font-sans text-sm text-lusa-muted font-light leading-relaxed">
          Fabricamos em oficina com materiais premium e instalamos com a precisão que o projeto exige. Entrega dentro do prazo acordado.
        </p>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid #1e1e1e;">
          <span class="font-sans text-xs text-lusa-gold" style="letter-spacing:0.1em">GARANTIA INCLUÍDA</span>
        </div>
      </div>

    </div>

    <div class="text-center mt-14 fade-up">
      <a href="#contacto" class="btn-gold">Começar agora</a>
    </div>

  </div>
</section>

<div class="section-line"></div>

<!-- ═══════════════════════════════════════════
     TESTEMUNHOS
═══════════════════════════════════════════ -->
<section class="py-24 md:py-36 bg-lusa-charcoal">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">

    <div class="text-center mb-16 fade-up">
      <span class="label-tag">O que dizem de nós</span>
      <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-4">Testemunhos</h2>
      <span class="gold-bar"></span>
    </div>

    <div id="testemunhos-grid" class="grid grid-cols-1 md:grid-cols-3 gap-5 fade-up d1">
      <!-- Default testimonilas se não houver na BD -->
      <div class="test-card p-8">
        <span class="test-quote">"</span>
        <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">Resultado exactamente igual ao projeto 3D. Cozinha impecável, prazos cumpridos e equipa muito profissional. Recomendo sem hesitar.</p>
        <div class="flex items-center gap-3 mt-auto">
          <div class="w-10 h-10 bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-semibold text-sm flex-shrink-0">M</div>
          <div>
            <div class="font-sans text-sm text-lusa-cream font-medium">Margarida S.</div>
            <div class="font-sans text-xs text-lusa-muted">Lisboa · Cozinha por medida</div>
          </div>
          <div class="ml-auto flex gap-0.5">
            <i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i>
          </div>
        </div>
      </div>
      <div class="test-card p-8">
        <span class="test-quote">"</span>
        <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">Fizemos um closet completo no quarto. Aproveitaram cada centímetro e o acabamento é de outra qualidade. Ficámos muito satisfeitos.</p>
        <div class="flex items-center gap-3 mt-auto">
          <div class="w-10 h-10 bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-semibold text-sm flex-shrink-0">R</div>
          <div>
            <div class="font-sans text-sm text-lusa-cream font-medium">Ricardo F.</div>
            <div class="font-sans text-xs text-lusa-muted">Porto · Roupeiro personalizado</div>
          </div>
          <div class="ml-auto flex gap-0.5">
            <i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i>
          </div>
        </div>
      </div>
      <div class="test-card p-8">
        <span class="test-quote">"</span>
        <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">Desde o primeiro contacto até à instalação, tudo muito organizado. O projeto 3D ajudou muito a perceber o resultado final antes de decidir.</p>
        <div class="flex items-center gap-3 mt-auto">
          <div class="w-10 h-10 bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-semibold text-sm flex-shrink-0">A</div>
          <div>
            <div class="font-sans text-sm text-lusa-cream font-medium">Ana C.</div>
            <div class="font-sans text-xs text-lusa-muted">Braga · Mobiliário sala</div>
          </div>
          <div class="ml-auto flex gap-0.5">
            <i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i><i class="fas fa-star text-lusa-gold text-xs"></i>
          </div>
        </div>
      </div>
    </div>

  </div>
</section>

<!-- ═══════════════════════════════════════════
     CONTACTO
═══════════════════════════════════════════ -->
<section id="contacto" class="py-24 md:py-36">
  <div class="max-w-7xl mx-auto px-6 lg:px-10">

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-16 xl:gap-24">

      <!-- Left: Info -->
      <div class="fade-up">
        <span class="label-tag">Fale connosco</span>
        <h2 class="font-serif text-4xl md:text-5xl font-medium text-lusa-cream mt-3 mb-4">
          Solicitar<br>
          <em class="text-lusa-gold">Orçamento</em>
        </h2>
        <span class="gold-bar mb-6 block"></span>

        <p class="font-sans text-lusa-warm font-light leading-relaxed mb-8 text-[15px]">
          Diga-nos o que tem em mente. Analisamos o projeto, visitamos o espaço e enviamos um orçamento claro, sem letras pequenas.
        </p>

        <!-- Trust message -->
        <div class="inline-flex items-center gap-3 mb-10 bg-lusa-charcoal border border-lusa-gray px-5 py-3">
          <i class="fas fa-clock text-lusa-gold text-sm"></i>
          <span class="font-sans text-sm text-lusa-warm">Respondemos em até <strong class="text-lusa-cream">24 horas</strong></span>
        </div>

        <!-- Contacts -->
        <div>
          <div class="contact-info-row">
            <div class="contact-icon"><i class="fas fa-phone-alt text-sm"></i></div>
            <div>
              <div class="label-tag" style="font-size:9px;margin-bottom:4px">Telefone</div>
              <a id="contact-phone" href="tel:+351910000000" class="font-serif text-lusa-cream text-base hover:text-lusa-gold transition-colors">+351 910 000 000</a>
            </div>
          </div>
          <div class="contact-info-row">
            <div class="contact-icon"><i class="fas fa-envelope text-sm"></i></div>
            <div>
              <div class="label-tag" style="font-size:9px;margin-bottom:4px">Email</div>
              <a id="contact-email" href="mailto:geral@lusamade.pt" class="font-serif text-lusa-cream text-base hover:text-lusa-gold transition-colors">geral@lusamade.pt</a>
            </div>
          </div>
          <div class="contact-info-row">
            <div class="contact-icon"><i class="fab fa-whatsapp text-sm"></i></div>
            <div>
              <div class="label-tag" style="font-size:9px;margin-bottom:4px">WhatsApp</div>
              <a id="contact-whatsapp" href="#" target="_blank" class="font-serif text-lusa-cream text-base hover:text-lusa-gold transition-colors">Enviar mensagem</a>
            </div>
          </div>
          <div class="contact-info-row" style="border-bottom:none">
            <div class="contact-icon"><i class="fab fa-instagram text-sm"></i></div>
            <div>
              <div class="label-tag" style="font-size:9px;margin-bottom:4px">Instagram</div>
              <a id="contact-instagram" href="#" target="_blank" class="font-serif text-lusa-cream text-base hover:text-lusa-gold transition-colors">@lusamade.interiores</a>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Form -->
      <div class="fade-up d1">
        <form id="contactForm" class="space-y-5">

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label class="f-label">Nome <span class="f-required">*</span></label>
              <input type="text" id="f-nome" required placeholder="O seu nome" class="f-input">
            </div>
            <div>
              <label class="f-label">Telefone <span class="f-required">*</span></label>
              <input type="tel" id="f-telefone" required placeholder="+351 9XX XXX XXX" class="f-input">
            </div>
          </div>

          <div>
            <label class="f-label">Email <span class="f-required">*</span></label>
            <input type="email" id="f-email" required placeholder="email@exemplo.pt" class="f-input">
          </div>

          <div>
            <label class="f-label">Tipo de Projeto</label>
            <select id="f-servico" class="f-input">
              <option value="">Selecionar tipo de projeto...</option>
              <option value="cozinha">Cozinha por medida</option>
              <option value="roupeiro">Roupeiro / Closet</option>
              <option value="mobiliario">Mobiliário à medida</option>
              <option value="interiores">Design de interiores</option>
              <option value="3d">Projeto 3D</option>
              <option value="completo">Projeto completo</option>
              <option value="outro">Outro</option>
            </select>
          </div>

          <div>
            <label class="f-label">Mensagem <span class="f-required">*</span></label>
            <textarea id="f-mensagem" required rows="5" placeholder="Descreva brevemente o seu projeto, espaço e o que pretende..." class="f-input resize-none"></textarea>
          </div>

          <button type="submit" id="contactBtn" class="btn-gold w-full py-4 text-center" style="letter-spacing:0.15em">
            <span id="btnText">
              <i class="fas fa-paper-plane mr-2 text-xs"></i>
              Solicitar Orçamento
            </span>
          </button>

          <p class="font-sans text-xs text-lusa-muted text-center">
            <i class="fas fa-lock mr-1"></i> Os seus dados são confidenciais e nunca partilhados com terceiros.
          </p>

        </form>

        <div id="successMsg" class="hidden" style="margin-top:0;padding:40px 32px;border:1px solid rgba(196,151,63,0.35);background:rgba(196,151,63,0.04);text-align:center">
          <div style="width:60px;height:60px;background:rgba(196,151,63,0.1);border:1px solid rgba(196,151,63,0.3);display:flex;align-items:center;justify-content:center;margin:0 auto 20px;">
            <i class="fas fa-check" style="color:#c4973f;font-size:22px"></i>
          </div>
          <div style="font-family:'Playfair Display',serif;font-size:10px;letter-spacing:0.25em;text-transform:uppercase;color:#c4973f;margin-bottom:12px">Pedido Recebido</div>
          <h3 class="font-serif text-lusa-cream" style="font-size:26px;font-weight:500;margin-bottom:10px">Obrigado pelo contacto!</h3>
          <p class="font-sans text-lusa-warm" style="font-size:14px;line-height:1.7;max-width:320px;margin:0 auto">
            A sua mensagem foi recebida com sucesso. Entraremos em contacto em <strong class="text-lusa-cream">menos de 24 horas</strong> úteis.
          </p>
          <div style="width:40px;height:1px;background:rgba(196,151,63,0.3);margin:20px auto"></div>
          <p class="font-sans" style="font-size:12px;color:#4a4540">Se for urgente, contacte-nos diretamente por WhatsApp.</p>
        </div>

        <div id="errorMsg" class="hidden mt-4 p-4 border border-red-900/50 bg-red-900/10 text-center">
          <p class="font-sans text-sm text-red-400"><i class="fas fa-exclamation-triangle mr-2"></i>Erro ao enviar. Tente novamente ou contacte-nos diretamente.</p>
        </div>
      </div>

    </div>
  </div>
</section>

<!-- ═══════════════════════════════════════════
     FOOTER
═══════════════════════════════════════════ -->
<footer class="bg-lusa-charcoal border-t border-lusa-gray">
  <div class="max-w-7xl mx-auto px-6 lg:px-10 py-16">
    <div class="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">

      <div>
        <div class="footer-logo text-lusa-cream tracking-[0.2em] mb-4">
          LM <span class="text-lusa-gold font-light">LUSAMADE</span>
        </div>
        <p class="font-sans text-sm text-lusa-muted font-light leading-relaxed max-w-xs">
          Carpintaria por medida · Design de Interiores · Projetos 3D · Instalação
        </p>
        <div class="flex items-center gap-3 mt-5">
          <a id="footer-instagram" href="#" target="_blank" class="w-9 h-9 border border-lusa-gray hover:border-lusa-gold flex items-center justify-center text-lusa-muted hover:text-lusa-gold transition-all duration-300">
            <i class="fab fa-instagram text-sm"></i>
          </a>
          <a id="footer-whatsapp" href="#" target="_blank" class="w-9 h-9 border border-lusa-gray hover:border-lusa-gold flex items-center justify-center text-lusa-muted hover:text-lusa-gold transition-all duration-300">
            <i class="fab fa-whatsapp text-sm"></i>
          </a>
        </div>
      </div>

      <div>
        <div class="label-tag mb-5">Navegação</div>
        <ul class="space-y-3">
          <li><a href="#servicos" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">Serviços</a></li>
          <li><a href="#portfolio" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">Portfolio</a></li>
          <li><a href="#sobre" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">Sobre Nós</a></li>
          <li><a href="#processo" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">Processo</a></li>
          <li><a href="#contacto" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">Contacto</a></li>
        </ul>
      </div>

      <div>
        <div class="label-tag mb-5">Contactos</div>
        <div class="space-y-3">
          <div class="flex items-center gap-3">
            <i class="fas fa-phone-alt text-lusa-gold text-xs w-4 text-center"></i>
            <a id="footer-phone" href="tel:+351910000000" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">+351 910 000 000</a>
          </div>
          <div class="flex items-center gap-3">
            <i class="fas fa-envelope text-lusa-gold text-xs w-4 text-center"></i>
            <a id="footer-email" href="mailto:geral@lusamade.pt" class="font-sans text-sm text-lusa-muted hover:text-lusa-gold transition-colors">geral@lusamade.pt</a>
          </div>
          <div class="flex items-center gap-3">
            <i class="fas fa-map-marker-alt text-lusa-gold text-xs w-4 text-center"></i>
            <span class="font-sans text-sm text-lusa-muted">Portugal · Cobertura nacional</span>
          </div>
        </div>
        <div class="mt-6 pt-6 border-t border-lusa-gray">
          <a href="#contacto" class="btn-gold w-full text-center py-3 block" style="font-size:11px">Pedir Orçamento</a>
        </div>
      </div>

    </div>

    <div class="border-t border-lusa-gray pt-6 flex flex-col md:flex-row items-center justify-between gap-3">
      <p class="font-sans text-xs text-lusa-muted">© 2024 Lusamade · Carpintaria & Interiores. Todos os direitos reservados.</p>
      <p class="font-sans text-xs text-lusa-muted">Desenvolvido em Portugal · Projetos exclusivos em todo o país</p>
    </div>
  </div>
</footer>

<!-- ═══════════════════════════════════════════
     PORTFOLIO MODAL
═══════════════════════════════════════════ -->
<div id="portModal" class="pmodal-backdrop" onclick="if(event.target===this)closePortModal()" role="dialog" aria-modal="true">
  <div class="pmodal-box" id="portModal-content"></div>
</div>

<!-- ═══════════════════════════════════════════
     STICKY MOBILE CTA
═══════════════════════════════════════════ -->
<div class="sticky-cta">
  <a href="#contacto" class="btn-gold w-full text-center py-3 block" style="font-size:12px">
    <i class="fas fa-paper-plane mr-2 text-xs"></i>
    Pedir Orçamento
  </a>
</div>

<!-- ═══════════════════════════════════════════
     BACK TO TOP
═══════════════════════════════════════════ -->
<button id="toTop" onclick="window.scrollTo({top:0,behavior:'smooth'})" aria-label="Topo">
  <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M7 13V1M1 7l6-6 6 6"/>
  </svg>
</button>

<script>
  // ---- Mobile Menu ----
  function openMenu() { document.getElementById('mobMenu').classList.add('open'); document.body.style.overflow='hidden'; }
  function closeMenu() { document.getElementById('mobMenu').classList.remove('open'); document.body.style.overflow=''; }

  // ---- Scroll events ----
  window.addEventListener('scroll', () => {
    const nb = document.getElementById('navbar');
    const tt = document.getElementById('toTop');
    if (window.scrollY > 80) { nb.classList.add('scrolled'); tt.style.opacity='1'; tt.style.pointerEvents='auto'; }
    else { nb.classList.remove('scrolled'); tt.style.opacity='0'; tt.style.pointerEvents='none'; }
  }, { passive: true });

  // ---- Intersection Observer (fade-up) ----
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.fade-up').forEach(el => io.observe(el));

  // ---- Load Config ----
  async function loadConfig() {
    try {
      const res = await fetch('/api/config');
      const cfg = await res.json();
      if (cfg.telefone) {
        const tel = cfg.telefone;
        ['contact-phone','footer-phone'].forEach(id => {
          const el = document.getElementById(id);
          if (el) { el.textContent = tel; el.href = 'tel:' + tel.replace(/\\s/g,''); }
        });
      }
      if (cfg.email) {
        const em = cfg.email;
        ['contact-email','footer-email'].forEach(id => {
          const el = document.getElementById(id);
          if (el) { el.textContent = em; el.href = 'mailto:' + em; }
        });
      }
      if (cfg.instagram) {
        const ig = cfg.instagram;
        ['contact-instagram'].forEach(id => {
          const el = document.getElementById(id);
          if (el) { el.textContent = '@' + ig; el.href = 'https://instagram.com/' + ig; }
        });
        ['footer-instagram'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = 'https://instagram.com/' + ig;
        });
      }
      if (cfg.whatsapp) {
        const wa = 'https://wa.me/' + cfg.whatsapp;
        ['contact-whatsapp','footer-whatsapp'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.href = wa;
        });
      }
      if (cfg.stat_projetos) document.getElementById('stat-projetos').textContent = cfg.stat_projetos;
      if (cfg.stat_anos) document.getElementById('stat-anos').textContent = cfg.stat_anos;
      if (cfg.sobre_texto1) document.getElementById('sobre-texto1').textContent = cfg.sobre_texto1;
      if (cfg.sobre_texto2) document.getElementById('sobre-texto2').textContent = cfg.sobre_texto2;
      if (cfg.hero_subtitulo) document.getElementById('hero-subtitulo').textContent = cfg.hero_subtitulo;
    } catch(e) { /* silencioso */ }
  }

  // ---- imgFallback global ----
  function imgFallback(el, label) {
    const parent = el.closest('.port-item') || el.parentElement;
    el.style.display = 'none';
    // Evitar duplicar fallback
    if (parent.querySelector('.img-fallback')) return;
    const fb = document.createElement('div');
    fb.className = 'img-fallback';
    fb.innerHTML = '<i class="fas fa-image"></i><span>' + (label || 'Lusamade') + '</span>';
    parent.appendChild(fb);
  }

  // ---- Load Portfolio ----
  async function loadPortfolio() {
    try {
      const res = await fetch('/api/portfolio');
      const items = await res.json();
      const grid = document.getElementById('portfolio-grid');

      if (!Array.isArray(items) || !items.length) {
        // Fallback visual sem dados
        grid.innerHTML = [
          { cat: 'Cozinha', icon: 'fa-fire-burner', label: 'Cozinha Lisboa · 2024', h: '360px' },
          { cat: 'Roupeiro', icon: 'fa-door-open', label: 'Closet Porto · 2024', h: '360px' },
          { cat: 'Sala', icon: 'fa-couch', label: 'Sala Braga · 2024', h: '360px' }
        ].map(p => \`
          <div class="port-item" style="height:\${p.h};position:relative">
            <div class="img-fallback"><i class="fas \${p.icon}"></i><span>\${p.label}</span></div>
            <div class="port-overlay"><div><span class="port-cat">\${p.cat}</span></div></div>
          </div>\`).join('');
        return;
      }

      grid.innerHTML = items.map((item, i) => {
        const isLarge = item.destaque && i === 0;
        const imgUrl = item.imagem_url || '';
        const isVideo = imgUrl.endsWith('.mp4') || imgUrl.endsWith('.webm');
        const h = isLarge ? '440px' : '340px';
        const span = isLarge ? 'lg:col-span-2' : '';
        const safeLabel = (item.titulo || 'Lusamade').replace(/'/g, '').replace(/"/g, '');
        const media = isVideo
          ? \`<video src="\${imgUrl}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0"></video>\`
          : imgUrl
            ? \`<img src="\${imgUrl}" alt="\${safeLabel}" style="width:100%;height:100%;object-fit:cover;display:block;transition:transform 0.7s ease;position:absolute;inset:0" onerror="imgFallback(this,'\${safeLabel}')" loading="lazy">\`
            : \`<div class="img-fallback"><i class="fas fa-image"></i><span>\${safeLabel}</span></div>\`;
        return \`
          <div class="port-item \${span}" style="height:\${h};position:relative;cursor:pointer" onclick="openPortModal(\${i})" role="button" aria-label="Ver projeto \${safeLabel}" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' ')openPortModal(\${i})">
            \${media}
            <div class="port-overlay">
              <div>
                <span class="port-cat">\${item.categoria || ''}</span>
                <h3 class="font-serif \${isLarge ? 'text-2xl' : 'text-xl'} text-lusa-cream font-medium mt-2">\${item.titulo}</h3>
                <p class="font-sans text-xs text-lusa-warm mt-1">\${[item.localizacao, item.ano].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <div class="port-ver"><i class="fas fa-expand-alt" style="font-size:10px;margin-right:6px"></i>Ver Projeto</div>
          </div>\`;
      }).join('');

      // hover scale on images
      grid.querySelectorAll('.port-item img').forEach(img => {
        const item = img.closest('.port-item');
        item.addEventListener('mouseenter', () => { img.style.transform = 'scale(1.06)'; });
        item.addEventListener('mouseleave', () => { img.style.transform = ''; });
      });
    } catch(e) { /* keep placeholders */ }
  }

  // ---- Load Testimonials ----
  async function loadTestimonials() {
    try {
      const res = await fetch('/api/testemunhos');
      const items = await res.json();
      if (!items || !items.length) return; // keep defaults

      const grid = document.getElementById('testemunhos-grid');
      grid.innerHTML = items.map(t => \`
        <div class="test-card p-8">
          <span class="test-quote">"</span>
          <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">\${t.texto}</p>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-semibold text-sm flex-shrink-0">\${t.nome.charAt(0).toUpperCase()}</div>
            <div>
              <div class="font-sans text-sm text-lusa-cream font-medium">\${t.nome}</div>
              <div class="font-sans text-xs text-lusa-muted">\${t.local_servico || ''}</div>
            </div>
            <div class="ml-auto flex gap-0.5">\${'<i class="fas fa-star text-lusa-gold text-xs"></i>'.repeat(t.estrelas || 5)}</div>
          </div>
        </div>\`).join('');
    } catch(e) { /* keep defaults */ }
  }

  // ---- Contact Form ----
  document.getElementById('contactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = document.getElementById('contactForm');
    const btn = document.getElementById('contactBtn');
    const btnText = document.getElementById('btnText');
    const errorEl = document.getElementById('errorMsg');

    // Spinner no botão
    btn.disabled = true;
    btn.style.opacity = '0.75';
    btnText.innerHTML = '<i class="fas fa-spinner fa-spin mr-2 text-xs"></i>A enviar...';
    errorEl.classList.add('hidden');

    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: document.getElementById('f-nome').value.trim(),
          email: document.getElementById('f-email').value.trim(),
          telefone: document.getElementById('f-telefone').value.trim(),
          servico: document.getElementById('f-servico').value,
          mensagem: document.getElementById('f-mensagem').value.trim()
        })
      });
      const data = await res.json();
      if (data.ok) {
        // Transição elegante: formulário desaparece, agradecimento aparece
        form.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        form.style.opacity = '0';
        form.style.transform = 'translateY(-8px)';
        setTimeout(() => {
          form.style.display = 'none';
          const msg = document.getElementById('successMsg');
          msg.classList.remove('hidden');
          msg.style.opacity = '0';
          msg.style.transform = 'translateY(12px)';
          msg.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              msg.style.opacity = '1';
              msg.style.transform = 'translateY(0)';
            });
          });
        }, 420);
      } else {
        throw new Error(data.erro || 'Erro desconhecido');
      }
    } catch(err) {
      btnText.innerHTML = '<i class="fas fa-paper-plane mr-2 text-xs"></i>Solicitar Orçamento';
      btn.disabled = false;
      btn.style.opacity = '';
      errorEl.classList.remove('hidden');
      errorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  // ---- Fechar modal com Escape ----
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePortModal();
  });

  // ---- Init ----
  loadConfig();
  loadPortfolio();
  loadTestimonials();
</script>
</body>
</html>`
}

// ============================================
// HTML — Painel Admin
// ============================================
function adminPage() {
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Painel Admin · Lusamade</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <script>tailwind.config={theme:{extend:{colors:{'gold':'#c4973f','gold-l':'#d9b46a','bg':'#080808','panel':'#0f0f0f','card':'#141414','border':'#232323','muted':'#6b6560','text':'#e8e3da'}}}}</script>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; background: #080808; color: #e8e3da; min-height: 100vh; }
    a { color: inherit; text-decoration: none; }

    /* ── LAYOUT ── */
    #loginScreen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    #adminPanel { display: none; min-height: 100vh; }
    #adminPanel.visible { display: flex; }

    /* ── SIDEBAR ── */
    .sidebar { width: 220px; flex-shrink: 0; background: #0a0a0a; border-right: 1px solid #1e1e1e; display: flex; flex-direction: column; padding: 0; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
    .sidebar-logo { padding: 24px 20px 20px; border-bottom: 1px solid #1a1a1a; }
    .sidebar-logo .mark { font-family: 'Playfair Display', serif; font-size: 15px; letter-spacing: 0.18em; color: #e8e3da; }
    .sidebar-logo .sub { font-size: 10px; color: #c4973f; letter-spacing: 0.2em; text-transform: uppercase; margin-top: 2px; }
    .sidebar-nav { flex: 1; padding: 12px 10px; display: flex; flex-direction: column; gap: 2px; }
    .nav-item { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 4px; cursor: pointer; font-size: 13px; color: #6b6560; transition: all 0.2s; border: 1px solid transparent; }
    .nav-item:hover { color: #e8e3da; background: #141414; }
    .nav-item.active { color: #c4973f; background: rgba(196,151,63,0.08); border-color: rgba(196,151,63,0.15); }
    .nav-item .icon { width: 16px; text-align: center; font-size: 12px; flex-shrink: 0; }
    .nav-item .badge-dot { margin-left: auto; background: #c4973f; color: #000; border-radius: 999px; font-size: 10px; font-weight: 600; padding: 1px 7px; display: none; }
    .nav-item .badge-dot.show { display: inline-block; }
    .sidebar-footer { padding: 12px 10px; border-top: 1px solid #1a1a1a; display: flex; flex-direction: column; gap: 2px; }

    /* ── MAIN ── */
    .main { flex: 1; overflow-y: auto; }
    .topbar { background: #0a0a0a; border-bottom: 1px solid #1a1a1a; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 10; }
    .topbar-title { font-size: 15px; font-weight: 600; color: #e8e3da; }
    .topbar-sub { font-size: 12px; color: #6b6560; margin-top: 1px; }
    .content { padding: 28px; }

    /* ── CARDS ── */
    .card { background: #0f0f0f; border: 1px solid #1e1e1e; }
    .stat-card { background: #0f0f0f; border: 1px solid #1e1e1e; padding: 20px 22px; }
    .stat-num { font-size: 32px; font-weight: 600; color: #c4973f; font-family: 'Playfair Display', serif; line-height: 1; }
    .stat-label { font-size: 11px; color: #6b6560; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 8px; }
    .stat-sub { font-size: 12px; color: #4a4540; margin-top: 6px; }

    /* ── INPUTS ── */
    .inp { background: #0a0a0a; border: 1px solid #222; color: #e8e3da; padding: 9px 13px; font-family: 'Inter', sans-serif; font-size: 13px; width: 100%; transition: border-color 0.2s; }
    .inp:focus { outline: none; border-color: rgba(196,151,63,0.5); }
    .inp::placeholder { color: #3a3530; }
    .inp-label { font-size: 10px; color: #6b6560; text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: 6px; display: block; }
    select.inp option { background: #141414; }

    /* ── BUTTONS ── */
    .btn-primary { background: #c4973f; color: #000; border: none; padding: 9px 18px; font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; }
    .btn-primary:hover:not(:disabled) { background: #d9b46a; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-secondary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-danger:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-secondary { background: transparent; border: 1px solid rgba(196,151,63,0.4); color: #c4973f; padding: 8px 16px; font-family: 'Inter', sans-serif; font-size: 12px; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; }
    .btn-secondary:hover { background: rgba(196,151,63,0.08); border-color: #c4973f; }
    .btn-ghost { background: transparent; border: 1px solid #222; color: #6b6560; padding: 7px 14px; font-family: 'Inter', sans-serif; font-size: 12px; cursor: pointer; transition: all 0.2s; }
    .btn-ghost:hover { color: #e8e3da; border-color: #333; }
    .btn-danger { background: transparent; border: 1px solid rgba(185,28,28,0.4); color: #ef4444; padding: 7px 12px; font-size: 12px; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; gap: 4px; }
    .btn-danger:hover { background: rgba(185,28,28,0.15); }
    .btn-sm { padding: 5px 10px !important; font-size: 11px !important; }

    /* ── TABLE ── */
    .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; width: 100%; }
    .data-table { width: 100%; min-width: 600px; font-size: 13px; border-collapse: collapse; }
    .data-table th { text-align: left; padding: 10px 14px; font-size: 10px; font-weight: 500; color: #6b6560; text-transform: uppercase; letter-spacing: 0.12em; border-bottom: 1px solid #1a1a1a; white-space: nowrap; }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid #141414; vertical-align: middle; }
    .data-table tr:last-child td { border-bottom: none; }
    .data-table tbody tr:hover td { background: #0d0d0d; }

    /* ── BADGES ── */
    .badge { display: inline-flex; align-items: center; padding: 2px 9px; font-size: 11px; font-weight: 500; border-radius: 2px; }
    .badge-new { background: rgba(196,151,63,0.12); color: #c4973f; border: 1px solid rgba(196,151,63,0.2); }
    .badge-read { background: #141414; color: #4a4540; border: 1px solid #1e1e1e; }
    .badge-on { background: rgba(34,197,94,0.08); color: #4ade80; border: 1px solid rgba(34,197,94,0.15); }
    .badge-off { background: #141414; color: #4a4540; border: 1px solid #1e1e1e; }
    .badge-star { background: rgba(196,151,63,0.08); color: #c4973f; border: 1px solid rgba(196,151,63,0.15); }

    /* ── TABS ── */
    .tabs { display: flex; gap: 0; border-bottom: 1px solid #1a1a1a; margin-bottom: 20px; }
    .tab-btn { padding: 9px 18px; font-size: 13px; color: #6b6560; cursor: pointer; border-bottom: 2px solid transparent; background: none; border-top: none; border-left: none; border-right: none; transition: all 0.2s; font-family: 'Inter', sans-serif; }
    .tab-btn:hover { color: #e8e3da; }
    .tab-btn.active { color: #c4973f; border-bottom-color: #c4973f; }

    /* ── MODAL ── */
    .modal-backdrop { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 100; align-items: flex-start; justify-content: center; overflow-y: auto; padding: 40px 16px; }
    .modal-backdrop.open { display: flex; }
    .modal-box { background: #0f0f0f; border: 1px solid #252525; padding: 28px; width: 100%; max-width: 520px; margin: auto; }
    .modal-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 22px; }
    .modal-title { font-size: 15px; font-weight: 600; }
    .modal-close { background: none; border: none; color: #6b6560; cursor: pointer; font-size: 16px; padding: 4px; transition: color 0.2s; }
    .modal-close:hover { color: #e8e3da; }

    /* ── MSG DETAIL MODAL ── */
    .msg-field { margin-bottom: 16px; }
    .msg-field-label { font-size: 10px; color: #6b6560; text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: 4px; }
    .msg-field-value { font-size: 14px; color: #e8e3da; }
    .msg-body { background: #0a0a0a; border: 1px solid #1a1a1a; padding: 14px; font-size: 13px; line-height: 1.6; color: #b8b0a6; white-space: pre-wrap; word-break: break-word; max-height: 200px; overflow-y: auto; }

    /* ── SECTION ── */
    .section { display: none; }
    .section.active { display: block; }

    /* ── TOAST ── */
    .toast { position: fixed; bottom: 20px; right: 20px; background: #141414; border: 1px solid #252525; padding: 11px 18px; font-size: 13px; z-index: 200; transition: all 0.3s; transform: translateY(8px); opacity: 0; pointer-events: none; display: flex; align-items: center; gap: 8px; min-width: 180px; }
    .toast.show { transform: translateY(0); opacity: 1; }
    .toast.ok { border-color: rgba(34,197,94,0.3); color: #4ade80; }
    .toast.err { border-color: rgba(239,68,68,0.3); color: #ef4444; }

    /* ── HELPERS ── */
    .divider { height: 1px; background: #1a1a1a; margin: 20px 0; }
    .form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media(max-width:600px) { .form-grid-2 { grid-template-columns: 1fr; } .sidebar { display: none; } }
    .info-box { background: #0a0a0a; border: 1px solid #1a1a1a; padding: 11px 14px; font-size: 12px; color: #6b6560; line-height: 1.5; }
    .check-label { display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 13px; color: #b8b0a6; }
    input[type=checkbox] { accent-color: #c4973f; width: 14px; height: 14px; cursor: pointer; }
    code { font-family: monospace; background: #141414; padding: 1px 5px; font-size: 11px; border-radius: 2px; color: #c4973f; }
  </style>
</head>
<body>

<!-- ═══ LOGIN ═══ -->
<div id="loginScreen">
  <div style="width:100%;max-width:360px">
    <div style="background:#0f0f0f;border:1px solid #1e1e1e;padding:36px 32px">
      <div style="font-family:'Playfair Display',serif;font-size:22px;letter-spacing:0.18em;text-align:center;margin-bottom:4px">
        LM <span style="color:#c4973f">LUSAMADE</span>
      </div>
      <p style="text-align:center;font-size:12px;color:#6b6560;margin-bottom:28px;letter-spacing:0.1em;text-transform:uppercase">Painel de Administração</p>
      <form onsubmit="doLogin();return false;" autocomplete="on">
      <div style="display:flex;flex-direction:column;gap:14px">
        <div>
          <label class="inp-label">Utilizador</label>
          <input id="l-user" type="text" name="username" class="inp" value="admin" placeholder="admin" autocomplete="username">
        </div>
        <div>
          <label class="inp-label">Password</label>
          <input id="l-pass" type="password" name="current-password" class="inp" placeholder="••••••••" autocomplete="current-password">
        </div>
        <div id="l-error" style="display:none;color:#ef4444;font-size:12px;text-align:center;padding:8px;background:rgba(239,68,68,0.05);border:1px solid rgba(239,68,68,0.2)"></div>
        <button type="submit" class="btn-primary" style="width:100%;justify-content:center;padding:12px;font-size:13px;margin-top:4px">
          <i class="fas fa-arrow-right-to-bracket"></i> Entrar
        </button>
      </div>
      </form>
    </div>
    <p style="text-align:center;font-size:11px;color:#3a3530;margin-top:16px">© 2024 Lusamade · Acesso restrito</p>
  </div>
</div>

<!-- ═══ PAINEL ═══ -->
<div id="adminPanel">

  <!-- SIDEBAR -->
  <div class="sidebar">
    <div class="sidebar-logo">
      <div class="mark">LM <span style="color:#c4973f">ADMIN</span></div>
      <div class="sub">Lusamade</div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-item active" data-sec="dashboard" onclick="showSection(this,'dashboard')">
        <i class="fas fa-chart-line icon"></i> Dashboard
      </div>
      <div class="nav-item" data-sec="mensagens" onclick="showSection(this,'mensagens')">
        <i class="fas fa-inbox icon"></i> Mensagens
        <span class="badge-dot" id="dot-mensagens">0</span>
      </div>
      <div class="nav-item" data-sec="portfolio" onclick="showSection(this,'portfolio')">
        <i class="fas fa-images icon"></i> Portfolio
      </div>
      <div class="nav-item" data-sec="testemunhos" onclick="showSection(this,'testemunhos')">
        <i class="far fa-star icon"></i> Testemunhos
      </div>
      <div class="nav-item" data-sec="configuracoes" onclick="showSection(this,'configuracoes')">
        <i class="fas fa-sliders icon"></i> Configurações
      </div>
    </nav>
    <div class="sidebar-footer">
      <a href="/" target="_blank" class="nav-item"><i class="fas fa-arrow-up-right-from-square icon"></i> Ver Site</a>
      <div class="nav-item" onclick="doLogout()"><i class="fas fa-right-from-bracket icon"></i> Sair</div>
    </div>
  </div>

  <!-- MAIN AREA -->
  <div class="main">

    <!-- TOPBAR -->
    <div class="topbar">
      <div>
        <div class="topbar-title" id="topbar-title">Dashboard</div>
        <div class="topbar-sub" id="topbar-sub">Visão geral do site</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-size:11px;color:#4ade80;display:flex;align-items:center;gap:5px">
          <span style="width:6px;height:6px;background:#4ade80;border-radius:50%;display:inline-block"></span> Online
        </span>
      </div>
    </div>

    <div class="content">

      <!-- ═══ DASHBOARD ═══ -->
      <div id="sec-dashboard" class="section active">

        <!-- Saudação -->
        <div style="margin-bottom:20px">
          <div style="font-size:18px;font-weight:600;color:#e8e3da" id="d-greeting">Olá 👋</div>
          <div style="font-size:12px;color:#6b6560;margin-top:2px" id="d-datetime">—</div>
        </div>

        <!-- Stats grid -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:24px">
          <div class="stat-card" style="cursor:pointer" onclick="goToMensagens()">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
              <div class="stat-label" style="margin:0">Mensagens</div>
              <div style="width:32px;height:32px;background:rgba(196,151,63,0.1);border-radius:4px;display:flex;align-items:center;justify-content:center"><i class="fas fa-inbox" style="font-size:12px;color:#c4973f"></i></div>
            </div>
            <div class="stat-num" id="d-mensagens">—</div>
            <div class="stat-sub" id="d-mensagens-novas">a carregar...</div>
          </div>
          <div class="stat-card" style="cursor:pointer" onclick="showSection(document.querySelector('[data-sec=portfolio]'),'portfolio')">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
              <div class="stat-label" style="margin:0">Portfolio</div>
              <div style="width:32px;height:32px;background:rgba(196,151,63,0.1);border-radius:4px;display:flex;align-items:center;justify-content:center"><i class="fas fa-images" style="font-size:12px;color:#c4973f"></i></div>
            </div>
            <div class="stat-num" id="d-portfolio">—</div>
            <div class="stat-sub">projetos ativos</div>
          </div>
          <div class="stat-card" style="cursor:pointer" onclick="showSection(document.querySelector('[data-sec=testemunhos]'),'testemunhos')">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
              <div class="stat-label" style="margin:0">Testemunhos</div>
              <div style="width:32px;height:32px;background:rgba(196,151,63,0.1);border-radius:4px;display:flex;align-items:center;justify-content:center"><i class="far fa-star" style="font-size:12px;color:#c4973f"></i></div>
            </div>
            <div class="stat-num" id="d-testemunhos">—</div>
            <div class="stat-sub">ativos no site</div>
          </div>
          <div class="stat-card">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
              <div class="stat-label" style="margin:0">Estado</div>
              <div style="width:6px;height:6px;background:#4ade80;border-radius:50%;box-shadow:0 0 6px #4ade80"></div>
            </div>
            <div style="font-size:20px;font-weight:600;color:#4ade80;margin-top:2px">Online</div>
            <div class="stat-sub">Site ativo e funcional</div>
          </div>
        </div>

        <!-- Mensagens não lidas destaque -->
        <div id="d-unread-banner" style="display:none;background:rgba(196,151,63,0.06);border:1px solid rgba(196,151,63,0.2);padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;align-items:center;gap:10px">
            <i class="fas fa-bell" style="color:#c4973f;font-size:14px"></i>
            <span style="font-size:13px;color:#e8e3da" id="d-unread-text">Tens mensagens por ler</span>
          </div>
          <button class="btn-primary btn-sm" onclick="goToMensagens()">Ver agora</button>
        </div>

        <div class="card">
          <div style="padding:16px 18px;border-bottom:1px solid #1a1a1a;display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#6b6560">Últimas Mensagens</span>
            <button class="btn-ghost btn-sm" onclick="goToMensagens()">Ver todas</button>
          </div>
          <div id="d-recent-msgs" style="padding:8px 0">
            <div style="padding:20px;text-align:center;color:#4a4540;font-size:13px">A carregar...</div>
          </div>
        </div>
      </div>

      <!-- ═══ MENSAGENS ═══ -->
      <div id="sec-mensagens" class="section">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px">
          <span style="font-size:13px;color:#6b6560">Pedidos de orçamento recebidos pelo formulário do site.</span>
          <div style="display:flex;gap:8px">
            <button onclick="filterMsgs('all')" class="btn-ghost btn-sm" id="f-all" style="border-color:#333;color:#e8e3da">Todas</button>
            <button onclick="filterMsgs('novas')" class="btn-ghost btn-sm" id="f-novas">Por ler</button>
            <button onclick="filterMsgs('lidas')" class="btn-ghost btn-sm" id="f-lidas">Lidas</button>
          </div>
        </div>
        <div class="card" style="overflow:hidden">
          <div class="table-wrap" id="msgs-list">
            <div style="padding:32px;text-align:center;color:#4a4540;font-size:13px">A carregar...</div>
          </div>
        </div>
      </div>

      <!-- ═══ PORTFOLIO ═══ -->
      <div id="sec-portfolio" class="section">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
          <span style="font-size:13px;color:#6b6560">Projetos apresentados no site.</span>
          <button onclick="openPortfolioModal()" class="btn-primary"><i class="fas fa-plus"></i> Novo Projeto</button>
        </div>
        <div class="card" style="overflow:hidden">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Projeto</th>
                  <th>Categoria</th>
                  <th>Local · Ano</th>
                  <th>Destaque</th>
                  <th>Estado</th>
                  <th style="text-align:right">Ações</th>
                </tr>
              </thead>
              <tbody id="portfolio-list">
                <tr><td colspan="6" style="text-align:center;color:#4a4540;padding:32px">A carregar...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ═══ TESTEMUNHOS ═══ -->
      <div id="sec-testemunhos" class="section">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
          <span style="font-size:13px;color:#6b6560">Avaliações visíveis no site.</span>
          <button onclick="openTestModal()" class="btn-primary"><i class="fas fa-plus"></i> Novo Testemunho</button>
        </div>
        <div id="test-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px">
          <div style="color:#4a4540;font-size:13px;padding:24px">A carregar...</div>
        </div>
      </div>

      <!-- ═══ CONFIGURAÇÕES ═══ -->
      <div id="sec-configuracoes" class="section">
        <div class="tabs">
          <button class="tab-btn active" onclick="showTab('tab-contactos',this)">Contactos</button>
          <button class="tab-btn" onclick="showTab('tab-textos',this)">Textos do Site</button>
          <button class="tab-btn" onclick="showTab('tab-password',this)">Password</button>
        </div>

        <!-- Tab: Contactos -->
        <div id="tab-contactos">
          <div class="card" style="padding:24px">
            <p style="font-size:12px;color:#6b6560;margin-bottom:18px;line-height:1.6"><i class="fas fa-circle-info" style="color:#c4973f;margin-right:5px"></i>Estes dados aparecem no rodapé, na secção de contacto e nos links de WhatsApp do site.</p>
            <div class="form-grid-2" style="margin-bottom:14px">
              <div><label class="inp-label">Telefone <span style="color:#c4973f">*</span></label><input id="cfg-telefone" class="inp" placeholder="+351 9XX XXX XXX"></div>
              <div><label class="inp-label">Email <span style="color:#c4973f">*</span></label><input id="cfg-email" class="inp" placeholder="geral@lusamade.pt"></div>
              <div><label class="inp-label">Instagram (só username)</label><input id="cfg-instagram" class="inp" placeholder="lusamade.interiores"></div>
              <div><label class="inp-label">WhatsApp (número sem +)</label><input id="cfg-whatsapp" class="inp" placeholder="351910000000"></div>
              <div><label class="inp-label">Morada / Localização</label><input id="cfg-morada" class="inp" placeholder="Ex: Lisboa, Portugal"></div>
              <div></div>
              <div><label class="inp-label">Estatística — Projetos realizados</label><input id="cfg-stat_projetos" class="inp" placeholder="100+"></div>
              <div><label class="inp-label">Estatística — Anos de experiência</label><input id="cfg-stat_anos" class="inp" placeholder="5+"></div>
            </div>
            <button id="btn-save-contactos" onclick="saveConfigsWithFeedback(this,['telefone','email','instagram','whatsapp','morada','stat_projetos','stat_anos'])" class="btn-primary">
              <i class="fas fa-floppy-disk"></i> Guardar Contactos
            </button>
          </div>
        </div>

        <!-- Tab: Textos -->
        <div id="tab-textos" style="display:none">
          <div class="card" style="padding:24px">
            <p style="font-size:12px;color:#6b6560;margin-bottom:18px;line-height:1.6"><i class="fas fa-circle-info" style="color:#c4973f;margin-right:5px"></i>Os textos são atualizados imediatamente no site após guardar.</p>
            <div style="display:flex;flex-direction:column;gap:14px">
              <div><label class="inp-label">Título do Hero <span style="color:#c4973f">*</span></label><input id="cfg-hero_titulo" class="inp" placeholder="Ex: Carpintaria por medida com foco no detalhe"></div>
              <div><label class="inp-label">Subtítulo do Hero</label><textarea id="cfg-hero_subtitulo" rows="3" class="inp" style="resize:vertical" placeholder="Ex: Soluções completas em cozinhas, roupeiros e interiores..."></textarea></div>
              <div class="divider"></div>
              <div><label class="inp-label">Sobre Nós · Parágrafo 1</label><textarea id="cfg-sobre_texto1" rows="4" class="inp" style="resize:vertical" placeholder="Apresentação da empresa, missão e valores..."></textarea></div>
              <div><label class="inp-label">Sobre Nós · Parágrafo 2</label><textarea id="cfg-sobre_texto2" rows="4" class="inp" style="resize:vertical" placeholder="Materiais, qualidade e compromisso com o cliente..."></textarea></div>
            </div>
            <div style="margin-top:18px">
              <button id="btn-save-textos" onclick="saveConfigsWithFeedback(this,['hero_titulo','hero_subtitulo','sobre_texto1','sobre_texto2'])" class="btn-primary">
                <i class="fas fa-floppy-disk"></i> Guardar Textos
              </button>
            </div>
          </div>
        </div>

        <!-- Tab: Password -->
        <div id="tab-password" style="display:none;max-width:360px">
          <div class="card" style="padding:24px">
            <p style="font-size:13px;color:#6b6560;margin-bottom:18px">Alterar password de acesso ao painel.</p>
            <form onsubmit="changePassword();return false;" autocomplete="off">
            <input type="text" name="username" value="admin" style="display:none" autocomplete="username">
            <div style="display:flex;flex-direction:column;gap:14px">
              <div><label class="inp-label">Nova Password</label><input id="nova-pass" type="password" class="inp" placeholder="Mínimo 6 caracteres" autocomplete="new-password"></div>
              <div><label class="inp-label">Confirmar Password</label><input id="conf-pass" type="password" class="inp" placeholder="Repetir password" autocomplete="new-password"></div>
            </div>
            <div style="margin-top:18px">
              <button type="submit" class="btn-primary">
                <i class="fas fa-key"></i> Alterar Password
              </button>
            </div>
            </form>
          </div>
        </div>
      </div>

    </div>
  </div>
</div>

<!-- ═══ MODAL: PORTFOLIO ═══ -->
<div class="modal-backdrop" id="portfolioModal">
  <div class="modal-box">
    <div class="modal-header">
      <h2 class="modal-title" id="pm-modal-title">Novo Projeto</h2>
      <button class="modal-close" onclick="closeModal('portfolioModal')"><i class="fas fa-times"></i></button>
    </div>
    <input type="hidden" id="pm-id">
    <div style="display:flex;flex-direction:column;gap:14px">
      <div><label class="inp-label">Título <span style="color:#c4973f">*</span></label><input id="pm-titulo" class="inp" placeholder="Ex: Cozinha em Madeira de Carvalho"></div>
      <div class="form-grid-2">
        <div>
          <label class="inp-label">Categoria <span style="color:#c4973f">*</span></label>
          <select id="pm-categoria" class="inp">
            <option>Cozinha</option><option>Sala</option><option>Quarto</option>
            <option>Closet</option><option>Casa de Banho</option><option>Escritório</option><option>Outro</option>
          </select>
        </div>
        <div><label class="inp-label">Ano</label><input id="pm-ano" class="inp" placeholder="2024"></div>
      </div>
      <div><label class="inp-label">Localização</label><input id="pm-localizacao" class="inp" placeholder="Ex: Lisboa"></div>
      <div><label class="inp-label">Descrição</label><textarea id="pm-descricao" rows="3" class="inp" style="resize:vertical" placeholder="Breve descrição..."></textarea></div>
      <div>
        <label class="inp-label">URL da Imagem / Vídeo</label>
        <input id="pm-imagem" class="inp" placeholder="https://... ou /static/portfolio/foto.jpg">
        <div class="info-box" style="margin-top:8px">
          <i class="fas fa-circle-info" style="color:#c4973f;margin-right:4px"></i>
          Para ficheiros locais, coloca em <code>public/static/portfolio/</code> e usa <code>/static/portfolio/nome.jpg</code>.
        </div>
      </div>
      <div style="display:flex;gap:20px;flex-wrap:wrap">
        <label class="check-label"><input type="checkbox" id="pm-destaque"> Projeto em Destaque</label>
        <label class="check-label"><input type="checkbox" id="pm-ativo" checked> Ativo no Site</label>
      </div>
      <div><label class="inp-label">Ordem de Apresentação</label><input id="pm-ordem" type="number" class="inp" placeholder="1" min="0" style="max-width:120px"></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:22px">
      <button onclick="savePortfolio()" class="btn-primary" style="flex:1;justify-content:center"><i class="fas fa-floppy-disk"></i> Guardar</button>
      <button onclick="closeModal('portfolioModal')" class="btn-ghost">Cancelar</button>
    </div>
  </div>
</div>

<!-- ═══ MODAL: TESTEMUNHO ═══ -->
<div class="modal-backdrop" id="testModal">
  <div class="modal-box">
    <div class="modal-header">
      <h2 class="modal-title" id="tm-modal-title">Novo Testemunho</h2>
      <button class="modal-close" onclick="closeModal('testModal')"><i class="fas fa-times"></i></button>
    </div>
    <input type="hidden" id="tm-id">
    <div style="display:flex;flex-direction:column;gap:14px">
      <div><label class="inp-label">Nome do Cliente <span style="color:#c4973f">*</span></label><input id="tm-nome" class="inp" placeholder="Ex: Ana Ferreira"></div>
      <div><label class="inp-label">Local · Serviço</label><input id="tm-local" class="inp" placeholder="Ex: Lisboa · Cozinha"></div>
      <div><label class="inp-label">Testemunho <span style="color:#c4973f">*</span></label><textarea id="tm-texto" rows="4" class="inp" style="resize:vertical" placeholder="O que o cliente disse..."></textarea></div>
      <div>
        <label class="inp-label">Avaliação</label>
        <select id="tm-estrelas" class="inp" style="max-width:200px">
          <option value="5">★★★★★ — Excelente</option>
          <option value="4">★★★★ — Muito Bom</option>
          <option value="3">★★★ — Bom</option>
        </select>
      </div>
      <label class="check-label"><input type="checkbox" id="tm-ativo" checked> Visível no Site</label>
    </div>
    <div style="display:flex;gap:10px;margin-top:22px">
      <button onclick="saveTestimony()" class="btn-primary" style="flex:1;justify-content:center"><i class="fas fa-floppy-disk"></i> Guardar</button>
      <button onclick="closeModal('testModal')" class="btn-ghost">Cancelar</button>
    </div>
  </div>
</div>

<!-- ═══ MODAL: VER MENSAGEM ═══ -->
<div class="modal-backdrop" id="msgModal">
  <div class="modal-box">
    <div class="modal-header">
      <h2 class="modal-title">Mensagem Recebida</h2>
      <button class="modal-close" onclick="closeModal('msgModal')"><i class="fas fa-times"></i></button>
    </div>
    <div id="msg-detail-content"></div>
    <div style="display:flex;gap:10px;margin-top:20px" id="msg-detail-actions"></div>
  </div>
</div>

<!-- ═══ TOAST ═══ -->
<div id="toast" class="toast"></div>

<script>
  let TOKEN = '';

  // ── AUTH ──
  async function doLogin(event) {
    if (event) event.preventDefault();
    const u = document.getElementById('l-user').value.trim();
    const p = document.getElementById('l-pass').value;
    const errEl = document.getElementById('l-error');
    errEl.style.display = 'none';
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p })
      });
      const d = await res.json();
      if (d.ok) {
        TOKEN = d.token;
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('adminPanel').classList.add('visible');
        loadDashboard();
      } else {
        errEl.textContent = 'Utilizador ou password incorretos.';
        errEl.style.display = 'block';
      }
    } catch (e) {
      errEl.textContent = 'Erro de ligação ao servidor.';
      errEl.style.display = 'block';
    }
  }

  function doLogout() {
    TOKEN = '';
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('adminPanel').classList.remove('visible');
  }

  function api(url, opts = {}) {
    return fetch(url, {
      ...opts,
      headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json', ...(opts.headers || {}) }
    });
  }

  // ── NAVIGATION ──
  const topbarTitles = {
    dashboard: ['Dashboard', 'Visão geral do site'],
    mensagens: ['Mensagens', 'Pedidos de orçamento recebidos'],
    portfolio: ['Portfolio', 'Projetos do site'],
    testemunhos: ['Testemunhos', 'Avaliações de clientes'],
    configuracoes: ['Configurações', 'Dados e textos do site']
  };

  function showSection(el, id) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('sec-' + id).classList.add('active');
    el.classList.add('active');
    const [title, sub] = topbarTitles[id] || ['', ''];
    document.getElementById('topbar-title').textContent = title;
    document.getElementById('topbar-sub').textContent = sub;
    if (id === 'mensagens') loadMensagens();
    else if (id === 'portfolio') loadPortfolio();
    else if (id === 'testemunhos') loadTestimonials();
    else if (id === 'configuracoes') loadConfigs();
    else if (id === 'dashboard') loadDashboard();
  }

  function showTab(id, btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    ['tab-contactos', 'tab-textos', 'tab-password'].forEach(t => {
      const el = document.getElementById(t);
      if (el) el.style.display = 'none';
    });
    btn.classList.add('active');
    document.getElementById(id).style.display = 'block';
  }

  // ── TOAST ──
  function toast(msg, type = 'ok') {
    const t = document.getElementById('toast');
    t.innerHTML = (type === 'ok' ? '<i class="fas fa-check-circle"></i>' : '<i class="fas fa-circle-exclamation"></i>') + ' ' + msg;
    t.className = 'toast show ' + type;
    setTimeout(() => { t.className = 'toast'; }, 3000);
  }

  // ── MODALS ──
  function openModal(id) { document.getElementById(id).classList.add('open'); document.body.style.overflow = 'hidden'; }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); document.body.style.overflow = ''; }

  // ── DASHBOARD ──
  async function loadDashboard() {
    if (!TOKEN) return; // Não carregar sem autenticação
    try {
      const [msgs, port, test] = await Promise.all([
        api('/api/admin/mensagens').then(r => r.json()),
        api('/api/admin/portfolio').then(r => r.json()),
        api('/api/admin/testemunhos').then(r => r.json())
      ]);
      if (!Array.isArray(msgs) || !Array.isArray(port) || !Array.isArray(test)) return;
      const novas = msgs.filter(m => !m.lida).length;
      document.getElementById('d-mensagens').textContent = msgs.length;
      document.getElementById('d-mensagens-novas').textContent = novas + ' por ler';
      document.getElementById('d-portfolio').textContent = port.filter(p => p.ativo).length;
      document.getElementById('d-testemunhos').textContent = test.filter(t => t.ativo).length;

      const dot = document.getElementById('dot-mensagens');
      if (novas > 0) { dot.textContent = novas; dot.classList.add('show'); }
      else { dot.classList.remove('show'); }

      // Banner de mensagens não lidas
      const banner = document.getElementById('d-unread-banner');
      if (banner) {
        if (novas > 0) {
          banner.style.display = 'flex';
          const txt = document.getElementById('d-unread-text');
          if (txt) txt.textContent = novas === 1 ? 'Tens 1 mensagem por ler' : 'Tens ' + novas + ' mensagens por ler';
        } else {
          banner.style.display = 'none';
        }
      }

      const rec = msgs.slice(0, 6);
      document.getElementById('d-recent-msgs').innerHTML = rec.length
        ? rec.map(m => \`
          <div style="display:flex;align-items:center;gap:12px;padding:10px 18px;border-bottom:1px solid #141414;cursor:pointer;transition:background 0.15s" onmouseenter="this.style.background='#0d0d0d'" onmouseleave="this.style.background=''" onclick="viewMsg(\${m.id})">
            <div style="width:32px;height:32px;border-radius:50%;background:rgba(196,151,63,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:12px;font-weight:600;color:#c4973f">\${(m.nome||'?').charAt(0).toUpperCase()}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${esc(m.nome)}</div>
              <div style="font-size:11px;color:#6b6560;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${esc(m.email)} · \${esc(m.servico||'Sem serviço')}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
              <span class="badge \${m.lida ? 'badge-read' : 'badge-new'}">\${m.lida ? 'Lida' : 'Nova'}</span>
              <span style="font-size:11px;color:#4a4540">\${fmtDate(m.created_at)}</span>
            </div>
          </div>\`).join('')
        : '<div style="padding:24px 18px;text-align:center;font-size:13px;color:#4a4540">Nenhuma mensagem ainda.</div>';
    } catch (e) { console.error(e); }
  }

  // ── MENSAGENS ──
  let allMsgs = [];
  let currentFilter = 'all';

  async function loadMensagens() {
    try {
      allMsgs = await api('/api/admin/mensagens').then(r => r.json());
      filterMsgs(currentFilter);
    } catch (e) {}
  }

  function filterMsgs(filter) {
    currentFilter = filter;
    ['all','novas','lidas'].forEach(f => {
      const btn = document.getElementById('f-' + f);
      if (btn) { btn.style.color = f === filter ? '#e8e3da' : ''; btn.style.borderColor = f === filter ? '#333' : ''; }
    });
    if (filter === 'novas') renderMsgs(allMsgs.filter(m => !m.lida));
    else if (filter === 'lidas') renderMsgs(allMsgs.filter(m => m.lida));
    else renderMsgs(allMsgs);
  }

  function renderMsgs(msgs) {
    const el = document.getElementById('msgs-list');
    if (!msgs.length) {
      el.innerHTML = '<div style="padding:48px;text-align:center;color:#4a4540;font-size:13px"><i class="fas fa-inbox" style="font-size:28px;display:block;margin-bottom:10px;opacity:0.3"></i>Nenhuma mensagem recebida.</div>';
      return;
    }
    el.innerHTML = \`
      <table class="data-table">
        <thead><tr>
          <th>Remetente</th>
          <th>Tipo de Projeto</th>
          <th>Mensagem</th>
          <th>Estado</th>
          <th>Data</th>
          <th style="text-align:right">Ações</th>
        </tr></thead>
        <tbody>\${msgs.map(m => \`
          <tr>
            <td>
              <div style="font-weight:500">\${esc(m.nome)}</div>
              <div style="font-size:11px;color:#6b6560">\${esc(m.email)}</div>
              \${m.telefone ? '<div style="font-size:11px;color:#6b6560">'+esc(m.telefone)+'</div>' : ''}
            </td>
            <td style="color:#b8b0a6">\${esc(m.servico||'—')}</td>
            <td style="max-width:220px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#b8b0a6;font-size:12px">\${esc(m.mensagem)}</div></td>
            <td><span class="badge \${m.lida ? 'badge-read' : 'badge-new'}">\${m.lida ? 'Lida' : 'Nova'}</span></td>
            <td style="font-size:11px;color:#6b6560;white-space:nowrap">\${fmtDate(m.created_at)}</td>
            <td style="text-align:right;white-space:nowrap">
              <button onclick="viewMsg(\${m.id})" class="btn-secondary btn-sm" style="margin-right:4px"><i class="fas fa-eye"></i></button>
              \${!m.lida ? '<button onclick="markRead('+m.id+')" class="btn-secondary btn-sm" style="margin-right:4px" title="Marcar como lida"><i class="fas fa-check"></i></button>' : ''}
              <button onclick="deleteMensagem(\${m.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
            </td>
          </tr>\`).join('')}
        </tbody>
      </table>\`;
  }

  function viewMsg(id) {
    const m = allMsgs.find(x => x.id === id);
    if (!m) return;
    document.getElementById('msg-detail-content').innerHTML = \`
      <div class="msg-field"><div class="msg-field-label">Nome</div><div class="msg-field-value">\${esc(m.nome)}</div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
        <div class="msg-field" style="margin:0"><div class="msg-field-label">Email</div><a href="mailto:\${esc(m.email)}" style="color:#c4973f;font-size:14px">\${esc(m.email)}</a></div>
        <div class="msg-field" style="margin:0"><div class="msg-field-label">Telefone</div><a href="tel:\${esc(m.telefone||'')}" style="color:#c4973f;font-size:14px">\${esc(m.telefone||'—')}</a></div>
      </div>
      <div class="msg-field"><div class="msg-field-label">Tipo de Projeto</div><div class="msg-field-value">\${esc(m.servico||'—')}</div></div>
      <div class="msg-field"><div class="msg-field-label">Mensagem</div><div class="msg-body">\${esc(m.mensagem)}</div></div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px">
        <span class="badge \${m.lida ? 'badge-read' : 'badge-new'}">\${m.lida ? 'Lida' : 'Nova'}</span>
        <span style="font-size:11px;color:#6b6560">\${fmtDate(m.created_at)}</span>
      </div>\`;
    document.getElementById('msg-detail-actions').innerHTML = \`
      \${!m.lida ? '<button onclick="markRead('+m.id+');closeModal(\\'msgModal\\')" class="btn-primary"><i class="fas fa-check"></i> Marcar como Lida</button>' : ''}
      <a href="mailto:\${esc(m.email)}" class="btn-secondary"><i class="fas fa-reply"></i> Responder por Email</a>
      \${m.telefone ? '<a href="https://wa.me/'+m.telefone.replace(/[^0-9]/g,'')+'" target="_blank" class="btn-secondary"><i class="fab fa-whatsapp"></i> WhatsApp</a>' : ''}
    \`;
    openModal('msgModal');
    if (!m.lida) { markRead(m.id, false); }
  }

  async function markRead(id, reload = true) {
    await api('/api/admin/mensagens/' + id + '/lida', { method: 'PUT' });
    const m = allMsgs.find(x => x.id === id);
    if (m) m.lida = 1;
    if (reload) { toast('Marcada como lida!'); loadMensagens(); loadDashboard(); }
  }

  async function deleteMensagem(id) {
    if (!confirm('Eliminar esta mensagem?')) return;
    await api('/api/admin/mensagens/' + id, { method: 'DELETE' });
    toast('Mensagem eliminada.');
    closeModal('msgModal');
    loadMensagens();
    loadDashboard();
  }

  // ── PORTFOLIO ──
  async function loadPortfolio() {
    try {
      const items = await api('/api/admin/portfolio').then(r => r.json());
      const el = document.getElementById('portfolio-list');
      if (!items.length) {
        el.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:32px;color:#4a4540">Nenhum projeto. Crie o primeiro!</td></tr>';
        return;
      }
      el.innerHTML = items.map(p => \`
        <tr>
          <td>
            <div style="font-weight:500">\${esc(p.titulo)}</div>
            \${p.imagem_url ? '<div style="font-size:11px;color:#4a4540;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(p.imagem_url)+'</div>' : ''}
          </td>
          <td style="color:#b8b0a6">\${esc(p.categoria)}</td>
          <td style="font-size:12px;color:#6b6560">\${esc(p.localizacao||'—')}\${p.ano ? ' · '+p.ano : ''}</td>
          <td>\${p.destaque ? '<span class="badge badge-star"><i class="fas fa-star" style="font-size:9px;margin-right:3px"></i>Destaque</span>' : '<span style="color:#3a3530;font-size:12px">—</span>'}</td>
          <td><span class="badge \${p.ativo ? 'badge-on' : 'badge-off'}">\${p.ativo ? 'Ativo' : 'Oculto'}</span></td>
          <td style="text-align:right;white-space:nowrap">
            <button onclick="editPortfolio(\${p.id})" class="btn-secondary btn-sm" style="margin-right:4px"><i class="fas fa-pen"></i></button>
            <button onclick="deletePortfolio(\${p.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
          </td>
        </tr>\`).join('');
    } catch (e) {}
  }

  async function editPortfolio(id) {
    const items = await api('/api/admin/portfolio').then(r => r.json());
    const p = items.find(x => x.id == id);
    if (!p) return;
    document.getElementById('pm-id').value = p.id;
    document.getElementById('pm-titulo').value = p.titulo;
    document.getElementById('pm-categoria').value = p.categoria;
    document.getElementById('pm-ano').value = p.ano || '';
    document.getElementById('pm-localizacao').value = p.localizacao || '';
    document.getElementById('pm-descricao').value = p.descricao || '';
    document.getElementById('pm-imagem').value = p.imagem_url || '';
    document.getElementById('pm-destaque').checked = !!p.destaque;
    document.getElementById('pm-ativo').checked = !!p.ativo;
    document.getElementById('pm-ordem').value = p.ordem || 0;
    document.getElementById('pm-modal-title').textContent = 'Editar Projeto';
    openModal('portfolioModal');
  }

  function openPortfolioModal() {
    ['pm-id', 'pm-titulo', 'pm-localizacao', 'pm-descricao', 'pm-imagem'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('pm-ano').value = new Date().getFullYear();
    document.getElementById('pm-destaque').checked = false;
    document.getElementById('pm-ativo').checked = true;
    document.getElementById('pm-ordem').value = 0;
    document.getElementById('pm-categoria').value = 'Cozinha';
    document.getElementById('pm-modal-title').textContent = 'Novo Projeto';
    openModal('portfolioModal');
  }

  async function savePortfolio() {
    const id = document.getElementById('pm-id').value;
    const data = {
      titulo: document.getElementById('pm-titulo').value,
      categoria: document.getElementById('pm-categoria').value,
      localizacao: document.getElementById('pm-localizacao').value,
      ano: document.getElementById('pm-ano').value,
      descricao: document.getElementById('pm-descricao').value,
      imagem_url: document.getElementById('pm-imagem').value,
      destaque: document.getElementById('pm-destaque').checked,
      ativo: document.getElementById('pm-ativo').checked,
      ordem: parseInt(document.getElementById('pm-ordem').value) || 0
    };
    if (!data.titulo) { toast('Título obrigatório.', 'err'); return; }
    try {
      const res = await api(id ? '/api/admin/portfolio/' + id : '/api/admin/portfolio', {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(data)
      });
      const d = await res.json();
      if (d.ok) { toast('Projeto guardado!'); closeModal('portfolioModal'); loadPortfolio(); }
      else toast(d.erro || 'Erro.', 'err');
    } catch (e) { toast('Erro ao guardar.', 'err'); }
  }

  async function deletePortfolio(id) {
    if (!confirm('Eliminar este projeto?')) return;
    await api('/api/admin/portfolio/' + id, { method: 'DELETE' });
    toast('Projeto eliminado.');
    loadPortfolio();
  }

  // ── TESTEMUNHOS ──
  async function loadTestimonials() {
    try {
      const items = await api('/api/admin/testemunhos').then(r => r.json());
      const el = document.getElementById('test-list');
      if (!items.length) {
        el.innerHTML = '<div style="color:#4a4540;font-size:13px;padding:24px">Nenhum testemunho ainda.</div>';
        return;
      }
      el.innerHTML = items.map(t => \`
        <div style="background:#0f0f0f;border:1px solid #1e1e1e;padding:18px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
            <span style="color:#c4973f;letter-spacing:0.05em">\${'★'.repeat(t.estrelas || 5)}</span>
            <span class="badge \${t.ativo ? 'badge-on' : 'badge-off'}">\${t.ativo ? 'Ativo' : 'Oculto'}</span>
          </div>
          <p style="font-size:13px;color:#b8b0a6;font-style:italic;line-height:1.6;margin-bottom:14px">"\${esc(t.texto)}"</p>
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
            <div style="width:30px;height:30px;border-radius:50%;background:#c4973f;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:#000;flex-shrink:0">\${t.nome.charAt(0).toUpperCase()}</div>
            <div>
              <div style="font-size:13px;font-weight:500">\${esc(t.nome)}</div>
              <div style="font-size:11px;color:#6b6560">\${esc(t.local_servico || '')}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px">
            <button onclick="editTest(\${t.id})" class="btn-secondary btn-sm" style="flex:1;justify-content:center"><i class="fas fa-pen"></i> Editar</button>
            <button onclick="deleteTest(\${t.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
          </div>
        </div>\`).join('');
    } catch (e) {}
  }

  async function editTest(id) {
    const items = await api('/api/admin/testemunhos').then(r => r.json());
    const t = items.find(x => x.id == id);
    if (!t) return;
    document.getElementById('tm-id').value = t.id;
    document.getElementById('tm-nome').value = t.nome;
    document.getElementById('tm-local').value = t.local_servico || '';
    document.getElementById('tm-texto').value = t.texto;
    document.getElementById('tm-estrelas').value = t.estrelas || 5;
    document.getElementById('tm-ativo').checked = !!t.ativo;
    document.getElementById('tm-modal-title').textContent = 'Editar Testemunho';
    openModal('testModal');
  }

  function openTestModal() {
    ['tm-id', 'tm-nome', 'tm-local', 'tm-texto'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('tm-estrelas').value = '5';
    document.getElementById('tm-ativo').checked = true;
    document.getElementById('tm-modal-title').textContent = 'Novo Testemunho';
    openModal('testModal');
  }

  async function saveTestimony() {
    const id = document.getElementById('tm-id').value;
    const data = {
      nome: document.getElementById('tm-nome').value,
      local_servico: document.getElementById('tm-local').value,
      texto: document.getElementById('tm-texto').value,
      estrelas: parseInt(document.getElementById('tm-estrelas').value),
      ativo: document.getElementById('tm-ativo').checked
    };
    if (!data.nome || !data.texto) { toast('Nome e texto obrigatórios.', 'err'); return; }
    try {
      const res = await api(id ? '/api/admin/testemunhos/' + id : '/api/admin/testemunhos', {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(data)
      });
      const d = await res.json();
      if (d.ok) { toast('Testemunho guardado!'); closeModal('testModal'); loadTestimonials(); }
      else toast(d.erro || 'Erro.', 'err');
    } catch (e) { toast('Erro ao guardar.', 'err'); }
  }

  async function deleteTest(id) {
    if (!confirm('Eliminar este testemunho?')) return;
    await api('/api/admin/testemunhos/' + id, { method: 'DELETE' });
    toast('Testemunho eliminado.');
    loadTestimonials();
  }

  // ── CONFIGURAÇÕES ──
  async function loadConfigs() {
    try {
      const items = await api('/api/admin/config').then(r => r.json());
      items.forEach(cfg => {
        const el = document.getElementById('cfg-' + cfg.chave);
        if (el) el.value = cfg.valor;
      });
    } catch (e) {}
  }

  async function saveConfigs(keys) {
    try {
      await Promise.all(keys.map(k => {
        const el = document.getElementById('cfg-' + k);
        if (!el) return Promise.resolve();
        return api('/api/admin/config/' + k, { method: 'PUT', body: JSON.stringify({ valor: el.value }) });
      }));
      toast('Configurações guardadas!');
    } catch (e) { toast('Erro ao guardar.', 'err'); }
  }

  // saveConfigs com spinner no botão
  async function saveConfigsWithFeedback(btn, keys) {
    const origHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> A guardar...';
    try {
      await Promise.all(keys.map(k => {
        const el = document.getElementById('cfg-' + k);
        if (!el) return Promise.resolve();
        return api('/api/admin/config/' + k, { method: 'PUT', body: JSON.stringify({ valor: el.value }) });
      }));
      toast('Alterações guardadas com sucesso!');
    } catch (e) {
      toast('Erro ao guardar. Tente novamente.', 'err');
    } finally {
      btn.disabled = false;
      btn.innerHTML = origHTML;
    }
  }

  async function changePassword() {
    const nova = document.getElementById('nova-pass').value;
    const conf = document.getElementById('conf-pass').value;
    if (nova !== conf) { toast('As passwords não coincidem.', 'err'); return; }
    if (nova.length < 6) { toast('Mínimo 6 caracteres.', 'err'); return; }
    try {
      const res = await api('/api/admin/password', { method: 'PUT', body: JSON.stringify({ nova_password: nova }) });
      const d = await res.json();
      if (d.ok) {
        TOKEN = d.token;
        toast('Password alterada!');
        document.getElementById('nova-pass').value = '';
        document.getElementById('conf-pass').value = '';
      } else toast(d.erro || 'Erro.', 'err');
    } catch (e) { toast('Erro.', 'err'); }
  }

  // ── HELPERS ──
  function esc(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
  }

  function fmtDate(dt) {
    try { return new Date(dt).toLocaleDateString('pt-PT', { day:'2-digit', month:'2-digit', year:'numeric' }); }
    catch { return '—'; }
  }

  // ── GOTO HELPERS ──
  function goToMensagens() {
    const el = document.querySelector('[data-sec="mensagens"]');
    if (el) showSection(el, 'mensagens');
  }

  // ── INIT ──
  // Saudação é carregada mesmo sem login
  (function initGreeting() {
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite';
    const dayNames = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
    const monthNames = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    const greetEl = document.getElementById('d-greeting');
    const dtEl = document.getElementById('d-datetime');
    if (greetEl) greetEl.textContent = greet + ' \uD83D\uDC4B';
    if (dtEl) dtEl.textContent = dayNames[now.getDay()] + ', ' + now.getDate() + ' de ' + monthNames[now.getMonth()] + ' de ' + now.getFullYear();
  })();
</script>
</body>
</html>`
}
