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
  ('Cozinha em Madeira de Carvalho', 'Cozinha', 'Lisboa', '2024', 'Cozinha completa em madeira de carvalho com bancada em mármore Calacatta.', 'https://sspark.genspark.ai/cfimages?u1=DxFaFlNu1IiuUPklBgV6RBav3Pl6zNwFS33kwuqVKPzIdEbkbUNKELFdxPW4k0LI2d0zFL69p2KUZMee1FJwlm37ihM3iRx6KAPSvV7wdwl8VX65IyxUSUHnlo7iMqcPnVIsNBjN4QQCmY%2FSRcmJyyR8Wn%2BChaJS%2BwcUIc7XZ6hJSQ%3D%3D&u2=J0453ABHAKSgQKht&width=2560', 1, 1),
  ('Walk-in Closet Personalizado', 'Closet', 'Porto', '2024', 'Closet em madeira lacada branca com iluminação LED integrada.', 'https://sspark.genspark.ai/cfimages?u1=XTqaBmUVXIH%2B0AN5utaycg%2BCUd29cfVcPfalBEbaNviah%2Fu9hS7kC11RbawbJR9CeA8Um1KRYT%2BLF3g8sRvk9gO%2B68gd0KFYfpCdu%2F7KPqWeHA%3D%3D&u2=SgtXfoejwXb1rRYa&width=2560', 0, 2),
  ('Sala de Estar Premium', 'Sala', 'Cascais', '2023', 'Sala de estar com parede de TV em madeira e tons neutros.', 'https://sspark.genspark.ai/cfimages?u1=YwTLW0TtffoYY9zbpAedw6OrODppeBEY7OpH%2BNyXB2oT5vqbMrxuH6Zt0n71ZvdGQboPmiKZCkNM%2BOw3gfOqApIx5V6Mb0UG2Vg%2F9c6zPEfCGjWMYW5PdqIFCil1ah3RaD7tRMWAPp1N6pY%2BOOZBvYISMq6WABYJ6qwT71uJjoaqUkWvwiC1pzHip7UB20Qh3HLEZvjkxesnj95nMtyT1%2B9C3DVm6lSQir403m6kyvlWpZ48DGmpG3136HipxQzqVg%3D%3D&u2=SQItkDMWNoyBJBKj&width=2560', 0, 3),
  ('Suite Master com Closet', 'Quarto', 'Braga', '2024', 'Suite completa com closet embutido e cabeceira em madeira.', 'https://sspark.genspark.ai/cfimages?u1=cI7K5mbUxZ5jJXE7srehO8HzJsnK3xpygFBYimjXoQklO4iDw3Hbs9r2ezZM3n0puKQHYmjDIxX5DK03MxMTHJ6nGuRW%2B7g5unTUuLjpztzIR6kuIMA7j%2BIytiGGopE4RQXfIHFBUjV3ZNCzMc30OD%2BBl365iM7ELWHg0jS1J%2F34t2XhR8nzBMGSXbPqDtdaZYKJYA%3D%3D&u2=BpqEKJo%2FJeaAiHZc&width=2560', 0, 4),
  ('Sala Contemporânea Neutra', 'Sala', 'Faro', '2023', 'Sala moderna com móveis à medida em tons neutros e quentes.', 'https://sspark.genspark.ai/cfimages?u1=A0GfpXvT%2FamYKJeKAfuetoBwurG0U8vDCkzzfGfrLjXEMBH27XAH9C4ZOo6weIZ0jAkv9%2FAM5zaYOjZskYOvhDCFxeonVIyH9wN7JiXYJKPrUIwZWOUo13UAaJ5%2BPm%2BnyDwzzyaTt%2B21d7RTHTsynsjUP6KfcmuzdFXwDYR7gA%3D%3D&u2=ftotMiYoFqBNhtyU&width=2560', 0, 5);

-- Testemunhos iniciais
INSERT OR IGNORE INTO testemunhos (nome, local_servico, texto, estrelas) VALUES
  ('Ana Ferreira', 'Lisboa · Cozinha', 'Transformaram a nossa cozinha num espaço absolutamente incrível. A qualidade dos materiais e o rigor dos acabamentos são excepcionais.', 5),
  ('Miguel Santos', 'Porto · Suite Master', 'O projeto 3D foi fundamental para visualizar o resultado final. Ficou exatamente como sonhámos, dentro do prazo e do orçamento.', 5),
  ('Carolina Lopes', 'Cascais · Closet', 'Profissionais de excelência. O walk-in closet que fizeram para nós é simplesmente perfeito — funcional e elegantíssimo.', 5);
