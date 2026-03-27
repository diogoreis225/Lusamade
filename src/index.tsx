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
  <title>Lusamade · Carpintaria & Interiores</title>
  <meta name="description" content="Carpintaria, Interiores, Planeamento de Obra e Projetos 3D. Transformamos espaços em experiências únicas em todo Portugal.">
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            'lusa-dark': '#0a0a0a',
            'lusa-black': '#111111',
            'lusa-charcoal': '#1a1a1a',
            'lusa-gray': '#2d2d2d',
            'lusa-gold': '#b8965a',
            'lusa-gold-light': '#d4b07a',
            'lusa-cream': '#f5f0e8',
            'lusa-beige': '#e8e0d0',
            'lusa-warm': '#c8bba5',
          },
          fontFamily: {
            'serif': ['Cormorant Garamond', 'serif'],
            'sans': ['Inter', 'sans-serif'],
          }
        }
      }
    }
  </script>
  <style>
    html { scroll-behavior: smooth; }
    body { background-color: #0a0a0a; color: #f5f0e8; }
    .nav-link { position: relative; transition: color 0.3s ease; }
    .nav-link::after { content: ''; position: absolute; bottom: -2px; left: 0; width: 0; height: 1px; background-color: #b8965a; transition: width 0.3s ease; }
    .nav-link:hover::after { width: 100%; }
    .nav-link:hover { color: #b8965a; }
    .hero-overlay { background: linear-gradient(to bottom, rgba(10,10,10,0.4) 0%, rgba(10,10,10,0.3) 40%, rgba(10,10,10,0.85) 100%); }
    .gold-line { width: 60px; height: 1px; background: linear-gradient(to right, #b8965a, #d4b07a); }
    .service-card { background: #1a1a1a; border: 1px solid #2d2d2d; transition: all 0.4s ease; }
    .service-card:hover { border-color: #b8965a; transform: translateY(-4px); }
    .service-card:hover .service-icon { color: #b8965a; }
    .portfolio-item { overflow: hidden; position: relative; }
    .portfolio-item img, .portfolio-item video { transition: transform 0.6s ease; }
    .portfolio-item:hover img, .portfolio-item:hover video { transform: scale(1.05); }
    .portfolio-overlay { position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,10,10,0.9) 0%, transparent 60%); opacity: 0; transition: opacity 0.4s ease; }
    .portfolio-item:hover .portfolio-overlay { opacity: 1; }
    .stat-number { background: linear-gradient(135deg, #b8965a, #d4b07a); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
    .btn-primary { background: linear-gradient(135deg, #b8965a, #c9a86e); color: #0a0a0a; transition: all 0.3s ease; letter-spacing: 0.1em; }
    .btn-primary:hover { background: linear-gradient(135deg, #c9a86e, #d4b07a); transform: translateY(-1px); box-shadow: 0 8px 25px rgba(184,150,90,0.3); }
    .btn-outline { border: 1px solid #b8965a; color: #b8965a; transition: all 0.3s ease; letter-spacing: 0.1em; }
    .btn-outline:hover { background: #b8965a; color: #0a0a0a; }
    .section-divider { width: 100%; height: 1px; background: linear-gradient(to right, transparent, #2d2d2d, transparent); }
    .testimonial-card { background: #1a1a1a; border: 1px solid #2d2d2d; transition: border-color 0.3s ease; }
    .testimonial-card:hover { border-color: #b8965a; }
    .form-input { background: #1a1a1a; border: 1px solid #2d2d2d; color: #f5f0e8; transition: border-color 0.3s ease; }
    .form-input:focus { outline: none; border-color: #b8965a; }
    .form-input::placeholder { color: #555; }
    .process-step { position: relative; }
    .mobile-menu { display: none; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: #0a0a0a; z-index: 100; flex-direction: column; align-items: center; justify-content: center; gap: 2rem; }
    .mobile-menu.open { display: flex; }
    .animate-fade-up { opacity: 0; transform: translateY(30px); transition: opacity 0.7s ease, transform 0.7s ease; }
    .animate-fade-up.visible { opacity: 1; transform: translateY(0); }
    #navbar { transition: background 0.4s ease; }
    #navbar.scrolled { background: rgba(10,10,10,0.95); backdrop-filter: blur(10px); border-bottom: 1px solid #2d2d2d; }
    .logo-text { font-family: 'Cormorant Garamond', serif; font-weight: 500; letter-spacing: 0.15em; }
    .tag-gold { background: rgba(184,150,90,0.1); border: 1px solid rgba(184,150,90,0.3); color: #b8965a; }
    .hero-media { width: 100%; height: 100%; object-fit: cover; }
  </style>
</head>
<body class="antialiased">

  <!-- NAVBAR -->
  <nav id="navbar" class="fixed top-0 left-0 right-0 z-50 px-6 py-5 flex items-center justify-between">
    <a href="#home" class="logo-text text-xl text-lusa-cream tracking-widest flex items-center gap-3">
      <img id="nav-logo" src="/static/logos/logo-white.png" alt="Lusamade" class="h-8 hidden">
      <span id="nav-text">LM <span class="text-lusa-gold font-light text-sm ml-2 tracking-wider hidden sm:inline">LUSAMADE</span></span>
    </a>
    <ul class="hidden md:flex items-center gap-8">
      <li><a href="#servicos" class="nav-link text-lusa-warm tracking-widest uppercase text-xs font-sans">Serviços</a></li>
      <li><a href="#portfolio" class="nav-link text-lusa-warm tracking-widest uppercase text-xs font-sans">Portfolio</a></li>
      <li><a href="#sobre" class="nav-link text-lusa-warm tracking-widest uppercase text-xs font-sans">Sobre Nós</a></li>
      <li><a href="#processo" class="nav-link text-lusa-warm tracking-widest uppercase text-xs font-sans">Processo</a></li>
      <li><a href="#contacto" class="btn-primary px-6 py-2 text-xs font-sans font-medium uppercase tracking-widest">Pedir Orçamento</a></li>
    </ul>
    <button class="md:hidden text-lusa-cream" onclick="toggleMenu()"><i class="fas fa-bars text-xl"></i></button>
  </nav>

  <!-- MOBILE MENU -->
  <div class="mobile-menu" id="mobileMenu">
    <button class="absolute top-6 right-6 text-lusa-cream text-2xl" onclick="toggleMenu()"><i class="fas fa-times"></i></button>
    <div class="logo-text text-2xl text-lusa-gold mb-8 tracking-widest">LUSAMADE</div>
    <a href="#servicos" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Serviços</a>
    <a href="#portfolio" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Portfolio</a>
    <a href="#sobre" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Sobre Nós</a>
    <a href="#processo" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Processo</a>
    <a href="#contacto" class="btn-primary mt-4 px-10 py-3 text-sm font-sans font-medium uppercase tracking-widest" onclick="toggleMenu()">Pedir Orçamento</a>
  </div>

  <!-- HERO -->
  <section id="home" class="relative min-h-screen flex items-end pb-20 overflow-hidden">
    <div class="absolute inset-0" id="hero-bg">
      <img id="hero-img"
        src="https://sspark.genspark.ai/cfimages?u1=FlB2IMwkmJE0f07tU3sGA2JRqKPLr2Y5KOgci0d%2FqXeFJO3AgsIQet3kKMl68pLhbJjEbobNRO9U74oWec3MLQZmQ6BlEmR8vZksgFNYaBCx17jTjqsRKZYlB2wQt8JPNiXdaZW%2B%2BrlFodd6Jdp2j8daNDtJVY0PHoMtx1YBrS2IZqtlzVIUHv7lHpOueFpCyA99cw%3D%3D&u2=YFYVWrIxHQ1m4qXp&width=2560"
        alt="Interior design" class="hero-media">
      <div class="hero-overlay absolute inset-0"></div>
    </div>
    <div class="relative z-10 max-w-7xl mx-auto px-6 w-full">
      <div class="max-w-3xl">
        <div class="flex items-center gap-3 mb-6">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Carpintaria & Interiores</span>
        </div>
        <h1 class="font-serif text-5xl md:text-7xl lg:text-8xl font-light text-lusa-cream leading-none mb-6">
          Transformamos<br><em class="text-lusa-gold" id="hero-titulo">espaços</em> em<br>experiências únicas
        </h1>
        <p class="font-sans text-lusa-warm font-light text-base md:text-lg max-w-xl mb-10 leading-relaxed" id="hero-subtitulo">
          Carpintaria de alta precisão, design de interiores e projetos 3D exclusivos. Criamos ambientes que refletem a sua personalidade em todo o país.
        </p>
        <div class="flex flex-wrap gap-4">
          <a href="#contacto" class="btn-primary px-10 py-4 text-sm font-sans font-medium uppercase tracking-widest">Pedir Orçamento Grátis</a>
          <a href="#portfolio" class="btn-outline px-10 py-4 text-sm font-sans font-medium uppercase tracking-widest">Ver Portfolio</a>
        </div>
      </div>
    </div>
    <div class="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
      <span class="text-lusa-warm font-sans text-xs tracking-widest uppercase">Scroll</span>
      <i class="fas fa-chevron-down text-lusa-gold text-xs"></i>
    </div>
  </section>

  <!-- STATS -->
  <section class="bg-lusa-charcoal border-y border-lusa-gray py-12">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
        <div><div class="font-serif text-5xl font-light stat-number mb-1" id="stat-projetos">100+</div><div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Projetos Realizados</div></div>
        <div><div class="font-serif text-5xl font-light stat-number mb-1" id="stat-anos">5+</div><div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Anos de Experiência</div></div>
        <div><div class="font-serif text-5xl font-light stat-number mb-1">PT</div><div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Todo o País</div></div>
        <div><div class="font-serif text-5xl font-light stat-number mb-1">∞</div><div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Exclusividade</div></div>
      </div>
    </div>
  </section>

  <!-- SERVIÇOS -->
  <section id="servicos" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      <div class="mb-16 animate-fade-up">
        <div class="flex items-center gap-3 mb-4"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">O que fazemos</span></div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Serviços</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl">Da conceção ao acabamento, oferecemos soluções integradas para transformar qualquer espaço.</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div class="service-card p-8 animate-fade-up">
          <i class="fas fa-hammer service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Carpintaria</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Móveis e estruturas em madeira feitos à medida, com materiais premium e acabamentos impecáveis.</p>
          <div class="mt-6 pt-6 border-t border-lusa-gray"><ul class="space-y-2">
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Armários e roupeiros</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Cozinhas e bancadas</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Estantes e mobiliário</li>
          </ul></div>
        </div>
        <div class="service-card p-8 animate-fade-up" style="transition-delay:0.1s">
          <i class="fas fa-couch service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Design de Interiores</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Conceção de espaços que harmonizam estética, funcionalidade e personalidade.</p>
          <div class="mt-6 pt-6 border-t border-lusa-gray"><ul class="space-y-2">
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Conceito e moodboard</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Seleção de materiais</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Coordenação de obra</li>
          </ul></div>
        </div>
        <div class="service-card p-8 animate-fade-up" style="transition-delay:0.2s">
          <i class="fas fa-hard-hat service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Planeamento de Obra</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Gestão e coordenação completa da obra, garantindo qualidade e cumprimento de prazos.</p>
          <div class="mt-6 pt-6 border-t border-lusa-gray"><ul class="space-y-2">
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Orçamentação detalhada</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Gestão de fornecedores</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Acompanhamento total</li>
          </ul></div>
        </div>
        <div class="service-card p-8 animate-fade-up" style="transition-delay:0.3s">
          <i class="fas fa-cube service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Projetos 3D</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Visualização realista do seu espaço antes da obra, permitindo ajustes perfeitos.</p>
          <div class="mt-6 pt-6 border-t border-lusa-gray"><ul class="space-y-2">
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Modelação 3D realista</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Renders fotorrealistas</li>
            <li class="font-sans text-xs text-lusa-warm flex items-center gap-2"><i class="fas fa-check text-lusa-gold text-[10px]"></i> Revisões ilimitadas</li>
          </ul></div>
        </div>
      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- PORTFOLIO -->
  <section id="portfolio" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      <div class="mb-16 animate-fade-up">
        <div class="flex items-center gap-3 mb-4"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Os nossos trabalhos</span></div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Portfolio</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl">Cada projeto é único. Conheça alguns dos espaços que transformámos.</p>
      </div>
      <div id="portfolio-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-up">
        <div class="col-span-full flex items-center justify-center py-16">
          <div class="text-lusa-warm font-sans text-sm"><i class="fas fa-spinner fa-spin mr-2"></i>A carregar projetos...</div>
        </div>
      </div>
      <div class="text-center mt-12">
        <a href="#contacto" class="btn-outline px-10 py-4 text-xs font-sans font-medium uppercase tracking-widest inline-block">Fale connosco para ver mais projetos</a>
      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- SOBRE NÓS -->
  <section id="sobre" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        <div class="animate-fade-up">
          <div class="relative">
            <img id="sobre-img"
              src="https://sspark.genspark.ai/cfimages?u1=YmY80PeXz1%2Bhasv%2FQPL%2BY%2BgAGk57KMY3LhAmeyWm0J0FI%2BnN9%2FfamLLEP7G6IPX7YgAJ%2FOVQpojabGguEVpkJvxLkCEDl3Ao53GvCrb2phxaPqnFaiIqpWQ%2BsLOvYhlE%2F5dwofT%2F2yKjBtSgWhGLMurLI%2FqbA41esepzxl90HxTeWW%2FtjQOChjTODAs7kKPBQAtjhqer2T1IA%2FmOhNEFjk7cMawc3x50bj8O12wyXGtqcmdcU%2Fw5iHzzx3TWcRfCJ4VjlrVxBAHj%2FeT%2BYG%2FeK%2B026RaxwY%2BXHtcfUDc%3D&u2=PrHF1ho1rwMXFMqu&width=2560"
              alt="Lusamade equipa" class="w-full aspect-square object-cover">
            <div class="absolute -bottom-4 -right-4 w-32 h-32 border border-lusa-gold opacity-30"></div>
            <div class="absolute -top-4 -left-4 w-32 h-32 border border-lusa-gold opacity-30"></div>
          </div>
        </div>
        <div class="animate-fade-up">
          <div class="flex items-center gap-3 mb-6"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Quem somos</span></div>
          <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream mb-6">Dedicados à arte<br>de criar <em class="text-lusa-gold">espaços</em></h2>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-6" id="sobre-texto1">A Lusamade nasceu da paixão pela carpintaria de qualidade e pelo design de interiores sofisticado.</p>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-8" id="sobre-texto2">Trabalhamos com os melhores materiais garantindo acabamentos perfeitos em todo o território nacional.</p>
          <div class="grid grid-cols-2 gap-6 mb-8">
            <div class="bg-lusa-charcoal border border-lusa-gray p-5"><i class="fas fa-medal text-lusa-gold text-xl mb-3"></i><h4 class="font-serif text-lusa-cream font-light mb-1">Qualidade Garantida</h4><p class="font-sans text-xs text-lusa-warm">Materiais premium selecionados ao pormenor</p></div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5"><i class="fas fa-map-marker-alt text-lusa-gold text-xl mb-3"></i><h4 class="font-serif text-lusa-cream font-light mb-1">Todo o País</h4><p class="font-sans text-xs text-lusa-warm">Projetos exclusivos em Portugal</p></div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5"><i class="fas fa-pencil-ruler text-lusa-gold text-xl mb-3"></i><h4 class="font-serif text-lusa-cream font-light mb-1">100% à Medida</h4><p class="font-sans text-xs text-lusa-warm">Cada projeto é único e personalizado</p></div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5"><i class="fas fa-clock text-lusa-gold text-xl mb-3"></i><h4 class="font-serif text-lusa-cream font-light mb-1">Prazos Cumpridos</h4><p class="font-sans text-xs text-lusa-warm">Entrega rigorosa e profissional</p></div>
          </div>
          <a href="#contacto" class="btn-primary px-10 py-4 text-xs font-sans font-medium uppercase tracking-widest inline-block">Fale connosco</a>
        </div>
      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- PROCESSO -->
  <section id="processo" class="py-24 md:py-32 bg-lusa-charcoal">
    <div class="max-w-7xl mx-auto px-6">
      <div class="text-center mb-16 animate-fade-up">
        <div class="flex items-center justify-center gap-3 mb-4"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Como trabalhamos</span><div class="gold-line"></div></div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Processo</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl mx-auto">Um método claro e transparente, do primeiro contacto à entrega final.</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 animate-fade-up">
        <div class="text-center"><div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">1</div><h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Contacto Inicial</h3><p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Reunião presencial ou online para entender as suas necessidades e visão para o espaço.</p></div>
        <div class="text-center"><div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">2</div><h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Proposta 3D</h3><p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Criamos uma visualização 3D realista do seu espaço transformado, com materiais e acabamentos reais.</p></div>
        <div class="text-center"><div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">3</div><h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Execução</h3><p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">A nossa equipa executa o projeto com os melhores materiais, com rigor e atenção ao detalhe.</p></div>
        <div class="text-center"><div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">4</div><h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Entrega Final</h3><p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">Entrega do espaço concluído com acompanhamento pós-obra e garantia de qualidade.</p></div>
      </div>
    </div>
  </section>

  <!-- TESTEMUNHOS -->
  <section class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      <div class="text-center mb-16 animate-fade-up">
        <div class="flex items-center justify-center gap-3 mb-4"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">O que dizem de nós</span><div class="gold-line"></div></div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Testemunhos</h2>
      </div>
      <div id="testemunhos-grid" class="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-up">
        <div class="col-span-full text-center py-8"><i class="fas fa-spinner fa-spin text-lusa-warm mr-2"></i><span class="text-lusa-warm font-sans text-sm">A carregar...</span></div>
      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- CONTACTO -->
  <section id="contacto" class="py-24 md:py-32 bg-lusa-charcoal">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-16">
        <div class="animate-fade-up">
          <div class="flex items-center gap-3 mb-6"><div class="gold-line"></div><span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Fale connosco</span></div>
          <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream mb-6">Comece o seu<br><em class="text-lusa-gold">projeto</em> hoje</h2>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-10">Transforme o seu espaço numa experiência única. Peça o seu orçamento gratuito e sem compromisso. Respondemos em menos de 24 horas.</p>
          <div class="space-y-6">
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0"><i class="fas fa-phone text-lusa-gold text-sm"></i></div>
              <div><div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Telefone</div><a id="contact-phone" href="#" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">+351 910 000 000</a></div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0"><i class="fab fa-instagram text-lusa-gold text-sm"></i></div>
              <div><div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Instagram</div><a id="contact-instagram" href="#" target="_blank" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">@lusamade.interiores</a></div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0"><i class="fas fa-envelope text-lusa-gold text-sm"></i></div>
              <div><div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Email</div><a id="contact-email" href="#" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">geral@lusamade.pt</a></div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0"><i class="fab fa-whatsapp text-lusa-gold text-sm"></i></div>
              <div><div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">WhatsApp</div><a id="contact-whatsapp" href="#" target="_blank" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">Enviar mensagem</a></div>
            </div>
          </div>
        </div>
        <div class="animate-fade-up">
          <form id="contactForm" class="space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div><label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Nome *</label><input type="text" id="f-nome" required placeholder="O seu nome" class="form-input w-full px-4 py-3 text-sm font-sans"></div>
              <div><label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Telefone</label><input type="tel" id="f-telefone" placeholder="+351 9XX XXX XXX" class="form-input w-full px-4 py-3 text-sm font-sans"></div>
            </div>
            <div><label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Email *</label><input type="email" id="f-email" required placeholder="email@exemplo.pt" class="form-input w-full px-4 py-3 text-sm font-sans"></div>
            <div><label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Serviço</label>
              <select id="f-servico" class="form-input w-full px-4 py-3 text-sm font-sans">
                <option value="">Selecionar...</option>
                <option value="carpintaria">Carpintaria</option>
                <option value="interiores">Design de Interiores</option>
                <option value="obra">Planeamento de Obra</option>
                <option value="3d">Projeto 3D</option>
                <option value="completo">Projeto Completo</option>
              </select>
            </div>
            <div><label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Mensagem *</label><textarea id="f-mensagem" required rows="5" placeholder="Descreva o seu projeto..." class="form-input w-full px-4 py-3 text-sm font-sans resize-none"></textarea></div>
            <button type="submit" class="btn-primary w-full py-4 text-sm font-sans font-medium uppercase tracking-widest"><span id="btnText">Enviar Pedido de Orçamento</span></button>
          </form>
          <div id="successMsg" class="hidden mt-6 p-6 border border-lusa-gold bg-lusa-gold/10 text-center">
            <i class="fas fa-check-circle text-lusa-gold text-3xl mb-3"></i>
            <p class="font-serif text-lusa-cream text-xl font-light mb-2">Mensagem enviada!</p>
            <p class="font-sans text-sm text-lusa-warm">Entraremos em contacto em menos de 24 horas.</p>
          </div>
          <div id="errorMsg" class="hidden mt-4 p-4 border border-red-800 bg-red-900/20 text-center">
            <p class="font-sans text-sm text-red-400">Erro ao enviar. Tente novamente ou contacte-nos diretamente.</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- FOOTER -->
  <footer class="bg-lusa-dark border-t border-lusa-gray py-12">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
        <div>
          <div class="logo-text text-2xl text-lusa-cream tracking-widest mb-4">LM <span class="text-lusa-gold">LUSAMADE</span></div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed max-w-xs">Carpintaria · Interiores · Planeamento de Obra · Projetos 3D</p>
          <p class="font-serif italic text-lusa-gold mt-4 text-sm">"Transformamos espaços em experiências únicas"</p>
        </div>
        <div>
          <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-4">Navegação</div>
          <ul class="space-y-2">
            <li><a href="#servicos" class="font-sans text-sm text-lusa-warm hover:text-lusa-gold transition-colors">Serviços</a></li>
            <li><a href="#portfolio" class="font-sans text-sm text-lusa-warm hover:text-lusa-gold transition-colors">Portfolio</a></li>
            <li><a href="#sobre" class="font-sans text-sm text-lusa-warm hover:text-lusa-gold transition-colors">Sobre Nós</a></li>
            <li><a href="#processo" class="font-sans text-sm text-lusa-warm hover:text-lusa-gold transition-colors">Processo</a></li>
            <li><a href="#contacto" class="font-sans text-sm text-lusa-warm hover:text-lusa-gold transition-colors">Contacto</a></li>
          </ul>
        </div>
        <div>
          <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-4">Seguir</div>
          <a id="footer-instagram" href="#" target="_blank" class="flex items-center gap-3 group mb-4">
            <div class="w-10 h-10 border border-lusa-gray group-hover:border-lusa-gold flex items-center justify-center transition-colors"><i class="fab fa-instagram text-lusa-warm group-hover:text-lusa-gold transition-colors"></i></div>
            <span class="font-sans text-sm text-lusa-warm group-hover:text-lusa-gold transition-colors">@lusamade.interiores</span>
          </a>
          <a id="footer-whatsapp" href="#" target="_blank" class="flex items-center gap-3 group">
            <div class="w-10 h-10 border border-lusa-gray group-hover:border-lusa-gold flex items-center justify-center transition-colors"><i class="fab fa-whatsapp text-lusa-warm group-hover:text-lusa-gold transition-colors"></i></div>
            <span class="font-sans text-sm text-lusa-warm group-hover:text-lusa-gold transition-colors">WhatsApp</span>
          </a>
        </div>
      </div>
      <div class="border-t border-lusa-gray pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <p class="font-sans text-xs text-lusa-warm">© 2024 Lusamade · Carpintaria & Interiores. Todos os direitos reservados.</p>
        <p class="font-sans text-xs text-lusa-warm">Portugal · Projetos exclusivos em todo o país</p>
      </div>
    </div>
  </footer>

  <button id="backTop" onclick="window.scrollTo({top:0,behavior:'smooth'})" class="fixed bottom-8 right-8 w-12 h-12 bg-lusa-gold text-lusa-dark flex items-center justify-center opacity-0 transition-opacity duration-300 z-40 hover:bg-lusa-gold-light">
    <i class="fas fa-chevron-up text-sm"></i>
  </button>

  <script>
    // ---- Utilitários ----
    function toggleMenu() {
      document.getElementById('mobileMenu').classList.toggle('open');
    }

    window.addEventListener('scroll', () => {
      const nb = document.getElementById('navbar');
      const bt = document.getElementById('backTop');
      if (window.scrollY > 100) { nb.classList.add('scrolled'); bt.style.opacity='1'; }
      else { nb.classList.remove('scrolled'); bt.style.opacity='0'; }
    });

    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.animate-fade-up').forEach(el => observer.observe(el));

    // ---- Carregar configurações ----
    async function loadConfig() {
      try {
        const res = await fetch('/api/config');
        const cfg = await res.json();

        // Contactos
        if (cfg.telefone) {
          document.getElementById('contact-phone').textContent = cfg.telefone;
          document.getElementById('contact-phone').href = 'tel:' + cfg.telefone.replace(/\\s/g,'');
        }
        if (cfg.email) {
          document.getElementById('contact-email').textContent = cfg.email;
          document.getElementById('contact-email').href = 'mailto:' + cfg.email;
        }
        if (cfg.instagram) {
          const ig = cfg.instagram;
          document.getElementById('contact-instagram').textContent = '@' + ig;
          document.getElementById('contact-instagram').href = 'https://instagram.com/' + ig;
          document.getElementById('footer-instagram').querySelector('span').textContent = '@' + ig;
          document.getElementById('footer-instagram').href = 'https://instagram.com/' + ig;
        }
        if (cfg.whatsapp) {
          document.getElementById('contact-whatsapp').href = 'https://wa.me/' + cfg.whatsapp;
          document.getElementById('footer-whatsapp').href = 'https://wa.me/' + cfg.whatsapp;
        }

        // Stats
        if (cfg.stat_projetos) document.getElementById('stat-projetos').textContent = cfg.stat_projetos;
        if (cfg.stat_anos) document.getElementById('stat-anos').textContent = cfg.stat_anos;

        // Sobre
        if (cfg.sobre_texto1) document.getElementById('sobre-texto1').textContent = cfg.sobre_texto1;
        if (cfg.sobre_texto2) document.getElementById('sobre-texto2').textContent = cfg.sobre_texto2;

      } catch(e) { console.log('Config não disponível.'); }
    }

    // ---- Carregar Portfolio ----
    async function loadPortfolio() {
      try {
        const res = await fetch('/api/portfolio');
        const items = await res.json();
        const grid = document.getElementById('portfolio-grid');

        if (!items.length) {
          grid.innerHTML = '<div class="col-span-full text-center py-16 text-lusa-warm font-sans">Portfolio em breve...</div>';
          return;
        }

        const fallbackImgs = [
          'https://sspark.genspark.ai/cfimages?u1=FlB2IMwkmJE0f07tU3sGA2JRqKPLr2Y5KOgci0d%2FqXeFJO3AgsIQet3kKMl68pLhbJjEbobNRO9U74oWec3MLQZmQ6BlEmR8vZksgFNYaBCx17jTjqsRKZYlB2wQt8JPNiXdaZW%2B%2BrlFodd6Jdp2j8daNDtJVY0PHoMtx1YBrS2IZqtlzVIUHv7lHpOueFpCyA99cw%3D%3D&u2=YFYVWrIxHQ1m4qXp&width=2560',
          'https://sspark.genspark.ai/cfimages?u1=JJoWPO7DzO4GHPxuIihu%2Baq%2FEtScGs9VsgivaRqUIGS7idNUtMFioMYTU0tJ3GWPqh2jQmwdFYfCri4W46Ge2A74oAPVWK7w6WOKBhvV7FO%2By3Et50Bgs5BqUn72YbxxxiiNGjPI407W&u2=4uIh7IPlCMe3LWco&width=2560',
          'https://sspark.genspark.ai/cfimages?u1=sxtoRn831IjvjMBCKr72VXyZhS9ENya%2FpZvj9IFRBmWptgYkHpkj981Znhhr3%2BAxgVKfHNL%2BZ2a6xyB4aWUgNQXFCFtkLpE2TucaXKKtUPN3HQsifgzH738%2FPdvgI01xRwo4aBWOLUdrlUc5SfHQ%2B8lWSnHRBbNkdn1MTaRpAbyxj2oMz7bIB%2F7MvdpDVF6NNRZfEaesrFURTPdPFchpUAaKe%2B%2FxLuvNGfQVBWXf%2F0RiNzFfJlhNcOmKZuEa&u2=dXWs6FBl75DiwJfZ&width=2560',
          'https://sspark.genspark.ai/cfimages?u1=W%2FNmzaBkx00ggqczujHQFtW67Dkr4Ek84zFIklJGfLMpESIbitIuAfUrU%2FmTJ2NwB2qL%2F9sDy9T44nwswrtWnX%2FMx3U5x2FCpLxlc%2BVXQ3wVP5X7ATLz8jeW0T2BShvRxUCCfSZjWUIEPsDQbdxxVtv0&u2=GCwLZTehYd31sZSD&width=2560',
          'https://sspark.genspark.ai/cfimages?u1=CTykH7XeXHs%2FQy1KtR%2FLq%2F%2BqGRYIOuTVDtMK6xFsjZUKizmDspkXn52AGxqJwosj%2FScbJG1UNR8p5hJ4OZ7U6DuE8%2Bxg5HDseBzIfIOSSsddbCJLRkA7eH0ZoZP8l9AP18zCMKU73GO3v7xsN6vPWhe7V%2BX4NsAGLrA77TpJR65REdabU9MmjQNmh2gr4Mp8D2LrazmYn%2BzidFL873b%2FL3J%2Fl53P%2Fmeeff74oIPcutzpGNA%3D&u2=n1PnO3hE9QQFOvLp&width=2560'
        ];

        grid.innerHTML = items.map((item, i) => {
          const isFirst = item.destaque && i === 0;
          const img = item.imagem_url && !item.imagem_url.startsWith('/static/portfolio/') 
            ? item.imagem_url 
            : (item.imagem_url && item.imagem_url !== '/static/portfolio/' + item.imagem_url.split('/').pop() 
              ? item.imagem_url 
              : fallbackImgs[i % fallbackImgs.length]);
          const isVideo = img && (img.endsWith('.mp4') || img.endsWith('.webm'));
          const mediaTag = isVideo
            ? \`<video src="\${img}" autoplay muted loop playsinline class="w-full h-full object-cover"></video>\`
            : \`<img src="\${img}" alt="\${item.titulo}" class="w-full h-full object-cover" onerror="this.src='\${fallbackImgs[i%fallbackImgs.length]}'">\`;

          return \`
            <div class="portfolio-item cursor-pointer \${isFirst ? 'lg:col-span-2' : ''}" style="height:\${isFirst ? '450px' : '280px'}">
              \${mediaTag}
              <div class="portfolio-overlay flex items-end p-6">
                <div>
                  <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">\${item.categoria}</span>
                  <h3 class="font-serif \${isFirst ? 'text-2xl' : 'text-lg'} text-lusa-cream font-light">\${item.titulo}</h3>
                  <p class="font-sans text-xs text-lusa-warm mt-1">\${item.localizacao || ''}\${item.localizacao && item.ano ? ' · ' : ''}\${item.ano || ''}</p>
                </div>
              </div>
            </div>\`;
        }).join('');
      } catch(e) {
        document.getElementById('portfolio-grid').innerHTML = '<div class="col-span-full text-center py-16 text-lusa-warm font-sans">Portfolio em breve...</div>';
      }
    }

    // ---- Carregar Testemunhos ----
    async function loadTestimonials() {
      try {
        const res = await fetch('/api/testemunhos');
        const items = await res.json();
        const grid = document.getElementById('testemunhos-grid');

        if (!items.length) {
          grid.innerHTML = '<div class="col-span-full text-center py-8 text-lusa-warm font-sans">Testemunhos em breve...</div>';
          return;
        }

        grid.innerHTML = items.map(t => \`
          <div class="testimonial-card p-8">
            <div class="flex gap-1 mb-4">\${'<i class="fas fa-star text-lusa-gold text-sm"></i>'.repeat(t.estrelas || 5)}</div>
            <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">"\${t.texto}"</p>
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-medium">\${t.nome.charAt(0)}</div>
              <div>
                <div class="font-sans text-sm text-lusa-cream font-medium">\${t.nome}</div>
                <div class="font-sans text-xs text-lusa-warm">\${t.local_servico || ''}</div>
              </div>
            </div>
          </div>\`).join('');
      } catch(e) {
        document.getElementById('testemunhos-grid').innerHTML = '';
      }
    }

    // ---- Formulário de contacto ----
    document.getElementById('contactForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnText');
      btn.textContent = 'A enviar...';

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
          document.getElementById('contactForm').classList.add('hidden');
          document.getElementById('successMsg').classList.remove('hidden');
        } else {
          throw new Error(data.erro);
        }
      } catch(err) {
        btn.textContent = 'Enviar Pedido de Orçamento';
        document.getElementById('errorMsg').classList.remove('hidden');
      }
    });

    // ---- Iniciar ----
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
