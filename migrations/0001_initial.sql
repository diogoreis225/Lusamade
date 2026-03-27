-- ============================================
-- LUSAMADE · Base de Dados Principal
-- ============================================

-- Mensagens de contacto (formulário do site)
CREATE TABLE IF NOT EXISTS mensagens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  telefone TEXT,
  servico TEXT,
  mensagem TEXT NOT NULL,
  lida INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Projetos do portfolio
CREATE TABLE IF NOT EXISTS portfolio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  categoria TEXT NOT NULL,
  localizacao TEXT,
  ano TEXT,
  descricao TEXT,
  imagem_url TEXT,
  destaque INTEGER DEFAULT 0,
  ordem INTEGER DEFAULT 0,
  ativo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Testemunhos de clientes
CREATE TABLE IF NOT EXISTS testemunhos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  local_servico TEXT,
  texto TEXT NOT NULL,
  estrelas INTEGER DEFAULT 5,
  ativo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Configurações gerais do site (telefone, email, etc.)
CREATE TABLE IF NOT EXISTS configuracoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT UNIQUE NOT NULL,
  valor TEXT NOT NULL,
  descricao TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Admin (utilizador do painel)
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_portfolio_ativo ON portfolio(ativo);
CREATE INDEX IF NOT EXISTS idx_portfolio_destaque ON portfolio(destaque);
CREATE INDEX IF NOT EXISTS idx_testemunhos_ativo ON testemunhos(ativo);
CREATE INDEX IF NOT EXISTS idx_mensagens_lida ON mensagens(lida);
