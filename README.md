# Ofitral

Marketplace de serviços criativos e produtos digitais com áreas de comprador, profissional, mediação e administração. Desenvolvido por LMX Soluções Digitais / Segundo Almeida.

## Arquitetura

O site estático é compilado com Vite e publicado na Netlify. Uma função da Netlify encaminha as chamadas autenticadas ao Worker da Cloudflare. Os dados de produção e demonstração usam bancos D1 separados. Arquivos privados usam R2 com prefixos separados por ambiente. A demonstração é acessada pelo rodapé.

Os fluxos financeiros registram operações simuladas. A cobrança e o repasse de dinheiro real exigem a integração de um provedor de pagamentos.

## Desenvolvimento local

Requer Node.js 22.13 ou superior.

1. Execute `npm ci`.
2. Execute `npm run db:local` para criar os bancos locais.
3. Execute `npm run dev:api` e, em outro terminal, `npm run dev:web`.
4. Abra o endereço informado pelo Vite.

A mídia é extraída dos arquivos em `assets/` durante a preparação. A chave em `infra/wrangler.dev.json` é exclusiva do ambiente local.

## Verificação

Execute `npm run typecheck` e `npm run build:web`. Com o Worker local em execução, rode `npm run test:isolation` e `npm run test:flows` em uma base local nova. Os testes criam e alteram registros de demonstração.

## Produção

Configure as variáveis de função `OFITRAL_API_URL` e `OFITRAL_PROXY_KEY` na Netlify. No Worker, configure `APP_ORIGIN`, o segredo `PROXY_KEY`, os bindings D1 `DB` e `DB_DEMO` e o binding R2 `BUCKET`. A chave do proxy deve coincidir nos dois serviços. Nunca publique segredos no repositório.

Aplique a migração SQL em cada banco antes da publicação e provisione o primeiro administrador por procedimento seguro. O login de demonstração está disponível apenas no ambiente de demonstração.

A política de segurança é gerada durante a compilação com hash do script de entrada e `strict-dynamic`.
