import { Hono } from 'hono'
import { serveStatic } from 'hono/cloudflare-workers'

const app = new Hono()

app.use('/static/*', serveStatic({ root: './' }))

app.get('/', (c) => {
  return c.html(homePage())
})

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
    
    .nav-link {
      position: relative;
      transition: color 0.3s ease;
    }
    .nav-link::after {
      content: '';
      position: absolute;
      bottom: -2px;
      left: 0;
      width: 0;
      height: 1px;
      background-color: #b8965a;
      transition: width 0.3s ease;
    }
    .nav-link:hover::after { width: 100%; }
    .nav-link:hover { color: #b8965a; }

    .hero-overlay {
      background: linear-gradient(to bottom, rgba(10,10,10,0.4) 0%, rgba(10,10,10,0.3) 40%, rgba(10,10,10,0.85) 100%);
    }

    .gold-line {
      width: 60px;
      height: 1px;
      background: linear-gradient(to right, #b8965a, #d4b07a);
    }

    .service-card {
      background: #1a1a1a;
      border: 1px solid #2d2d2d;
      transition: all 0.4s ease;
      overflow: hidden;
    }
    .service-card:hover {
      border-color: #b8965a;
      transform: translateY(-4px);
    }
    .service-card:hover .service-icon {
      color: #b8965a;
    }

    .portfolio-item {
      overflow: hidden;
      position: relative;
    }
    .portfolio-item img {
      transition: transform 0.6s ease;
    }
    .portfolio-item:hover img {
      transform: scale(1.05);
    }
    .portfolio-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(10,10,10,0.9) 0%, transparent 60%);
      opacity: 0;
      transition: opacity 0.4s ease;
    }
    .portfolio-item:hover .portfolio-overlay {
      opacity: 1;
    }

    .stat-number {
      background: linear-gradient(135deg, #b8965a, #d4b07a);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .btn-primary {
      background: linear-gradient(135deg, #b8965a, #c9a86e);
      color: #0a0a0a;
      transition: all 0.3s ease;
      letter-spacing: 0.1em;
    }
    .btn-primary:hover {
      background: linear-gradient(135deg, #c9a86e, #d4b07a);
      transform: translateY(-1px);
      box-shadow: 0 8px 25px rgba(184,150,90,0.3);
    }

    .btn-outline {
      border: 1px solid #b8965a;
      color: #b8965a;
      transition: all 0.3s ease;
      letter-spacing: 0.1em;
    }
    .btn-outline:hover {
      background: #b8965a;
      color: #0a0a0a;
    }

    .section-divider {
      width: 100%;
      height: 1px;
      background: linear-gradient(to right, transparent, #2d2d2d, transparent);
    }

    .testimonial-card {
      background: #1a1a1a;
      border: 1px solid #2d2d2d;
      transition: border-color 0.3s ease;
    }
    .testimonial-card:hover {
      border-color: #b8965a;
    }

    .form-input {
      background: #1a1a1a;
      border: 1px solid #2d2d2d;
      color: #f5f0e8;
      transition: border-color 0.3s ease;
    }
    .form-input:focus {
      outline: none;
      border-color: #b8965a;
    }
    .form-input::placeholder {
      color: #555;
    }

    .process-step {
      position: relative;
    }
    .process-step:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 24px;
      left: calc(50% + 24px);
      width: calc(100% - 48px);
      height: 1px;
      background: linear-gradient(to right, #b8965a33, transparent);
    }

    @media (max-width: 768px) {
      .process-step:not(:last-child)::after {
        display: none;
      }
    }

    .mobile-menu {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: #0a0a0a;
      z-index: 100;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2rem;
    }
    .mobile-menu.open {
      display: flex;
    }

    .animate-fade-up {
      opacity: 0;
      transform: translateY(30px);
      transition: opacity 0.7s ease, transform 0.7s ease;
    }
    .animate-fade-up.visible {
      opacity: 1;
      transform: translateY(0);
    }

    #navbar {
      transition: background 0.4s ease, backdrop-filter 0.4s ease;
    }
    #navbar.scrolled {
      background: rgba(10, 10, 10, 0.95);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid #2d2d2d;
    }

    .logo-text {
      font-family: 'Cormorant Garamond', serif;
      font-weight: 500;
      letter-spacing: 0.15em;
    }

    .tag-gold {
      background: rgba(184,150,90,0.1);
      border: 1px solid rgba(184,150,90,0.3);
      color: #b8965a;
    }
  </style>
</head>
<body class="antialiased">

  <!-- NAVBAR -->
  <nav id="navbar" class="fixed top-0 left-0 right-0 z-50 px-6 py-5 flex items-center justify-between">
    <a href="#home" class="logo-text text-xl text-lusa-cream tracking-widest">
      LM <span class="text-lusa-gold font-light text-sm ml-2 tracking-wider hidden sm:inline">LUSAMADE</span>
    </a>
    
    <!-- Desktop Menu -->
    <ul class="hidden md:flex items-center gap-8">
      <li><a href="#servicos" class="nav-link text-sm font-sans font-light text-lusa-warm tracking-widest uppercase text-xs">Serviços</a></li>
      <li><a href="#portfolio" class="nav-link text-sm font-sans font-light text-lusa-warm tracking-widest uppercase text-xs">Portfolio</a></li>
      <li><a href="#sobre" class="nav-link text-sm font-sans font-light text-lusa-warm tracking-widest uppercase text-xs">Sobre Nós</a></li>
      <li><a href="#processo" class="nav-link text-sm font-sans font-light text-lusa-warm tracking-widest uppercase text-xs">Processo</a></li>
      <li><a href="#contacto" class="btn-primary px-6 py-2 text-xs font-sans font-medium uppercase tracking-widest rounded-none">Pedir Orçamento</a></li>
    </ul>

    <!-- Mobile Menu Button -->
    <button id="menuBtn" class="md:hidden text-lusa-cream" onclick="toggleMenu()">
      <i class="fas fa-bars text-xl"></i>
    </button>
  </nav>

  <!-- MOBILE MENU -->
  <div class="mobile-menu" id="mobileMenu">
    <button class="absolute top-6 right-6 text-lusa-cream text-2xl" onclick="toggleMenu()">
      <i class="fas fa-times"></i>
    </button>
    <div class="logo-text text-2xl text-lusa-gold mb-8 tracking-widest">LUSAMADE</div>
    <a href="#servicos" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Serviços</a>
    <a href="#portfolio" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Portfolio</a>
    <a href="#sobre" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Sobre Nós</a>
    <a href="#processo" class="text-lusa-cream text-2xl font-serif font-light tracking-widest" onclick="toggleMenu()">Processo</a>
    <a href="#contacto" class="btn-primary mt-4 px-10 py-3 text-sm font-sans font-medium uppercase tracking-widest" onclick="toggleMenu()">Pedir Orçamento</a>
  </div>

  <!-- HERO SECTION -->
  <section id="home" class="relative min-h-screen flex items-end pb-20 overflow-hidden">
    <div class="absolute inset-0">
      <img 
        src="https://sspark.genspark.ai/cfimages?u1=FlB2IMwkmJE0f07tU3sGA2JRqKPLr2Y5KOgci0d%2FqXeFJO3AgsIQet3kKMl68pLhbJjEbobNRO9U74oWec3MLQZmQ6BlEmR8vZksgFNYaBCx17jTjqsRKZYlB2wQt8JPNiXdaZW%2B%2BrlFodd6Jdp2j8daNDtJVY0PHoMtx1YBrS2IZqtlzVIUHv7lHpOueFpCyA99cw%3D%3D&u2=YFYVWrIxHQ1m4qXp&width=2560" 
        alt="Interior design - cozinha em madeira e mármore" 
        class="w-full h-full object-cover"
      >
      <div class="hero-overlay absolute inset-0"></div>
    </div>

    <div class="relative z-10 max-w-7xl mx-auto px-6 w-full">
      <div class="max-w-3xl">
        <div class="flex items-center gap-3 mb-6">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Carpintaria & Interiores</span>
        </div>
        <h1 class="font-serif text-5xl md:text-7xl lg:text-8xl font-light text-lusa-cream leading-none mb-6">
          Transformamos<br>
          <em class="text-lusa-gold">espaços</em> em<br>
          experiências únicas
        </h1>
        <p class="font-sans text-lusa-warm font-light text-base md:text-lg max-w-xl mb-10 leading-relaxed">
          Carpintaria de alta precisão, design de interiores e projetos 3D exclusivos. 
          Criamos ambientes que refletem a sua personalidade em todo o país.
        </p>
        <div class="flex flex-wrap gap-4">
          <a href="#contacto" class="btn-primary px-10 py-4 text-sm font-sans font-medium uppercase tracking-widest">
            Pedir Orçamento Grátis
          </a>
          <a href="#portfolio" class="btn-outline px-10 py-4 text-sm font-sans font-medium uppercase tracking-widest">
            Ver Portfolio
          </a>
        </div>
      </div>
    </div>

    <!-- Scroll indicator -->
    <div class="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
      <span class="text-lusa-warm font-sans text-xs tracking-widest uppercase">Scroll</span>
      <i class="fas fa-chevron-down text-lusa-gold text-xs"></i>
    </div>
  </section>

  <!-- STATS STRIP -->
  <section class="bg-lusa-charcoal border-y border-lusa-gray py-12">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
        <div>
          <div class="font-serif text-5xl font-light stat-number mb-1">100+</div>
          <div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Projetos Realizados</div>
        </div>
        <div>
          <div class="font-serif text-5xl font-light stat-number mb-1">5+</div>
          <div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Anos de Experiência</div>
        </div>
        <div>
          <div class="font-serif text-5xl font-light stat-number mb-1">PT</div>
          <div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Todo o País</div>
        </div>
        <div>
          <div class="font-serif text-5xl font-light stat-number mb-1">∞</div>
          <div class="font-sans text-xs text-lusa-warm tracking-widest uppercase">Exclusividade</div>
        </div>
      </div>
    </div>
  </section>

  <!-- SERVIÇOS SECTION -->
  <section id="servicos" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      
      <div class="mb-16 animate-fade-up">
        <div class="flex items-center gap-3 mb-4">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">O que fazemos</span>
        </div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Serviços</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl">
          Da conceção ao acabamento, oferecemos soluções integradas para transformar qualquer espaço.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        <div class="service-card p-8 animate-fade-up">
          <i class="fas fa-hammer service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Carpintaria</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Móveis e estruturas em madeira feitos à medida, com materiais premium e acabamentos impecáveis.
          </p>
          <div class="mt-6 pt-6 border-t border-lusa-gray">
            <ul class="space-y-2">
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Armários e roupeiros
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Cozinhas e bancadas
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Estantes e mobiliário
              </li>
            </ul>
          </div>
        </div>

        <div class="service-card p-8 animate-fade-up" style="transition-delay: 0.1s">
          <i class="fas fa-couch service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Design de Interiores</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Conceção de espaços que harmonizam estética, funcionalidade e personalidade.
          </p>
          <div class="mt-6 pt-6 border-t border-lusa-gray">
            <ul class="space-y-2">
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Conceito e moodboard
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Seleção de materiais
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Coordenação de obra
              </li>
            </ul>
          </div>
        </div>

        <div class="service-card p-8 animate-fade-up" style="transition-delay: 0.2s">
          <i class="fas fa-hard-hat service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Planeamento de Obra</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Gestão e coordenação completa da obra, garantindo qualidade e cumprimento de prazos.
          </p>
          <div class="mt-6 pt-6 border-t border-lusa-gray">
            <ul class="space-y-2">
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Orçamentação detalhada
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Gestão de fornecedores
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Acompanhamento total
              </li>
            </ul>
          </div>
        </div>

        <div class="service-card p-8 animate-fade-up" style="transition-delay: 0.3s">
          <i class="fas fa-cube service-icon text-lusa-warm text-2xl mb-6 transition-colors duration-300"></i>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Projetos 3D</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Visualização realista do seu espaço antes da obra, permitindo ajustes perfeitos.
          </p>
          <div class="mt-6 pt-6 border-t border-lusa-gray">
            <ul class="space-y-2">
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Modelação 3D realista
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Renders fotorrealistas
              </li>
              <li class="font-sans text-xs text-lusa-warm flex items-center gap-2">
                <i class="fas fa-check text-lusa-gold text-[10px]"></i> Revisões ilimitadas
              </li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- PORTFOLIO SECTION -->
  <section id="portfolio" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">

      <div class="mb-16 animate-fade-up">
        <div class="flex items-center gap-3 mb-4">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Os nossos trabalhos</span>
        </div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Portfolio</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl">
          Cada projeto é único. Conheça alguns dos espaços que transformámos.
        </p>
      </div>

      <!-- Portfolio Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-up">

        <!-- Item 1 - Destaque grande -->
        <div class="portfolio-item lg:col-span-2 lg:row-span-2 rounded-none cursor-pointer aspect-video lg:aspect-auto" style="min-height: 400px;">
          <img 
            src="https://sspark.genspark.ai/cfimages?u1=FlB2IMwkmJE0f07tU3sGA2JRqKPLr2Y5KOgci0d%2FqXeFJO3AgsIQet3kKMl68pLhbJjEbobNRO9U74oWec3MLQZmQ6BlEmR8vZksgFNYaBCx17jTjqsRKZYlB2wQt8JPNiXdaZW%2B%2BrlFodd6Jdp2j8daNDtJVY0PHoMtx1YBrS2IZqtlzVIUHv7lHpOueFpCyA99cw%3D%3D&u2=YFYVWrIxHQ1m4qXp&width=2560" 
            alt="Cozinha em madeira e mármore" 
            class="w-full h-full object-cover"
          >
          <div class="portfolio-overlay flex items-end p-6">
            <div>
              <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">Cozinha</span>
              <h3 class="font-serif text-2xl text-lusa-cream font-light">Cozinha em Madeira de Carvalho</h3>
              <p class="font-sans text-xs text-lusa-warm mt-1">Lisboa · 2024</p>
            </div>
          </div>
        </div>

        <!-- Item 2 -->
        <div class="portfolio-item cursor-pointer" style="height: 280px;">
          <img 
            src="https://sspark.genspark.ai/cfimages?u1=JJoWPO7DzO4GHPxuIihu%2Baq%2FEtScGs9VsgivaRqUIGS7idNUtMFioMYTU0tJ3GWPqh2jQmwdFYfCri4W46Ge2A74oAPVWK7w6WOKBhvV7FO%2By3Et50Bgs5BqUn72YbxxxiiNGjPI407W&u2=4uIh7IPlCMe3LWco&width=2560" 
            alt="Walk-in closet em madeira" 
            class="w-full h-full object-cover"
          >
          <div class="portfolio-overlay flex items-end p-6">
            <div>
              <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">Closet</span>
              <h3 class="font-serif text-lg text-lusa-cream font-light">Walk-in Closet Personalizado</h3>
              <p class="font-sans text-xs text-lusa-warm mt-1">Porto · 2024</p>
            </div>
          </div>
        </div>

        <!-- Item 3 -->
        <div class="portfolio-item cursor-pointer" style="height: 280px;">
          <img 
            src="https://sspark.genspark.ai/cfimages?u1=sxtoRn831IjvjMBCKr72VXyZhS9ENya%2FpZvj9IFRBmWptgYkHpkj981Znhhr3%2BAxgVKfHNL%2BZ2a6xyB4aWUgNQXFCFtkLpE2TucaXKKtUPN3HQsifgzH738%2FPdvgI01xRwo4aBWOLUdrlUc5SfHQ%2B8lWSnHRBbNkdn1MTaRpAbyxj2oMz7bIB%2F7MvdpDVF6NNRZfEaesrFURTPdPFchpUAaKe%2B%2FxLuvNGfQVBWXf%2F0RiNzFfJlhNcOmKZuEa&u2=dXWs6FBl75DiwJfZ&width=2560" 
            alt="Sala de estar bege premium" 
            class="w-full h-full object-cover"
          >
          <div class="portfolio-overlay flex items-end p-6">
            <div>
              <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">Sala</span>
              <h3 class="font-serif text-lg text-lusa-cream font-light">Sala de Estar Premium</h3>
              <p class="font-sans text-xs text-lusa-warm mt-1">Cascais · 2023</p>
            </div>
          </div>
        </div>

        <!-- Item 4 -->
        <div class="portfolio-item cursor-pointer" style="height: 280px;">
          <img 
            src="https://sspark.genspark.ai/cfimages?u1=W%2FNmzaBkx00ggqczujHQFtW67Dkr4Ek84zFIklJGfLMpESIbitIuAfUrU%2FmTJ2NwB2qL%2F9sDy9T44nwswrtWnX%2FMx3U5x2FCpLxlc%2BVXQ3wVP5X7ATLz8jeW0T2BShvRxUCCfSZjWUIEPsDQbdxxVtv0&u2=GCwLZTehYd31sZSD&width=2560" 
            alt="Closet luxuoso" 
            class="w-full h-full object-cover"
          >
          <div class="portfolio-overlay flex items-end p-6">
            <div>
              <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">Quarto</span>
              <h3 class="font-serif text-lg text-lusa-cream font-light">Suite Master com Closet</h3>
              <p class="font-sans text-xs text-lusa-warm mt-1">Braga · 2024</p>
            </div>
          </div>
        </div>

        <!-- Item 5 -->
        <div class="portfolio-item cursor-pointer" style="height: 280px;">
          <img 
            src="https://sspark.genspark.ai/cfimages?u1=CTykH7XeXHs%2FQy1KtR%2FLq%2F%2BqGRYIOuTVDtMK6xFsjZUKizmDspkXn52AGxqJwosj%2FScbJG1UNR8p5hJ4OZ7U6DuE8%2Bxg5HDseBzIfIOSSsddbCJLRkA7eH0ZoZP8l9AP18zCMKU73GO3v7xsN6vPWhe7V%2BX4NsAGLrA77TpJR65REdabU9MmjQNmh2gr4Mp8D2LrazmYn%2BzidFL873b%2FL3J%2Fl53P%2Fmeeff74oIPcutzpGNA%3D&u2=n1PnO3hE9QQFOvLp&width=2560" 
            alt="Sala neutra moderna" 
            class="w-full h-full object-cover"
          >
          <div class="portfolio-overlay flex items-end p-6">
            <div>
              <span class="tag-gold text-xs font-sans px-3 py-1 mb-2 inline-block">Sala</span>
              <h3 class="font-serif text-lg text-lusa-cream font-light">Sala Contemporânea Neutra</h3>
              <p class="font-sans text-xs text-lusa-warm mt-1">Faro · 2023</p>
            </div>
          </div>
        </div>

      </div>

      <div class="text-center mt-12 animate-fade-up">
        <a href="#contacto" class="btn-outline px-10 py-4 text-xs font-sans font-medium uppercase tracking-widest inline-block">
          Fale connosco para ver mais projetos
        </a>
      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- SOBRE NÓS SECTION -->
  <section id="sobre" class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

        <div class="animate-fade-up">
          <div class="relative">
            <img 
              src="https://sspark.genspark.ai/cfimages?u1=YmY80PeXz1%2Bhasv%2FQPL%2BY%2BgAGk57KMY3LhAmeyWm0J0FI%2BnN9%2FfamLLEP7G6IPX7YgAJ%2FOVQpojabGguEVpkJvxLkCEDl3Ao53GvCrb2phxaPqnFaiIqpWQ%2BsLOvYhlE%2F5dwofT%2F2yKjBtSgWhGLMurLI%2FqbA41esepzxl90HxTeWW%2FtjQOChjTODAs7kKPBQAtjhqer2T1IA%2FmOhNEFjk7cMawc3x50bj8O12wyXGtqcmdcU%2Fw5iHzzx3TWcRfCJ4VjlrVxBAHj%2FeT%2BYG%2FeK%2B026RaxwY%2BXHtcfUDc%3D&u2=PrHF1ho1rwMXFMqu&width=2560" 
              alt="Sala de estar elegante" 
              class="w-full aspect-square object-cover"
            >
            <!-- Decorative element -->
            <div class="absolute -bottom-4 -right-4 w-32 h-32 border border-lusa-gold opacity-30"></div>
            <div class="absolute -top-4 -left-4 w-32 h-32 border border-lusa-gold opacity-30"></div>
          </div>
        </div>

        <div class="animate-fade-up">
          <div class="flex items-center gap-3 mb-6">
            <div class="gold-line"></div>
            <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Quem somos</span>
          </div>
          <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream mb-6">
            Dedicados à arte<br>de criar <em class="text-lusa-gold">espaços</em>
          </h2>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-6">
            A Lusamade nasceu da paixão pela carpintaria de qualidade e pelo design de interiores sofisticado. 
            Somos uma equipa de especialistas comprometida em transformar cada espaço numa experiência única e exclusiva.
          </p>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-8">
            Trabalhamos com os melhores materiais — desde madeiras nobres a mármores premium — 
            garantindo acabamentos perfeitos e resultados que superam as expectativas dos nossos clientes, 
            em todo o território nacional.
          </p>

          <div class="grid grid-cols-2 gap-6 mb-8">
            <div class="bg-lusa-charcoal border border-lusa-gray p-5">
              <i class="fas fa-medal text-lusa-gold text-xl mb-3"></i>
              <h4 class="font-serif text-lusa-cream font-light mb-1">Qualidade Garantida</h4>
              <p class="font-sans text-xs text-lusa-warm">Materiais premium selecionados ao pormenor</p>
            </div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5">
              <i class="fas fa-map-marker-alt text-lusa-gold text-xl mb-3"></i>
              <h4 class="font-serif text-lusa-cream font-light mb-1">Todo o País</h4>
              <p class="font-sans text-xs text-lusa-warm">Projetos exclusivos em Portugal</p>
            </div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5">
              <i class="fas fa-pencil-ruler text-lusa-gold text-xl mb-3"></i>
              <h4 class="font-serif text-lusa-cream font-light mb-1">100% à Medida</h4>
              <p class="font-sans text-xs text-lusa-warm">Cada projeto é único e personalizado</p>
            </div>
            <div class="bg-lusa-charcoal border border-lusa-gray p-5">
              <i class="fas fa-clock text-lusa-gold text-xl mb-3"></i>
              <h4 class="font-serif text-lusa-cream font-light mb-1">Prazos Cumpridos</h4>
              <p class="font-sans text-xs text-lusa-warm">Entrega rigorosa e profissional</p>
            </div>
          </div>

          <a href="#contacto" class="btn-primary px-10 py-4 text-xs font-sans font-medium uppercase tracking-widest inline-block">
            Conhecer a nossa equipa
          </a>
        </div>

      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- PROCESSO SECTION -->
  <section id="processo" class="py-24 md:py-32 bg-lusa-charcoal">
    <div class="max-w-7xl mx-auto px-6">

      <div class="text-center mb-16 animate-fade-up">
        <div class="flex items-center justify-center gap-3 mb-4">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Como trabalhamos</span>
          <div class="gold-line"></div>
        </div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Processo</h2>
        <p class="font-sans text-lusa-warm font-light mt-4 max-w-xl mx-auto">
          Um método claro e transparente, do primeiro contacto à entrega final.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 animate-fade-up">

        <div class="process-step text-center">
          <div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">1</div>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Contacto Inicial</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Reunião (presencial ou online) para entender as suas necessidades e visão para o espaço.
          </p>
        </div>

        <div class="process-step text-center">
          <div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">2</div>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Proposta 3D</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Criamos uma visualização 3D realista do seu espaço transformado, com materiais e acabamentos reais.
          </p>
        </div>

        <div class="process-step text-center">
          <div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">3</div>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Execução</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            A nossa equipa executa o projeto com os melhores materiais, com rigor e atenção ao detalhe.
          </p>
        </div>

        <div class="process-step text-center">
          <div class="w-12 h-12 rounded-full border border-lusa-gold flex items-center justify-center mx-auto mb-4 text-lusa-gold font-serif text-xl">4</div>
          <h3 class="font-serif text-xl font-light text-lusa-cream mb-3">Entrega Final</h3>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed">
            Entrega do espaço concluído, com acompanhamento pós-obra e garantia de qualidade.
          </p>
        </div>

      </div>
    </div>
  </section>

  <!-- TESTIMONIALS -->
  <section class="py-24 md:py-32">
    <div class="max-w-7xl mx-auto px-6">

      <div class="text-center mb-16 animate-fade-up">
        <div class="flex items-center justify-center gap-3 mb-4">
          <div class="gold-line"></div>
          <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">O que dizem de nós</span>
          <div class="gold-line"></div>
        </div>
        <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream">Testemunhos</h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-up">

        <div class="testimonial-card p-8">
          <div class="flex gap-1 mb-4">
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
          </div>
          <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">
            "Transformaram a nossa cozinha num espaço absolutamente incrível. A qualidade dos materiais e o rigor dos acabamentos são excepcionais."
          </p>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-medium">A</div>
            <div>
              <div class="font-sans text-sm text-lusa-cream font-medium">Ana Ferreira</div>
              <div class="font-sans text-xs text-lusa-warm">Lisboa · Cozinha</div>
            </div>
          </div>
        </div>

        <div class="testimonial-card p-8">
          <div class="flex gap-1 mb-4">
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
          </div>
          <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">
            "O projeto 3D foi fundamental para visualizar o resultado final. Ficou exatamente como sonhámos, dentro do prazo e do orçamento."
          </p>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-medium">M</div>
            <div>
              <div class="font-sans text-sm text-lusa-cream font-medium">Miguel Santos</div>
              <div class="font-sans text-xs text-lusa-warm">Porto · Suite Master</div>
            </div>
          </div>
        </div>

        <div class="testimonial-card p-8">
          <div class="flex gap-1 mb-4">
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
            <i class="fas fa-star text-lusa-gold text-sm"></i>
          </div>
          <p class="font-serif text-lusa-cream font-light italic text-lg leading-relaxed mb-6">
            "Profissionais de excelência. O walk-in closet que fizeram para nós é simplesmente perfeito — funcional e elegantíssimo."
          </p>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-lusa-gold flex items-center justify-center text-lusa-dark font-serif font-medium">C</div>
            <div>
              <div class="font-sans text-sm text-lusa-cream font-medium">Carolina Lopes</div>
              <div class="font-sans text-xs text-lusa-warm">Cascais · Closet</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  </section>

  <div class="section-divider"></div>

  <!-- CONTACTO SECTION -->
  <section id="contacto" class="py-24 md:py-32 bg-lusa-charcoal">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-16">

        <!-- Info Lado -->
        <div class="animate-fade-up">
          <div class="flex items-center gap-3 mb-6">
            <div class="gold-line"></div>
            <span class="text-lusa-gold font-sans text-xs tracking-[0.3em] uppercase">Fale connosco</span>
          </div>
          <h2 class="font-serif text-4xl md:text-5xl font-light text-lusa-cream mb-6">
            Comece o seu<br><em class="text-lusa-gold">projeto</em> hoje
          </h2>
          <p class="font-sans text-lusa-warm font-light leading-relaxed mb-10">
            Transforme o seu espaço numa experiência única. 
            Peça o seu orçamento gratuito e sem compromisso. 
            Respondemos em menos de 24 horas.
          </p>

          <div class="space-y-6">
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0">
                <i class="fas fa-phone text-lusa-gold text-sm"></i>
              </div>
              <div>
                <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Telefone</div>
                <a href="tel:+351910000000" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">+351 910 000 000</a>
              </div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0">
                <i class="fab fa-instagram text-lusa-gold text-sm"></i>
              </div>
              <div>
                <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Instagram</div>
                <a href="https://instagram.com/lusamade.interiores" target="_blank" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">@lusamade.interiores</a>
              </div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0">
                <i class="fas fa-envelope text-lusa-gold text-sm"></i>
              </div>
              <div>
                <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Email</div>
                <a href="mailto:geral@lusamade.pt" class="font-serif text-lusa-cream text-lg hover:text-lusa-gold transition-colors">geral@lusamade.pt</a>
              </div>
            </div>
            <div class="flex items-center gap-4">
              <div class="w-10 h-10 border border-lusa-gold flex items-center justify-center flex-shrink-0">
                <i class="fas fa-map-marker-alt text-lusa-gold text-sm"></i>
              </div>
              <div>
                <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-1">Cobertura</div>
                <span class="font-serif text-lusa-cream text-lg">Todo o Portugal</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Formulário -->
        <div class="animate-fade-up">
          <form id="contactForm" onsubmit="submitForm(event)" class="space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Nome *</label>
                <input type="text" id="name" required placeholder="O seu nome" class="form-input w-full px-4 py-3 text-sm font-sans">
              </div>
              <div>
                <label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Telefone</label>
                <input type="tel" id="phone" placeholder="+351 9XX XXX XXX" class="form-input w-full px-4 py-3 text-sm font-sans">
              </div>
            </div>
            <div>
              <label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Email *</label>
              <input type="email" id="email" required placeholder="email@exemplo.pt" class="form-input w-full px-4 py-3 text-sm font-sans">
            </div>
            <div>
              <label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Serviço de Interesse</label>
              <select id="service" class="form-input w-full px-4 py-3 text-sm font-sans appearance-none cursor-pointer">
                <option value="" class="bg-lusa-charcoal">Selecionar serviço...</option>
                <option value="carpintaria" class="bg-lusa-charcoal">Carpintaria</option>
                <option value="interiores" class="bg-lusa-charcoal">Design de Interiores</option>
                <option value="obra" class="bg-lusa-charcoal">Planeamento de Obra</option>
                <option value="3d" class="bg-lusa-charcoal">Projeto 3D</option>
                <option value="completo" class="bg-lusa-charcoal">Projeto Completo</option>
              </select>
            </div>
            <div>
              <label class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-2 block">Mensagem *</label>
              <textarea id="message" required rows="5" placeholder="Descreva o seu projeto ou espaço..." class="form-input w-full px-4 py-3 text-sm font-sans resize-none"></textarea>
            </div>
            <button type="submit" class="btn-primary w-full py-4 text-sm font-sans font-medium uppercase tracking-widest">
              <span id="btnText">Enviar Pedido de Orçamento</span>
            </button>
          </form>
          <div id="successMsg" class="hidden mt-6 p-6 border border-lusa-gold bg-lusa-gold/10 text-center">
            <i class="fas fa-check-circle text-lusa-gold text-3xl mb-3"></i>
            <p class="font-serif text-lusa-cream text-xl font-light mb-2">Mensagem enviada!</p>
            <p class="font-sans text-sm text-lusa-warm">Entraremos em contacto em menos de 24 horas.</p>
          </div>
        </div>

      </div>
    </div>
  </section>

  <!-- FOOTER -->
  <footer class="bg-lusa-dark border-t border-lusa-gray py-12">
    <div class="max-w-7xl mx-auto px-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
        
        <!-- Brand -->
        <div>
          <div class="logo-text text-2xl text-lusa-cream tracking-widest mb-4">
            LM <span class="text-lusa-gold">LUSAMADE</span>
          </div>
          <p class="font-sans text-sm text-lusa-warm font-light leading-relaxed max-w-xs">
            Carpintaria · Interiores · Planeamento de Obra · Projetos 3D
          </p>
          <p class="font-serif italic text-lusa-gold mt-4 text-sm">
            "Transformamos espaços em experiências únicas"
          </p>
        </div>

        <!-- Links -->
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

        <!-- Social / Contact -->
        <div>
          <div class="font-sans text-xs text-lusa-warm uppercase tracking-widest mb-4">Seguir</div>
          <a href="https://instagram.com/lusamade.interiores" target="_blank" class="flex items-center gap-3 group mb-4">
            <div class="w-10 h-10 border border-lusa-gray group-hover:border-lusa-gold flex items-center justify-center transition-colors">
              <i class="fab fa-instagram text-lusa-warm group-hover:text-lusa-gold transition-colors"></i>
            </div>
            <span class="font-sans text-sm text-lusa-warm group-hover:text-lusa-gold transition-colors">@lusamade.interiores</span>
          </a>
          <a href="https://wa.me/351910000000" target="_blank" class="flex items-center gap-3 group">
            <div class="w-10 h-10 border border-lusa-gray group-hover:border-lusa-gold flex items-center justify-center transition-colors">
              <i class="fab fa-whatsapp text-lusa-warm group-hover:text-lusa-gold transition-colors"></i>
            </div>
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

  <!-- Back to top -->
  <button id="backTop" onclick="window.scrollTo({top:0,behavior:'smooth'})" 
    class="fixed bottom-8 right-8 w-12 h-12 bg-lusa-gold text-lusa-dark flex items-center justify-center opacity-0 transition-opacity duration-300 z-40 hover:bg-lusa-gold-light">
    <i class="fas fa-chevron-up text-sm"></i>
  </button>

  <script>
    // Mobile menu toggle
    function toggleMenu() {
      const menu = document.getElementById('mobileMenu');
      menu.classList.toggle('open');
    }

    // Navbar scroll effect
    window.addEventListener('scroll', () => {
      const navbar = document.getElementById('navbar');
      const backTop = document.getElementById('backTop');
      if (window.scrollY > 100) {
        navbar.classList.add('scrolled');
        backTop.style.opacity = '1';
      } else {
        navbar.classList.remove('scrolled');
        backTop.style.opacity = '0';
      }
    });

    // Intersection Observer for fade-up animations
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.animate-fade-up').forEach(el => observer.observe(el));

    // Form submission
    function submitForm(e) {
      e.preventDefault();
      const btn = document.getElementById('btnText');
      btn.textContent = 'A enviar...';
      
      setTimeout(() => {
        document.getElementById('contactForm').style.display = 'none';
        document.getElementById('successMsg').classList.remove('hidden');
      }, 1200);
    }
  </script>

</body>
</html>`
}

export default app
