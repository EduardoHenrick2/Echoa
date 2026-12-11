# Auditoria inicial do repositório e ambiente

Data: 2026-12-11 (America/Sao_Paulo)

This is a point-in-time initial audit, before local SDK, dependency, Docker, and isolated database setup. Later workstation state and validation are recorded in `docs/PROJECT_STATUS.md` and `docs/QUALITY_REPORT.md`.

Escopo: diagnóstico somente leitura; nenhum código, configuração, banco de dados ou histórico Git foi alterado nesta auditoria.

## 1. Resumo executivo

O repositório contém uma aplicação Echoa substancial, e não um scaffold vazio. Há uma aplicação web Next.js, API ASP.NET Core em camadas, persistência PostgreSQL com dez migrations EF Core, fluxos de aprendizagem com conteúdo original, autenticação de desenvolvimento, progresso, vocabulário, música local, tutor sintético, Speaking de participação, gamificação e testes automatizados.

O funcionamento completo não pôde ser revalidado nesta máquina. O Node 24 e npm estão disponíveis, mas as dependências web não estão instaladas. O `global.json` exige .NET SDK 10.0.405, enquanto só foi encontrado 10.0.401; o resolvedor recusa iniciar a partir do repositório. O Docker CLI existe, mas o daemon não respondeu. A porta local 5432 aceita conexão TCP, porém não foi possível identificar com segurança o serviço ou banco que a atende. Nenhum teste que possa alterar banco foi executado.

Foi confirmada uma falha de integração: a tela de perfil chama o proxy web para exportar dados, mas `me/export` não está no allowlist GET desse proxy. A API possui o endpoint, portanto a chamada pela web tende a receber 404.

O `npm audit --omit=dev --audit-level=moderate` terminou com zero vulnerabilidades em dependências de produção. Typecheck, lint, build, testes .NET, migrations e E2E não foram executados nesta máquina. Não há harness frontend/E2E configurado no manifesto atual.

## 2. Estrutura e tecnologias encontradas

- `apps/web`: Next.js App Router, React, TypeScript, Tailwind CSS e componentes CSS Modules/estilos próprios. Rotas para Dashboard, autenticação, agenda, lições, música, vocabulário, tutor, perfil, metas, evolução e conquistas.
- `apps/api/Echoa.Api`: ASP.NET Core API, composição HTTP, Identity, endpoints e integração de configuração.
- `src/Echoa.Domain`: regras e entidades de domínio.
- `src/Echoa.Application`: catálogo de atividades, planejamento diário, estimador adaptativo, música original e contratos/provedor sintético do tutor.
- `src/Echoa.Infrastructure`: EF Core, Identity, PostgreSQL e envio local de e-mail de desenvolvimento.
- `tests`: testes de domínio, aplicação e integração da API.
- Infraestrutura: `docker-compose.yml`, CI em `.github/workflows/ci.yml`, solução `Echoa.sln`, `global.json` e `dotnet-tools.json`.
- Versões declaradas: Next.js 16.5.1, React 19.3.1, Tailwind 4.3.5; backend .NET 10 / EF Core 10 e provider Npgsql EF 10.0.4; PostgreSQL 18.7 no Compose. Os pacotes web estão fixados no lockfile. O pin efetivo do SDK é 10.0.405.

## 3. Estado do Git

- Branch: `codex/echoa-autonomous-development`.
- `HEAD` e referência local `origin` coincidem em `d2aba65` (`test(tutor): add synthetic safety regression cases`); comparação local com upstream: 0 commits à frente e 0 atrás.
- `origin` está configurado para o repositório Echoa esperado. A URL não é repetida neste relatório. Não foi feito `fetch`; portanto, a referência remota local não comprova que o servidor continua nesse mesmo commit.
- A árvore de trabalho estava limpa no início e permaneceu sem alterações de implementação. `git diff --check` não apontou problemas. Esta auditoria não criou commit, push ou merge.

## 4. Estado do ambiente e configurações

| Ferramenta/requisito | Observação nesta máquina |
|---|---|
| Git | Disponível; branch e referência upstream locais alinhadas. |
| Node.js / npm | Node `v24.22.1`, compatível com `.nvmrc` (`24`); npm `12.2.1`. |
| Web dependencies | `apps/web/node_modules` ausente; não há Next.js local instalado. |
| .NET | Runtimes ASP.NET Core/.NET 10.0.12; SDK instalado 10.0.401. O SDK fixado 10.0.405 não está presente, e `dotnet --version` falha por incompatibilidade com `global.json`. A cópia local de SDK mencionada em status anterior também não está presente. |
| Docker | CLI 29.9.2 disponível; daemon indisponível/não respondeu. Compose não foi iniciado. |
| PostgreSQL | Cliente `psql` não encontrado. `127.0.0.1:5432` aceita TCP, mas serviço/database não identificados; 5433 não está escutando. Nenhum acesso ao banco foi feito. |
| Browser / E2E | Chrome e Edge disponíveis segundo inventário local; Playwright, dependências de browser E2E e harness E2E não encontrados/configurados no projeto. |
| Python / GitHub CLI | Não necessários para os comandos observados; não foram encontrados no PATH durante a inspeção. |

Há somente templates `.env.example` na raiz e `apps/web/.env.example`; não foram encontrados arquivos `.env` locais. Os nomes de configuração documentados são `ECHOA_DB_PASSWORD`, opcional `ECHOA_DB_PORT`, `ECHOA_API_URL`, `Echoa__SeedDemoData` e `ECHOA_DEMO_PASSWORD`. Os testes de integração exigem `ECHOA_TEST_CONNECTION_STRING`, apontando exclusivamente para o banco descartável `echoa_integration_test`. Valores não foram lidos nem registrados.

Serviços externos reais de IA, voz, e-mail pago, mídia licenciada, analytics e Rastro não estão configurados; o código observado usa provedores locais/sintéticos. Não há credenciais externas necessárias para os fluxos locais descritos no README.

## 5. Arquitetura efetivamente encontrada

A implementação segue a arquitetura modular em monólito documentada: web Next.js separada, API ASP.NET Core, camadas Domain/Application/Infrastructure e PostgreSQL via EF Core. A API também mantém endpoints e composição em um `Program.cs` extenso; isso aumenta o custo de manutenção, mas a auditoria estática não demonstra uma falha funcional por si só.

O frontend usa proxy same-origin em `apps/web/src/app/api/echoa/[...path]/route.ts`; a API determina o usuário a partir da sessão e contém verificações de autorização por proprietário. Os serviços externos seguem locais ou sintéticos, conforme os gates de privacidade/direitos documentados. Não foram encontrados módulos de administração nem integração Rastro implementados.

## 6. Inventário funcional dos módulos

As classificações abaixo refletem código e testes encontrados. “Parcialmente” inclui limitações de escopo e de comprovação nesta máquina; validações históricas em `PROJECT_STATUS.md`/`QUALITY_REPORT.md` não equivalem a uma execução atual.

| Módulo | Estado | Evidência | Pendências | Prioridade |
|---|---|---|---|---|
| Autenticação e usuários | IMPLEMENTADO PARCIALMENTE | ASP.NET Identity, cookies, antiforgery, confirmação/reset e testes de ciclo de vida; rotas Identity estão limitadas a Development. | Política de cadastro público e provedor de e-mail de produção não aprovados/configurados. | Alta antes de produção |
| Perfil e preferências | IMPLEMENTADO COM FALHAS | `/perfil`, `GET/PATCH /api/v1/me`, exportação e exclusão existem; endpoints são autenticados. | Exportação via UI é bloqueada pelo allowlist GET do proxy: botão chama `/api/echoa/me/export`, mas `me/export` não consta em `GET_ROUTES`. | Alta |
| Dashboard | IMPLEMENTADO PARCIALMENTE | Dashboard usa API autenticada, plano diário, streak, habilidades e estimativas quando existentes; preview anônimo de desenvolvimento é identificado. | Preview não prova estado de produção; validação visual histórica, sem nova execução nesta máquina. | Média |
| Jornada, agenda e plano diário | IMPLEMENTADO PARCIALMENTE | Planejador persiste atividades ordenadas, seleciona próximo item e API entrega semana UTC. | Dependência de API/DB e limites de timezone UTC; testes atuais bloqueados pelo ambiente. | Média |
| Trilhas e lições | IMPLEMENTADO PARCIALMENTE | Catálogo original com atividades pontuadas de Grammar, Reading, Vocabulary, Listening e Writing; tentativas têm fluxo e idempotência. | Não há catálogo amplo ou conteúdo editorial externo; avaliação é determinística e limitada. | Média |
| Música | IMPLEMENTADO PARCIALMENTE | Catálogo Echoa original, playback sintetizado no browser, texto falado pelo dispositivo, exercício cloze e vocabulário contextual. | Sem catálogo/licenças/provedor externo; playback real depende do browser e não foi testado nesta auditoria. | Média / gates de direitos |
| Listening | IMPLEMENTADO PARCIALMENTE | Diálogos originais servidos pelo catálogo; fala via síntese do browser/dispositivo. | Vozes/accentos limitados; reprodução não validada agora. | Média |
| Speaking | IMPLEMENTADO PARCIALMENTE | Três práticas originais de repetição, histórico de participação e XP; gravação opcional local no browser. | Sem avaliação automática de pronúncia, score ou evidência de proficiência; permissão/microfone não verificados. | Média |
| Reading | IMPLEMENTADO PARCIALMENTE | Atividades originais com scoring determinístico e evidência para respostas aceitas. | Variedade/avaliação limitada ao conteúdo codificado. | Média |
| Writing | IMPLEMENTADO PARCIALMENTE | Composições controladas originais avaliadas deterministicamente. | Sem feedback aberto ou avaliação linguística avançada. | Média |
| Grammar | IMPLEMENTADO PARCIALMENTE | Exercícios originais pontuados, tentativas idempotentes e integração com plano. | Escopo do catálogo é limitado ao conteúdo embarcado. | Média |
| Vocabulary e revisão espaçada | IMPLEMENTADO PARCIALMENTE | Cartões de vocabulário pertencentes ao usuário, fila due, scheduler determinístico e registros de revisão; música pode sugerir termos originais. | Testes de DB não reexecutados; conteúdo e algoritmo são iniciais. | Média |
| Tutor de IA | IMPLEMENTADO PARCIALMENTE | Provider sintético local e dois diálogos guiados; limite de entrada, estado protegido curto, regras de redirecionamento; sem armazenamento/envio externo. | Não é tutor LLM; personalização por histórico e avaliação mais ampla de segurança permanecem abertas. | Média / gates de privacidade |
| Motor adaptativo | IMPLEMENTADO PARCIALMENTE | `AdaptiveSkillEstimator`, confiança/contagem e testes com histórico sintético; exige versões distintas antes de atualizar estimativa. | Heurística não calibrada como avaliação psicométrica; estimativa geral ainda não é uma avaliação CEFR validada. | Alta antes de alegações de proficiência |
| Proficiência | IMPLEMENTADO PARCIALMENTE | Entidade separada de proficiência global e estimativas por skill, deliberadamente sem média automática. | Falta avaliação global validada; estimativas não representam certificação/CEFR. | Alta para produto pedagógico |
| XP, níveis e conquistas | IMPLEMENTADO PARCIALMENTE | Ledger idempotente, streak UTC, níveis e três marcos documentados; separados de proficiência. | Famílias de conquistas e validação atual da suíte ainda pendentes. | Baixa/Média |
| Banco de dados | IMPLEMENTADO PARCIALMENTE | `EchoaDbContext`, Identity, entidades de aprendizagem e dez migrations incrementais; ownership/índices/restrições visíveis no modelo. | Nenhuma migração/consistência com banco foi verificada nesta máquina; sem backup/restore testado. | Alta antes de ambiente persistente |
| APIs e integrações | IMPLEMENTADO PARCIALMENTE | Endpoints autenticados, API same-origin, health/readiness, rate limit de Identity e OpenAPI configurável. | Sem adaptadores reais de AI/email/media; rate limit é em memória e estratégia de proxy confiável está em aberto. | Alta para produção |
| Administração | NÃO IMPLEMENTADO | Nenhuma rota/tela administrativa encontrada; backlog mantém fase futura. | Definir papéis/permissões e trilha de auditoria antes de criar. | Baixa, conforme produto |
| Segurança e privacidade | IMPLEMENTADO PARCIALMENTE | CSRF, cookies HttpOnly/SameSite, autorização por proprietário, limite Identity, exportação e exclusão; sem envio externo por padrão. | Export UI com falha; auditoria de produção, dependências .NET, política de idade/retention/transferência e configuração de proxy ainda pendentes. | Alta |
| Rastro | NÃO IMPLEMENTADO | Contrato futuro documentado; nenhuma integração executável encontrada. | Esquema versionado, autorização/consentimento e autenticação ainda não definidos. | Bloqueado por decisão |

## 7. Banco de dados

O contexto EF deriva de `IdentityDbContext` e mapeia usuários, estimates por habilidade e global, planos, vocabulário/revisões, tentativas/respostas, evidências, XP, conquistas e metas. O repositório tem dez migrations ordenadas e snapshot. O código mostra FKs/índices compostos para ownership em fluxos relevantes, restrições de domínio e unicidade para idempotência/evidência.

Não foi possível comparar o modelo com um banco nesta máquina. O endpoint de readiness exige conectividade com PostgreSQL. O teste de integração chama `EnsureDeletedAsync()` e reaplica migrations, mas protege a operação exigindo o nome exato `echoa_integration_test`; por não haver conexão descartável verificada, ele não foi executado. Nenhuma migration destrutiva foi executada.

## 8. Qualidade, testes e builds

| Checagem configurada | Comando encontrado | Resultado nesta auditoria |
|---|---|---|
| Typecheck web | `npm run typecheck` em `apps/web` | Não executado: dependências ausentes. |
| Lint web | `npm run lint` em `apps/web` | Não executado: dependências ausentes. |
| Build web | `npm run build` em `apps/web` | Não executado: dependências ausentes. |
| Audit de dependências web de produção | `npm audit --omit=dev --audit-level=moderate` | Executado: zero vulnerabilidades reportadas. Dependências dev não estão cobertas por este comando. |
| Restore/build .NET | `dotnet restore Echoa.sln`; `dotnet build Echoa.sln --no-restore -c Release` | Não executado: SDK exigido 10.0.405 ausente; resolução falha com 10.0.401. |
| Testes .NET | `dotnet test Echoa.sln -c Release` | Não executado: SDK incompatível e conexão descartável de integração não confirmada. |
| Script de migrations | `dotnet ef migrations script --idempotent ...` conforme CI | Não executado: SDK/tooling não restaurados nesta máquina. |
| E2E/browser | Nenhum script ou harness presente nos manifests observados | Não configurado. Navegadores instalados não comprovam teste E2E. |
| Git whitespace | `git diff --check` | Executado: sem diferenças locais para apontar. |

Os documentos atuais de status/qualidade preservam resultados históricos de testes e CI. Esses resultados não foram repetidos aqui e os números descritos em `PROJECT_STATUS.md` e `QUALITY_REPORT.md` diferem, portanto devem ser reconciliados após uma execução confiável da suíte.

## 9. Problemas identificados e riscos

### Problema de código confirmado

- **Exportação pela interface termina em 404:** `apps/web/src/components/profile-view.tsx` solicita `/api/echoa/me/export`; `apps/api/Echoa.Api/Program.cs` mapeia a API `/api/v1/me/export`; porém o proxy em `apps/web/src/app/api/echoa/[...path]/route.ts` permite somente paths presentes em `GET_ROUTES` ou padrões explícitos, e `me/export` está ausente. A auditoria não corrigiu o problema.

### Bloqueios desta máquina

- SDK .NET incompatível com `global.json`.
- Dependências web não instaladas; nenhuma instalação foi iniciada.
- Docker daemon indisponível e sem `psql`; porta 5432 ocupada por serviço não identificado. Não conectar nem rodar testes destrutivos sem confirmar que o banco é descartável.
- Sem arquivos locais `.env`; configuração local incompleta.

### Riscos/pendências no código ou produto

- Limiter de Identity está em memória por processo e usa IP remoto; estratégia de trusted forwarded headers precisa de decisão antes de deploy atrás de proxy.
- Cadastro, confirmação e recuperação estão limitados a Development; e-mail de produção não existe.
- Speaking é participação sem avaliação de pronúncia; não deve ser descrito como proficiência avaliada.
- Estimador adaptativo é heurístico e não calibrado; proficiência global não deve ser apresentada como nível CEFR validado.
- Tutor é sintético/local, não usa modelo generativo real.
- Música usa material original local; catálogo externo, letras, sincronização, tradução, derivados e uso por IA dependem de direitos/credenciais distintos.
- Política de menores, base legal, retenção, transferências internacionais, recuperação/backup, administração e contrato Rastro estão em aberto.
- `apps/web/README.md` ainda é o README genérico do scaffold Next.js; a raiz tem instruções Echoa mais úteis.
- Relatórios de qualidade/status contêm resultados históricos diferentes e precisam de reconciliação.

## 10. Pendências prioritárias e dependências

1. **Restaurar ambiente reproduzível:** disponibilizar .NET SDK 10.0.405 conforme o pin e dependências web via `npm ci`; iniciar Docker Desktop ou identificar conscientemente o serviço local que ocupa 5432. Não alterar pins para acomodar a máquina sem decisão.
2. **Validar fluxo de exportação:** corrigir o allowlist do proxy em uma tarefa aprovada e adicionar teste de contrato/proxy para UI/API; esse é o defeito funcional confirmado que afeta privacidade.
3. **Reexecutar quality gates seguros:** typecheck, lint, build, unit tests, build .NET e auditorias de dependências; depois executar integração somente contra `echoa_integration_test` validado. Reconciliar os relatórios com os resultados reais.
4. **Revisar segurança/produção:** estratégia de forwarded headers/rate limit, logging e cookies em proxy, política de cadastro e e-mail, idade/privacidade/retention, recuperação do banco e scanner de dependências .NET.
5. **Definir critérios pedagógicos e de lançamento:** calibração de proficiência e Speaking; em trilha separada, decidir direitos/provedor de mídia, serviços AI/speech e integração Rastro. Admin permanece futuro se houver requisito de produto.

## 11. Continuidade recomendada

Primeiro prepare um ambiente local reproduzível sem tocar em dados compartilhados. Depois valide a compilação e os testes unitários; só conecte a integração ao banco nomeado `echoa_integration_test` quando a string estiver confirmada como descartável. Em seguida, trate a falha de exportação como correção pequena e coberta por teste. Não habilite integrações externas enquanto decisões de privacidade, direitos, custo e credenciais permanecerem em aberto.

## 12. Comandos locais recomendados

Comandos abaixo foram lidos da documentação/manifests; **não foram executados**, pois esta auditoria não instala dependências nem prepara configuração. No PowerShell, após provisionar/revisar os requisitos:

```powershell
# Na raiz: copiar o template e editar .env localmente para definir uma senha local forte.
Copy-Item .env.example .env
# Se a porta 5432 continuar ocupada por serviço não identificado, primeiro identifique-o;
# depois escolha uma porta livre e ajuste ECHOA_DB_PORT somente em .env.
docker compose up -d postgres

# Em terminal da API, depois de validar que o PostgreSQL é o banco local descartável:
$env:Echoa__SeedDemoData = 'true'
$env:ECHOA_DEMO_PASSWORD = '<senha local forte>'
dotnet run --project apps/api/Echoa.Api/Echoa.Api.csproj --launch-profile http

# Em outro terminal, dentro de apps/web:
Set-Location apps/web
Copy-Item .env.example .env.local
$env:ECHOA_API_URL = 'http://localhost:5068'
npm ci
npm run dev
```

O README indica porta web `http://localhost:3000`. Como 5432 já aceita TCP neste host, identifique o processo antes de iniciar o Compose; se o serviço for uma base compartilhada, não a use para testes nem a sobrescreva. Ajuste `ECHOA_DB_PORT` para uma porta livre somente na configuração local ignorada pelo Git, se necessário. Não configure `ECHOA_TEST_CONNECTION_STRING` até confirmar que aponta exclusivamente para `echoa_integration_test`.

## Evidências consultadas

`AGENTS.md`; `README.md`; `docs/PROJECT_STATUS.md`; `docs/IMPLEMENTATION_BACKLOG.md`; `docs/ARCHITECTURE.md`; `docs/DECISIONS.md`; `docs/DATABASE.md`; `docs/API_CONTRACTS.md`; `docs/AI_SYSTEM.md`; `docs/DEVELOPMENT_WORKFLOW.md`; `docs/QUALITY_REPORT.md`; `apps/web/package.json`; `.nvmrc`; `global.json`; `docker-compose.yml`; `.github/workflows/ci.yml`; `apps/api/Echoa.Api/Program.cs`; `src/Echoa.Infrastructure/Persistence/EchoaDbContext.cs`; migrations e projetos em `tests/`.
