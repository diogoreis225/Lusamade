import { Hono } from 'hono'
import { serveStatic } from 'hono/cloudflare-workers'
import { cors } from 'hono/cors'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

app.use('/static/*', serveStatic({ root: './' }))
app.use('/api/*', cors())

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
    #navbar { transition: all 0.4s ease; }
    #navbar.scrolled { background: rgba(8,8,8,0.97); backdrop-filter: blur(16px); border-bottom: 1px solid rgba(196,151,63,0.15); }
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
    .svc-img { width: 100%; height: 200px; object-fit: cover; transition: transform 0.6s ease; }
    .svc-card:hover .svc-img { transform: scale(1.05); }

    /* ——— PORTFOLIO ——— */
    .port-item { overflow: hidden; position: relative; cursor: pointer; }
    .port-item img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.7s ease; display: block; }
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
      src="https://sspark.genspark.ai/cfimages?u1=FlB2IMwkmJE0f07tU3sGA2JRqKPLr2Y5KOgci0d%2FqXeFJO3AgsIQet3kKMl68pLhbJjEbobNRO9U74oWec3MLQZmQ6BlEmR8vZksgFNYaBCx17jTjqsRKZYlB2wQt8JPNiXdaZW%2B%2BrlFodd6Jdp2j8daNDtJVY0PHoMtx1YBrS2IZqtlzVIUHv7lHpOueFpCyA99cw%3D%3D&u2=YFYVWrIxHQ1m4qXp&width=2560"
      alt="Cozinha por medida Lusamade"
      class="hero-img"
      id="hero-img"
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
        <div class="overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&q=80"
            alt="Cozinha por medida"
            class="svc-img"
            onerror="this.parentElement.style.background='#1a1a1a';this.style.display='none'"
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
        <div class="overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80"
            alt="Roupeiro personalizado"
            class="svc-img"
            onerror="this.parentElement.style.background='#1a1a1a';this.style.display='none'"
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
        <div class="overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&q=80"
            alt="Mobiliário à medida"
            class="svc-img"
            onerror="this.parentElement.style.background='#1a1a1a';this.style.display='none'"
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
        <div class="overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=600&q=80"
            alt="Projeto 3D planeamento"
            class="svc-img"
            onerror="this.parentElement.style.background='#1a1a1a';this.style.display='none'"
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
      <!-- Placeholders enquanto carrega -->
      <div class="port-item" style="height:360px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#141414,#1e1e1e);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px">
          <i class="fas fa-kitchen-set" style="color:rgba(196,151,63,0.3);font-size:32px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:12px;color:#3a3a3a;letter-spacing:0.1em;text-transform:uppercase">Cozinha Lisboa · 2024</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Cozinha</span><h3 class="font-serif text-xl text-lusa-cream font-medium mt-2">Cozinha Lisboa</h3><p class="font-sans text-xs text-lusa-warm mt-1">Lisboa · 2024</p></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
      <div class="port-item" style="height:360px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#111,#191919);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px">
          <i class="fas fa-door-open" style="color:rgba(196,151,63,0.3);font-size:32px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:12px;color:#3a3a3a;letter-spacing:0.1em;text-transform:uppercase">Roupeiro Porto · 2024</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Roupeiro</span><h3 class="font-serif text-xl text-lusa-cream font-medium mt-2">Closet Porto</h3><p class="font-sans text-xs text-lusa-warm mt-1">Porto · 2024</p></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
      <div class="port-item" style="height:360px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#131313,#1c1c1c);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px">
          <i class="fas fa-couch" style="color:rgba(196,151,63,0.3);font-size:32px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:12px;color:#3a3a3a;letter-spacing:0.1em;text-transform:uppercase">Sala Braga · 2024</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Mobiliário</span><h3 class="font-serif text-xl text-lusa-cream font-medium mt-2">Sala Braga</h3><p class="font-sans text-xs text-lusa-warm mt-1">Braga · 2024</p></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
      <div class="port-item" style="height:280px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#0e0e0e,#181818);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
          <i class="fas fa-bed" style="color:rgba(196,151,63,0.25);font-size:28px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:11px;color:#333;letter-spacing:0.1em;text-transform:uppercase">Quarto Cascais</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Quarto</span><h3 class="font-serif text-lg text-lusa-cream font-medium mt-2">Suite Cascais</h3></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
      <div class="port-item" style="height:280px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#101010,#1a1a1a);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
          <i class="fas fa-briefcase" style="color:rgba(196,151,63,0.25);font-size:28px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:11px;color:#333;letter-spacing:0.1em;text-transform:uppercase">Escritório Sintra</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Escritório</span><h3 class="font-serif text-lg text-lusa-cream font-medium mt-2">Home Office Sintra</h3></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
      <div class="port-item" style="height:280px">
        <div style="width:100%;height:100%;background:linear-gradient(135deg,#0f0f0f,#191919);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
          <i class="fas fa-sink" style="color:rgba(196,151,63,0.25);font-size:28px"></i>
          <span style="font-family:'Inter',sans-serif;font-size:11px;color:#333;letter-spacing:0.1em;text-transform:uppercase">Casa de Banho</span>
        </div>
        <div class="port-overlay">
          <div><span class="port-cat">Casa de Banho</span><h3 class="font-serif text-lg text-lusa-cream font-medium mt-2">Monocromo Faro</h3></div>
        </div>
        <div class="port-ver">Ver Projeto</div>
      </div>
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
            src="https://sspark.genspark.ai/cfimages?u1=YmY80PeXz1%2Bhasv%2FQPL%2BY%2BgAGk57KMY3LhAmeyWm0J0FI%2BnN9%2FfamLLEP7G6IPX7YgAJ%2FOVQpojabGguEVpkJvxLkCEDl3Ao53GvCrb2phxaPqnFaiIqpWQ%2BsLOvYhlE%2F5dwofT%2F2yKjBtSgWhGLMurLI%2FqbA41esepzxl90HxTeWW%2FtjQOChjTODAs7kKPBQAtjhqer2T1IA%2FmOhNEFjk7cMawc3x50bj8O12wyXGtqcmdcU%2Fw5iHzzx3TWcRfCJ4VjlrVxBAHj%2FeT%2BYG%2FeK%2B026RaxwY%2BXHtcfUDc%3D&u2=PrHF1ho1rwMXFMqu&width=2560"
            alt="Equipa Lusamade carpintaria"
            class="w-full aspect-[4/5] object-cover"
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

          <button type="submit" class="btn-gold w-full py-4 text-center" style="letter-spacing:0.15em">
            <span id="btnText">
              <i class="fas fa-paper-plane mr-2 text-xs"></i>
              Solicitar Orçamento
            </span>
          </button>

          <p class="font-sans text-xs text-lusa-muted text-center">
            <i class="fas fa-lock mr-1"></i> Os seus dados são confidenciais e nunca partilhados com terceiros.
          </p>

        </form>

        <div id="successMsg" class="hidden mt-6 p-8 border border-lusa-gold bg-lusa-gold/5 text-center">
          <div class="w-14 h-14 bg-lusa-gold/10 border border-lusa-gold/30 flex items-center justify-center mx-auto mb-4">
            <i class="fas fa-check text-lusa-gold text-lg"></i>
          </div>
          <h3 class="font-serif text-lusa-cream text-2xl font-medium mb-2">Mensagem enviada!</h3>
          <p class="font-sans text-sm text-lusa-warm">Entraremos em contacto em <strong class="text-lusa-cream">menos de 24 horas</strong>.</p>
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

  // ---- Load Portfolio ----
  async function loadPortfolio() {
    try {
      const res = await fetch('/api/portfolio');
      const items = await res.json();
      if (!items || !items.length) return; // keep placeholders

      const grid = document.getElementById('portfolio-grid');
      grid.innerHTML = items.map((item, i) => {
        const isLarge = item.destaque && i === 0;
        const img = item.imagem_url || '';
        const isVideo = img.endsWith('.mp4') || img.endsWith('.webm');
        const h = isLarge ? '420px' : '320px';
        const span = isLarge ? 'lg:col-span-2' : '';
        const media = isVideo
          ? \`<video src="\${img}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover"></video>\`
          : img
            ? \`<img src="\${img}" alt="\${item.titulo}" style="width:100%;height:100%;object-fit:cover;display:block;transition:transform 0.7s ease">\`
            : \`<div style="width:100%;height:100%;background:#141414;display:flex;align-items:center;justify-content:center"><i class="fas fa-image" style="color:#2a2a2a;font-size:32px"></i></div>\`;
        return \`
          <div class="port-item \${span}" style="height:\${h}">
            \${media}
            <div class="port-overlay">
              <div>
                <span class="port-cat">\${item.categoria || ''}</span>
                <h3 class="font-serif \${isLarge?'text-2xl':'text-xl'} text-lusa-cream font-medium mt-2">\${item.titulo}</h3>
                <p class="font-sans text-xs text-lusa-warm mt-1">\${[item.localizacao, item.ano].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <div class="port-ver">Ver Projeto</div>
          </div>\`;
      }).join('');

      // reattach hover scale on images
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
    const btn = document.getElementById('btnText');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2 text-xs"></i>A enviar...';

    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: document.getElementById('f-nome').value,
          email: document.getElementById('f-email').value,
          telefone: document.getElementById('f-telefone').value,
          servico: document.getElementById('f-servico').value,
          mensagem: document.getElementById('f-mensagem').value
        })
      });
      const data = await res.json();
      if (data.ok) {
        document.getElementById('contactForm').style.display = 'none';
        document.getElementById('successMsg').classList.remove('hidden');
        document.getElementById('errorMsg').classList.add('hidden');
      } else {
        throw new Error(data.erro || 'Erro desconhecido');
      }
    } catch(err) {
      btn.innerHTML = '<i class="fas fa-paper-plane mr-2 text-xs"></i>Solicitar Orçamento';
      document.getElementById('errorMsg').classList.remove('hidden');
    }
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
  <title>Admin · Lusamade</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <script>tailwind.config={theme:{extend:{colors:{'gold':'#b8965a','gold-light':'#d4b07a','dark':'#0a0a0a','charcoal':'#1a1a1a','panel':'#111111','border':'#2d2d2d','muted':'#888'}}}}</script>
  <style>
    body { font-family: 'Inter', sans-serif; background: #0d0d0d; color: #e5e5e5; }
    .sidebar { background: #111; border-right: 1px solid #2d2d2d; min-height: 100vh; width: 240px; flex-shrink: 0; }
    .nav-item { padding: 10px 16px; border-radius: 6px; cursor: pointer; transition: all 0.2s; display:flex; align-items:center; gap:10px; font-size:14px; color:#888; }
    .nav-item:hover { background: #1a1a1a; color: #e5e5e5; }
    .nav-item.active { background: rgba(184,150,90,0.15); color: #b8965a; }
    .nav-item .icon { width:18px; text-align:center; }
    .card { background: #1a1a1a; border: 1px solid #2d2d2d; border-radius: 8px; }
    .input { background: #111; border: 1px solid #2d2d2d; color: #e5e5e5; border-radius:6px; padding: 8px 12px; width:100%; font-size:14px; transition: border-color 0.2s; }
    .input:focus { outline:none; border-color: #b8965a; }
    .input::placeholder { color: #555; }
    .btn-gold { background: #b8965a; color: #000; border-radius:6px; padding: 8px 16px; font-size:13px; font-weight:600; cursor:pointer; transition:all 0.2s; border:none; }
    .btn-gold:hover { background: #d4b07a; }
    .btn-outline { background:transparent; border: 1px solid #b8965a; color:#b8965a; border-radius:6px; padding:7px 14px; font-size:13px; cursor:pointer; transition:all 0.2s; }
    .btn-outline:hover { background:#b8965a; color:#000; }
    .btn-danger { background:transparent; border:1px solid #7f1d1d; color:#f87171; border-radius:6px; padding:6px 12px; font-size:12px; cursor:pointer; transition:all 0.2s; }
    .btn-danger:hover { background:#7f1d1d; color:#fff; }
    .btn-sm { padding:5px 10px; font-size:12px; }
    .badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:500; }
    .badge-new { background:rgba(184,150,90,0.15); color:#b8965a; }
    .badge-read { background:#1f2937; color:#6b7280; }
    .badge-active { background:rgba(34,197,94,0.1); color:#4ade80; }
    .badge-inactive { background:#1f2937; color:#6b7280; }
    .section { display:none; }
    .section.active { display:block; }
    .modal { display:none; position:fixed; inset:0; background:rgba(0,0,0,0.8); z-index:100; align-items:center; justify-content:center; }
    .modal.open { display:flex; }
    .modal-box { background:#1a1a1a; border:1px solid #2d2d2d; border-radius:10px; padding:24px; width:100%; max-width:500px; max-height:90vh; overflow-y:auto; }
    .star { color: #b8965a; }
    .stat-card { background:#1a1a1a; border:1px solid #2d2d2d; border-radius:8px; padding:20px; }
    .table-row { border-bottom:1px solid #2d2d2d; transition:background 0.2s; }
    .table-row:hover { background:#1f1f1f; }
    .tab-btn { padding:8px 16px; font-size:13px; border-bottom:2px solid transparent; color:#888; cursor:pointer; transition:all 0.2s; }
    .tab-btn.active { border-bottom-color:#b8965a; color:#b8965a; }
    select.input option { background:#1a1a1a; }
    .toast { position:fixed; bottom:24px; right:24px; background:#1a1a1a; border:1px solid #2d2d2d; border-radius:8px; padding:12px 20px; font-size:13px; z-index:200; transition:all 0.3s; transform:translateY(10px); opacity:0; }
    .toast.show { transform:translateY(0); opacity:1; }
    .toast.success { border-color:#166534; color:#4ade80; }
    .toast.error { border-color:#7f1d1d; color:#f87171; }
  </style>
</head>
<body>

<!-- LOGIN -->
<div id="loginScreen" class="min-h-screen flex items-center justify-center">
  <div class="card p-10 w-full max-w-sm">
    <div style="font-family:'Georgia',serif;letter-spacing:0.15em" class="text-2xl text-center mb-2">LM <span style="color:#b8965a">LUSAMADE</span></div>
    <p class="text-center text-muted text-sm mb-8">Painel de Administração</p>
    <div class="space-y-4">
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Utilizador</label><input id="l-user" type="text" placeholder="admin" class="input" value="admin"></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Password</label><input id="l-pass" type="password" placeholder="••••••••" class="input" onkeydown="if(event.key==='Enter')doLogin()"></div>
      <div id="l-error" class="hidden text-red-400 text-sm text-center"></div>
      <button onclick="doLogin()" class="btn-gold w-full py-3 mt-2">Entrar</button>
    </div>
  </div>
</div>

<!-- PAINEL -->
<div id="adminPanel" class="hidden flex min-h-screen">

  <!-- Sidebar -->
  <div class="sidebar flex flex-col p-4">
    <div style="font-family:'Georgia',serif;letter-spacing:0.1em" class="text-lg px-2 py-4 mb-6">LM <span style="color:#b8965a">ADMIN</span></div>
    <nav class="flex-1 space-y-1">
      <div class="nav-item active" onclick="showSection('dashboard')"><i class="fas fa-chart-line icon"></i> Dashboard</div>
      <div class="nav-item" onclick="showSection('mensagens')"><i class="fas fa-envelope icon"></i> Mensagens <span id="badge-mensagens" class="ml-auto badge badge-new hidden">0</span></div>
      <div class="nav-item" onclick="showSection('portfolio')"><i class="fas fa-images icon"></i> Portfolio</div>
      <div class="nav-item" onclick="showSection('testemunhos')"><i class="fas fa-star icon"></i> Testemunhos</div>
      <div class="nav-item" onclick="showSection('configuracoes')"><i class="fas fa-cog icon"></i> Configurações</div>
    </nav>
    <div class="mt-auto pt-4 border-t border-border">
      <a href="/" target="_blank" class="nav-item block"><i class="fas fa-external-link-alt icon"></i> Ver Site</a>
      <div class="nav-item" onclick="doLogout()"><i class="fas fa-sign-out-alt icon"></i> Sair</div>
    </div>
  </div>

  <!-- Conteúdo -->
  <div class="flex-1 overflow-auto">
    <div class="p-8">

      <!-- DASHBOARD -->
      <div id="sec-dashboard" class="section active">
        <h1 class="text-2xl font-semibold mb-2">Dashboard</h1>
        <p class="text-muted text-sm mb-8">Bem-vindo ao painel da Lusamade.</p>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div class="stat-card"><div class="text-muted text-xs uppercase tracking-widest mb-1">Mensagens</div><div id="d-mensagens" class="text-3xl font-semibold" style="color:#b8965a">—</div><div class="text-xs text-muted mt-1" id="d-mensagens-novas"></div></div>
          <div class="stat-card"><div class="text-muted text-xs uppercase tracking-widest mb-1">Portfolio</div><div id="d-portfolio" class="text-3xl font-semibold" style="color:#b8965a">—</div><div class="text-xs text-muted mt-1">projetos ativos</div></div>
          <div class="stat-card"><div class="text-muted text-xs uppercase tracking-widest mb-1">Testemunhos</div><div id="d-testemunhos" class="text-3xl font-semibold" style="color:#b8965a">—</div><div class="text-xs text-muted mt-1">ativos no site</div></div>
          <div class="stat-card"><div class="text-muted text-xs uppercase tracking-widest mb-1">Estado</div><div class="text-xl font-semibold text-green-400 mt-1"><i class="fas fa-circle text-xs mr-1"></i>Online</div><div class="text-xs text-muted mt-1">Site ativo</div></div>
        </div>
        <div class="card p-6">
          <h2 class="font-semibold mb-4 text-sm uppercase tracking-widest text-muted">Últimas Mensagens</h2>
          <div id="d-recent-msgs">A carregar...</div>
        </div>
      </div>

      <!-- MENSAGENS -->
      <div id="sec-mensagens" class="section">
        <div class="flex items-center justify-between mb-8">
          <div><h1 class="text-2xl font-semibold mb-1">Mensagens</h1><p class="text-muted text-sm">Pedidos de orçamento e contactos recebidos.</p></div>
        </div>
        <div class="card overflow-hidden">
          <div id="msgs-list">A carregar...</div>
        </div>
      </div>

      <!-- PORTFOLIO -->
      <div id="sec-portfolio" class="section">
        <div class="flex items-center justify-between mb-8">
          <div><h1 class="text-2xl font-semibold mb-1">Portfolio</h1><p class="text-muted text-sm">Gerir projetos apresentados no site.</p></div>
          <button onclick="openPortfolioModal()" class="btn-gold"><i class="fas fa-plus mr-2"></i>Novo Projeto</button>
        </div>
        <div class="card overflow-hidden">
          <table class="w-full text-sm">
            <thead><tr class="border-b border-border text-muted text-xs uppercase tracking-widest">
              <th class="text-left p-4">Projeto</th>
              <th class="text-left p-4 hidden md:table-cell">Categoria</th>
              <th class="text-left p-4 hidden md:table-cell">Local · Ano</th>
              <th class="text-left p-4">Destaque</th>
              <th class="text-left p-4">Estado</th>
              <th class="text-right p-4">Ações</th>
            </tr></thead>
            <tbody id="portfolio-list"><tr><td colspan="6" class="p-8 text-center text-muted">A carregar...</td></tr></tbody>
          </table>
        </div>
      </div>

      <!-- TESTEMUNHOS -->
      <div id="sec-testemunhos" class="section">
        <div class="flex items-center justify-between mb-8">
          <div><h1 class="text-2xl font-semibold mb-1">Testemunhos</h1><p class="text-muted text-sm">Gerir avaliações e testemunhos de clientes.</p></div>
          <button onclick="openTestModal()" class="btn-gold"><i class="fas fa-plus mr-2"></i>Novo Testemunho</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="test-list">
          <div class="col-span-full text-center text-muted p-8">A carregar...</div>
        </div>
      </div>

      <!-- CONFIGURAÇÕES -->
      <div id="sec-configuracoes" class="section">
        <h1 class="text-2xl font-semibold mb-2">Configurações</h1>
        <p class="text-muted text-sm mb-8">Dados de contacto e textos do site.</p>

        <div class="flex border-b border-border mb-6 gap-0">
          <button class="tab-btn active" onclick="showTab('tab-contactos', this)">Contactos</button>
          <button class="tab-btn" onclick="showTab('tab-textos', this)">Textos</button>
          <button class="tab-btn" onclick="showTab('tab-password', this)">Password</button>
        </div>

        <!-- Tab Contactos -->
        <div id="tab-contactos" class="card p-6 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Telefone</label><input id="cfg-telefone" class="input" placeholder="+351 9XX XXX XXX"></div>
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Email</label><input id="cfg-email" class="input" placeholder="geral@lusamade.pt"></div>
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Instagram (só username)</label><input id="cfg-instagram" class="input" placeholder="lusamade.interiores"></div>
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">WhatsApp (número sem +)</label><input id="cfg-whatsapp" class="input" placeholder="351910000000"></div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Nº Projetos (estatística)</label><input id="cfg-stat_projetos" class="input" placeholder="100+"></div>
            <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Anos de Experiência</label><input id="cfg-stat_anos" class="input" placeholder="5+"></div>
          </div>
          <button onclick="saveConfigs(['telefone','email','instagram','whatsapp','stat_projetos','stat_anos'])" class="btn-gold">Guardar Alterações</button>
        </div>

        <!-- Tab Textos -->
        <div id="tab-textos" class="hidden card p-6 space-y-4">
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Título Hero</label><input id="cfg-hero_titulo" class="input" placeholder="Transformamos espaços em experiências únicas"></div>
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Subtítulo Hero</label><textarea id="cfg-hero_subtitulo" rows="3" class="input resize-none"></textarea></div>
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Sobre Nós — Parágrafo 1</label><textarea id="cfg-sobre_texto1" rows="3" class="input resize-none"></textarea></div>
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Sobre Nós — Parágrafo 2</label><textarea id="cfg-sobre_texto2" rows="3" class="input resize-none"></textarea></div>
          <button onclick="saveConfigs(['hero_titulo','hero_subtitulo','sobre_texto1','sobre_texto2'])" class="btn-gold">Guardar Textos</button>
        </div>

        <!-- Tab Password -->
        <div id="tab-password" class="hidden card p-6 max-w-sm space-y-4">
          <p class="text-muted text-sm">Altere a sua password de acesso ao painel.</p>
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Nova Password</label><input id="nova-pass" type="password" class="input" placeholder="Mínimo 6 caracteres"></div>
          <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Confirmar Password</label><input id="conf-pass" type="password" class="input" placeholder="Repetir password"></div>
          <button onclick="changePassword()" class="btn-gold">Alterar Password</button>
        </div>
      </div>

    </div>
  </div>
</div>

<!-- MODAL PORTFOLIO -->
<div class="modal" id="portfolioModal">
  <div class="modal-box">
    <div class="flex items-center justify-between mb-6">
      <h2 class="font-semibold" id="portfolio-modal-title">Novo Projeto</h2>
      <button onclick="closeModal('portfolioModal')" class="text-muted hover:text-white"><i class="fas fa-times"></i></button>
    </div>
    <input type="hidden" id="pm-id">
    <div class="space-y-4">
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Título *</label><input id="pm-titulo" class="input" placeholder="Ex: Cozinha em Madeira de Carvalho"></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Categoria *</label>
          <select id="pm-categoria" class="input">
            <option value="Cozinha">Cozinha</option>
            <option value="Sala">Sala</option>
            <option value="Quarto">Quarto</option>
            <option value="Closet">Closet</option>
            <option value="Casa de Banho">Casa de Banho</option>
            <option value="Escritório">Escritório</option>
            <option value="Outro">Outro</option>
          </select>
        </div>
        <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Ano</label><input id="pm-ano" class="input" placeholder="2024"></div>
      </div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Localização</label><input id="pm-localizacao" class="input" placeholder="Ex: Lisboa"></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Descrição</label><textarea id="pm-descricao" rows="3" class="input resize-none" placeholder="Breve descrição do projeto..."></textarea></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">URL da Imagem / Vídeo</label><input id="pm-imagem" class="input" placeholder="/static/portfolio/foto.jpg ou link externo"></div>
      <div class="text-xs text-muted bg-black/20 rounded p-3"><i class="fas fa-info-circle mr-1"></i> Para imagens locais, coloca o ficheiro em <code>public/static/portfolio/</code> e usa o caminho <code>/static/portfolio/nome.jpg</code>. Para vídeos usa <code>/static/videos/nome.mp4</code>.</div>
      <div class="flex items-center gap-4">
        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pm-destaque" class="accent-gold"><span class="text-sm">Projeto em Destaque</span></label>
        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="pm-ativo" class="accent-gold" checked><span class="text-sm">Ativo no Site</span></label>
      </div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Ordem de Apresentação</label><input id="pm-ordem" type="number" class="input" placeholder="1" min="0"></div>
    </div>
    <div class="flex gap-3 mt-6">
      <button onclick="savePortfolio()" class="btn-gold flex-1">Guardar</button>
      <button onclick="closeModal('portfolioModal')" class="btn-outline">Cancelar</button>
    </div>
  </div>
</div>

<!-- MODAL TESTEMUNHO -->
<div class="modal" id="testModal">
  <div class="modal-box">
    <div class="flex items-center justify-between mb-6">
      <h2 class="font-semibold" id="test-modal-title">Novo Testemunho</h2>
      <button onclick="closeModal('testModal')" class="text-muted hover:text-white"><i class="fas fa-times"></i></button>
    </div>
    <input type="hidden" id="tm-id">
    <div class="space-y-4">
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Nome do Cliente *</label><input id="tm-nome" class="input" placeholder="Ex: Ana Ferreira"></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Local · Serviço</label><input id="tm-local" class="input" placeholder="Ex: Lisboa · Cozinha"></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Testemunho *</label><textarea id="tm-texto" rows="4" class="input resize-none" placeholder="O que o cliente disse..."></textarea></div>
      <div><label class="text-xs text-muted uppercase tracking-widest mb-1 block">Estrelas</label>
        <select id="tm-estrelas" class="input">
          <option value="5">⭐⭐⭐⭐⭐ (5)</option>
          <option value="4">⭐⭐⭐⭐ (4)</option>
          <option value="3">⭐⭐⭐ (3)</option>
        </select>
      </div>
      <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="tm-ativo" class="accent-gold" checked><span class="text-sm">Ativo no Site</span></label>
    </div>
    <div class="flex gap-3 mt-6">
      <button onclick="saveTestimony()" class="btn-gold flex-1">Guardar</button>
      <button onclick="closeModal('testModal')" class="btn-outline">Cancelar</button>
    </div>
  </div>
</div>

<!-- TOAST -->
<div id="toast" class="toast"></div>

<script>
  let TOKEN = '';

  // ---- Auth ----
  async function doLogin() {
    const u = document.getElementById('l-user').value;
    const p = document.getElementById('l-pass').value;
    try {
      const res = await fetch('/api/admin/login', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({username:u, password:p})
      });
      const d = await res.json();
      if (d.ok) {
        TOKEN = d.token;
        document.getElementById('loginScreen').classList.add('hidden');
        document.getElementById('adminPanel').classList.remove('hidden');
        loadAll();
      } else {
        document.getElementById('l-error').textContent = 'Credenciais incorretas.';
        document.getElementById('l-error').classList.remove('hidden');
      }
    } catch(e) {
      document.getElementById('l-error').textContent = 'Erro de ligação.';
      document.getElementById('l-error').classList.remove('hidden');
    }
  }

  function doLogout() {
    TOKEN = '';
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('adminPanel').classList.add('hidden');
  }

  function api(url, opts={}) {
    return fetch(url, { ...opts, headers: { 'Authorization': 'Bearer '+TOKEN, 'Content-Type':'application/json', ...(opts.headers||{}) } });
  }

  // ---- Navegação ----
  function showSection(id) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('sec-'+id).classList.add('active');
    event.currentTarget.classList.add('active');
    if (id==='mensagens') loadMensagens();
    if (id==='portfolio') loadPortfolio();
    if (id==='testemunhos') loadTestimonials();
    if (id==='configuracoes') loadConfigs();
    if (id==='dashboard') loadDashboard();
  }

  function showTab(id, btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    ['tab-contactos','tab-textos','tab-password'].forEach(t => {
      const el = document.getElementById(t);
      if (el) el.classList.add('hidden');
    });
    btn.classList.add('active');
    document.getElementById(id).classList.remove('hidden');
  }

  // ---- Toast ----
  function toast(msg, type='success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show ' + type;
    setTimeout(() => { t.className = 'toast'; }, 3000);
  }

  // ---- Dashboard ----
  async function loadDashboard() {
    try {
      const [msgs, port, test] = await Promise.all([
        api('/api/admin/mensagens').then(r=>r.json()),
        api('/api/admin/portfolio').then(r=>r.json()),
        api('/api/admin/testemunhos').then(r=>r.json())
      ]);
      const novas = msgs.filter(m=>!m.lida).length;
      document.getElementById('d-mensagens').textContent = msgs.length;
      document.getElementById('d-mensagens-novas').textContent = novas + ' não lida' + (novas!==1?'s':'');
      document.getElementById('d-portfolio').textContent = port.filter(p=>p.ativo).length;
      document.getElementById('d-testemunhos').textContent = test.filter(t=>t.ativo).length;

      const recent = msgs.slice(0,5);
      document.getElementById('d-recent-msgs').innerHTML = recent.length ? recent.map(m => \`
        <div class="table-row flex items-center gap-4 p-3 rounded text-sm">
          <div class="flex-1"><span class="font-medium">\${m.nome}</span> <span class="text-muted text-xs">\${m.email}</span></div>
          <div class="text-muted text-xs hidden md:block">\${m.servico || 'Geral'}</div>
          <div class="\${m.lida?'badge badge-read':'badge badge-new'}">\${m.lida?'Lida':'Nova'}</div>
          <div class="text-muted text-xs">\${new Date(m.created_at).toLocaleDateString('pt-PT')}</div>
        </div>\`).join('')
        : '<p class="text-muted text-sm">Nenhuma mensagem ainda.</p>';

      if (novas > 0) {
        document.getElementById('badge-mensagens').textContent = novas;
        document.getElementById('badge-mensagens').classList.remove('hidden');
      }
    } catch(e) {}
  }

  // ---- Mensagens ----
  async function loadMensagens() {
    try {
      const msgs = await api('/api/admin/mensagens').then(r=>r.json());
      const el = document.getElementById('msgs-list');
      if (!msgs.length) { el.innerHTML='<p class="p-8 text-center text-muted text-sm">Nenhuma mensagem recebida.</p>'; return; }
      el.innerHTML = \`<table class="w-full text-sm">
        <thead><tr class="border-b border-border text-muted text-xs uppercase tracking-widest">
          <th class="text-left p-4">Remetente</th>
          <th class="text-left p-4 hidden md:table-cell">Serviço</th>
          <th class="text-left p-4 hidden lg:table-cell">Mensagem</th>
          <th class="text-left p-4">Estado</th>
          <th class="text-left p-4 hidden md:table-cell">Data</th>
          <th class="text-right p-4">Ações</th>
        </tr></thead>
        <tbody>\${msgs.map(m=>\`
          <tr class="table-row">
            <td class="p-4"><div class="font-medium">\${m.nome}</div><div class="text-muted text-xs">\${m.email}</div>\${m.telefone?'<div class="text-muted text-xs">'+m.telefone+'</div>':''}</td>
            <td class="p-4 text-muted hidden md:table-cell">\${m.servico||'—'}</td>
            <td class="p-4 text-muted hidden lg:table-cell" style="max-width:200px"><div class="truncate">\${m.mensagem}</div></td>
            <td class="p-4"><span class="\${m.lida?'badge badge-read':'badge badge-new'}">\${m.lida?'Lida':'Nova'}</span></td>
            <td class="p-4 text-muted text-xs hidden md:table-cell">\${new Date(m.created_at).toLocaleDateString('pt-PT')}</td>
            <td class="p-4 text-right space-x-2">
              \${!m.lida?'<button onclick="markRead('+m.id+')" class="btn-outline btn-sm"><i class="fas fa-check"></i></button>':''}
              <button onclick="showMsg(\`\${m.nome}\`,\`\${m.email}\`,\`\${m.telefone||''}\`,\`\${m.servico||''}\`,\`\${m.mensagem}\`)" class="btn-outline btn-sm"><i class="fas fa-eye"></i></button>
              <button onclick="deleteMensagem(\${m.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
            </td>
          </tr>\`).join('')}
        </tbody></table>\`;
    } catch(e) {}
  }

  function showMsg(nome,email,tel,serv,msg) {
    alert(\`De: \${nome} (\${email})\nTelefone: \${tel||'—'}\nServiço: \${serv||'—'}\n\nMensagem:\n\${msg}\`);
  }

  async function markRead(id) {
    await api('/api/admin/mensagens/'+id+'/lida',{method:'PUT'});
    toast('Marcada como lida!');
    loadMensagens();
    loadDashboard();
  }

  async function deleteMensagem(id) {
    if (!confirm('Eliminar esta mensagem?')) return;
    await api('/api/admin/mensagens/'+id,{method:'DELETE'});
    toast('Mensagem eliminada.');
    loadMensagens();
    loadDashboard();
  }

  // ---- Portfolio ----
  async function loadPortfolio() {
    try {
      const items = await api('/api/admin/portfolio').then(r=>r.json());
      const el = document.getElementById('portfolio-list');
      if (!items.length) { el.innerHTML='<tr><td colspan="6" class="p-8 text-center text-muted text-sm">Nenhum projeto. Adicione o primeiro!</td></tr>'; return; }
      el.innerHTML = items.map(p=>\`
        <tr class="table-row">
          <td class="p-4"><div class="font-medium">\${p.titulo}</div><div class="text-muted text-xs truncate" style="max-width:200px">\${p.imagem_url||'Sem imagem'}</div></td>
          <td class="p-4 text-muted hidden md:table-cell">\${p.categoria}</td>
          <td class="p-4 text-muted text-xs hidden md:table-cell">\${p.localizacao||'—'}\${p.ano?' · '+p.ano:''}</td>
          <td class="p-4">\${p.destaque?'<span class="badge badge-new"><i class="fas fa-star mr-1 text-[10px]"></i>Destaque</span>':'<span class="text-muted text-xs">—</span>'}</td>
          <td class="p-4"><span class="\${p.ativo?'badge badge-active':'badge badge-inactive'}">\${p.ativo?'Ativo':'Oculto'}</span></td>
          <td class="p-4 text-right space-x-2">
            <button onclick="editPortfolio(\${p.id})" class="btn-outline btn-sm"><i class="fas fa-edit"></i></button>
            <button onclick="deletePortfolio(\${p.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
          </td>
        </tr>\`).join('');
    } catch(e) {}
  }

  let portfolioData = [];
  async function editPortfolio(id) {
    const items = await api('/api/admin/portfolio').then(r=>r.json());
    const p = items.find(x=>x.id==id);
    if (!p) return;
    document.getElementById('pm-id').value = p.id;
    document.getElementById('pm-titulo').value = p.titulo;
    document.getElementById('pm-categoria').value = p.categoria;
    document.getElementById('pm-ano').value = p.ano||'';
    document.getElementById('pm-localizacao').value = p.localizacao||'';
    document.getElementById('pm-descricao').value = p.descricao||'';
    document.getElementById('pm-imagem').value = p.imagem_url||'';
    document.getElementById('pm-destaque').checked = !!p.destaque;
    document.getElementById('pm-ativo').checked = !!p.ativo;
    document.getElementById('pm-ordem').value = p.ordem||0;
    document.getElementById('portfolio-modal-title').textContent = 'Editar Projeto';
    openModal('portfolioModal');
  }

  function openPortfolioModal() {
    ['pm-id','pm-titulo','pm-localizacao','pm-descricao','pm-imagem'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('pm-ano').value = new Date().getFullYear();
    document.getElementById('pm-destaque').checked = false;
    document.getElementById('pm-ativo').checked = true;
    document.getElementById('pm-ordem').value = 0;
    document.getElementById('pm-categoria').value = 'Cozinha';
    document.getElementById('portfolio-modal-title').textContent = 'Novo Projeto';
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
      ordem: parseInt(document.getElementById('pm-ordem').value)||0
    };
    if (!data.titulo) { toast('Título obrigatório.','error'); return; }
    try {
      const url = id ? '/api/admin/portfolio/'+id : '/api/admin/portfolio';
      const method = id ? 'PUT' : 'POST';
      const res = await api(url,{method,body:JSON.stringify(data)});
      const d = await res.json();
      if (d.ok) { toast('Projeto guardado!'); closeModal('portfolioModal'); loadPortfolio(); }
      else toast(d.erro||'Erro.','error');
    } catch(e) { toast('Erro ao guardar.','error'); }
  }

  async function deletePortfolio(id) {
    if (!confirm('Eliminar este projeto do portfolio?')) return;
    await api('/api/admin/portfolio/'+id,{method:'DELETE'});
    toast('Projeto eliminado.');
    loadPortfolio();
  }

  // ---- Testemunhos ----
  async function loadTestimonials() {
    try {
      const items = await api('/api/admin/testemunhos').then(r=>r.json());
      const el = document.getElementById('test-list');
      if (!items.length) { el.innerHTML='<div class="col-span-full text-center text-muted text-sm p-8">Nenhum testemunho. Adicione o primeiro!</div>'; return; }
      el.innerHTML = items.map(t=>\`
        <div class="card p-5">
          <div class="flex justify-between items-start mb-3">
            <span class="text-yellow-400 text-sm">\${'★'.repeat(t.estrelas||5)}</span>
            <span class="\${t.ativo?'badge badge-active':'badge badge-inactive'}">\${t.ativo?'Ativo':'Oculto'}</span>
          </div>
          <p class="text-sm text-muted italic leading-relaxed mb-4">"\${t.texto}"</p>
          <div class="flex items-center gap-2 mb-4">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold" style="background:#b8965a;color:#000">\${t.nome.charAt(0)}</div>
            <div><div class="text-sm font-medium">\${t.nome}</div><div class="text-xs text-muted">\${t.local_servico||''}</div></div>
          </div>
          <div class="flex gap-2">
            <button onclick="editTest(\${t.id})" class="btn-outline btn-sm flex-1"><i class="fas fa-edit mr-1"></i>Editar</button>
            <button onclick="deleteTest(\${t.id})" class="btn-danger btn-sm"><i class="fas fa-trash"></i></button>
          </div>
        </div>\`).join('');
    } catch(e) {}
  }

  async function editTest(id) {
    const items = await api('/api/admin/testemunhos').then(r=>r.json());
    const t = items.find(x=>x.id==id);
    if (!t) return;
    document.getElementById('tm-id').value = t.id;
    document.getElementById('tm-nome').value = t.nome;
    document.getElementById('tm-local').value = t.local_servico||'';
    document.getElementById('tm-texto').value = t.texto;
    document.getElementById('tm-estrelas').value = t.estrelas||5;
    document.getElementById('tm-ativo').checked = !!t.ativo;
    document.getElementById('test-modal-title').textContent = 'Editar Testemunho';
    openModal('testModal');
  }

  function openTestModal() {
    ['tm-id','tm-nome','tm-local','tm-texto'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('tm-estrelas').value = '5';
    document.getElementById('tm-ativo').checked = true;
    document.getElementById('test-modal-title').textContent = 'Novo Testemunho';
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
    if (!data.nome||!data.texto) { toast('Nome e texto obrigatórios.','error'); return; }
    try {
      const url = id?'/api/admin/testemunhos/'+id:'/api/admin/testemunhos';
      const method = id?'PUT':'POST';
      const res = await api(url,{method,body:JSON.stringify(data)});
      const d = await res.json();
      if (d.ok) { toast('Testemunho guardado!'); closeModal('testModal'); loadTestimonials(); }
      else toast(d.erro||'Erro.','error');
    } catch(e) { toast('Erro ao guardar.','error'); }
  }

  async function deleteTest(id) {
    if (!confirm('Eliminar este testemunho?')) return;
    await api('/api/admin/testemunhos/'+id,{method:'DELETE'});
    toast('Testemunho eliminado.');
    loadTestimonials();
  }

  // ---- Configurações ----
  async function loadConfigs() {
    try {
      const items = await api('/api/admin/config').then(r=>r.json());
      items.forEach(cfg => {
        const el = document.getElementById('cfg-'+cfg.chave);
        if (el) el.value = cfg.valor;
      });
    } catch(e) {}
  }

  async function saveConfigs(keys) {
    try {
      await Promise.all(keys.map(k => {
        const el = document.getElementById('cfg-'+k);
        if (!el) return;
        return api('/api/admin/config/'+k,{method:'PUT',body:JSON.stringify({valor:el.value})});
      }));
      toast('Configurações guardadas!');
    } catch(e) { toast('Erro ao guardar.','error'); }
  }

  async function changePassword() {
    const nova = document.getElementById('nova-pass').value;
    const conf = document.getElementById('conf-pass').value;
    if (nova !== conf) { toast('As passwords não coincidem.','error'); return; }
    if (nova.length < 6) { toast('Mínimo 6 caracteres.','error'); return; }
    try {
      const res = await api('/api/admin/password',{method:'PUT',body:JSON.stringify({nova_password:nova})});
      const d = await res.json();
      if (d.ok) { TOKEN = d.token; toast('Password alterada com sucesso!'); document.getElementById('nova-pass').value=''; document.getElementById('conf-pass').value=''; }
      else toast(d.erro||'Erro.','error');
    } catch(e) { toast('Erro.','error'); }
  }

  // ---- Modais ----
  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  // ---- Iniciar ----
  async function loadAll() { await loadDashboard(); }
</script>
</body>
</html>`
}
