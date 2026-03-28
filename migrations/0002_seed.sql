-- ============================================
-- LUSAMADE · Dados iniciais
-- ============================================

-- Admin padrão (password: lusamade2024)
-- Hash bcrypt de "lusamade2024"
INSERT OR IGNORE INTO admin (username, password_hash) VALUES 
  ('admin', 'lusamade2024');

-- Configurações do site
INSERT OR IGNORE INTO configuracoes (chave, valor, descricao) VALUES
  ('telefone', '+351 910 000 000', 'Telefone de contacto'),
  ('email', 'geral@lusamade.pt', 'Email de contacto'),
  ('instagram', 'lusamade.interiores', 'Username Instagram'),
  ('whatsapp', '351910000000', 'Número WhatsApp (sem +)'),
  ('morada', 'Portugal', 'Morada / cobertura'),
  ('hero_titulo', 'Transformamos espaços em experiências únicas', 'Título principal do hero'),
  ('hero_subtitulo', 'Carpintaria de alta precisão, design de interiores e projetos 3D exclusivos. Criamos ambientes que refletem a sua personalidade em todo o país.', 'Subtítulo do hero'),
  ('sobre_texto1', 'A Lusamade nasceu da paixão pela carpintaria de qualidade e pelo design de interiores sofisticado. Somos uma equipa de especialistas comprometida em transformar cada espaço numa experiência única e exclusiva.', 'Primeiro parágrafo - Sobre Nós'),
  ('sobre_texto2', 'Trabalhamos com os melhores materiais — desde madeiras nobres a mármores premium — garantindo acabamentos perfeitos e resultados que superam as expectativas dos nossos clientes, em todo o território nacional.', 'Segundo parágrafo - Sobre Nós'),
  ('stat_projetos', '100+', 'Estatística - projetos realizados'),
  ('stat_anos', '5+', 'Estatística - anos de experiência');

-- Portfolio inicial (exemplos com imagens reais)
-- NOTA: Para adicionar as tuas próprias fotos, usa o painel Admin > Portfolio
-- e coloca o URL directo da imagem (pode ser qualquer URL https://)
INSERT OR IGNORE INTO portfolio (titulo, categoria, localizacao, ano, descricao, imagem_url, destaque, ordem) VALUES
  ('Cozinha em Madeira de Carvalho', 'Cozinha', 'Lisboa', '2024', 'Cozinha completa em madeira de carvalho com bancada em mármore Calacatta.', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=900&q=85&auto=format&fit=crop', 1, 1),
  ('Walk-in Closet Personalizado', 'Closet', 'Porto', '2024', 'Closet em madeira lacada branca com iluminação LED integrada.', 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=85&auto=format&fit=crop', 0, 2),
  ('Sala de Estar Premium', 'Sala', 'Cascais', '2023', 'Sala de estar com parede de TV em madeira e tons neutros.', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&q=85&auto=format&fit=crop', 0, 3),
  ('Suite Master com Closet', 'Quarto', 'Braga', '2024', 'Suite completa com closet embutido e cabeceira em madeira.', 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=900&q=85&auto=format&fit=crop', 0, 4),
  ('Sala Contemporânea Neutra', 'Sala', 'Faro', '2023', 'Sala moderna com móveis à medida em tons neutros e quentes.', 'https://images.unsplash.com/photo-1600210492493-0946911123ea?w=900&q=85&auto=format&fit=crop', 0, 5);

-- Testemunhos iniciais
INSERT OR IGNORE INTO testemunhos (nome, local_servico, texto, estrelas) VALUES
  ('Ana Ferreira', 'Lisboa · Cozinha', 'Transformaram a nossa cozinha num espaço absolutamente incrível. A qualidade dos materiais e o rigor dos acabamentos são excepcionais.', 5),
  ('Miguel Santos', 'Porto · Suite Master', 'O projeto 3D foi fundamental para visualizar o resultado final. Ficou exatamente como sonhámos, dentro do prazo e do orçamento.', 5),
  ('Carolina Lopes', 'Cascais · Closet', 'Profissionais de excelência. O walk-in closet que fizeram para nós é simplesmente perfeito — funcional e elegantíssimo.', 5);
