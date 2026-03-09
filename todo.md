# KIOBRA Platform - TODO

## Banco de Dados
- [x] Schema: tabela de leads (clientes)
- [x] Schema: tabela de prestadores
- [x] Schema: tabela de pagamentos
- [x] Schema: tabela de acesso por lead (relação prestador-lead pago)
- [x] Migrations do banco de dados

## Autenticação
- [x] Login de prestadores (Manus OAuth)
- [x] Login de admin (Manus OAuth com role check)
- [x] Proteção de rotas por autenticação
- [x] Sessões e cookies

## Backend - tRPC Procedures
- [x] Procedure: listar leads públicos (sem contato)
- [x] Procedure: criar novo lead (cliente)
- [x] Procedure: obter detalhes do lead
- [x] Procedure: registrar pagamento pendente
- [x] Procedure: listar pagamentos pendentes (admin)
- [x] Procedure: aprovar pagamento (admin)
- [x] Procedure: rejeitar pagamento (admin)
- [x] Procedure: listar leads comprados pelo prestador
- [x] Procedure: listar todos os leads (admin)
- [x] Procedure: listar todos os prestadores (admin)
- [x] Procedure: obter receita total (admin)

## Frontend - Páginas
- [x] Home page com listagem de leads
- [x] Página de detalhes do lead (com PIX)
- [x] Página 'Meus Leads' para prestadores
- [x] Painel Admin (dashboard)
- [x] Página de cadastro de cliente (RegisterLead)
- [x] Integração com Manus OAuth para prestadores

## Frontend - Componentes
- [x] Card de lead (com indicador de comprado)
- [x] Formulário de pagamento PIX
- [x] Tabela de pagamentos pendentes (admin)
- [x] Tabela de leads (admin)
- [x] Tabela de prestadores (admin)

## Integração PIX
- [x] Configurar chave PIX (jcoffices1@gmail.com)
- [x] Código PIX para pagamentos (input do usuário)
- [ ] Exibir QR Code PIX (opcional)
- [x] Validar pagamentos (manual via admin)

## Testes
- [ ] Testes de autenticação
- [ ] Testes de acesso por lead
- [ ] Testes de pagamento

## Deploy
- [ ] Checkpoint inicial
- [ ] Publicação
