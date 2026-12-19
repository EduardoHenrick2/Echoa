# Echoa — ponto de pausa e progresso

**Auditoria:** 12/12/2026
**Código auditado:** branch `codex/echoa-tutor-progress`, commit `a71dab2` (`feat(learning): add original library listening lesson`).
**Status deste worktree antes de criar este registro:** limpo.
**Sincronização:** nenhum fetch, push, merge ou deploy foi feito nesta auditoria.

Este registro consolida o estado observado no repositório, os relatórios de validação e os pedidos anexados nesta conversa. A fonte de verdade para o código é o worktree isolado descrito abaixo; as instruções anexadas definem objetivo e critérios, mas seus hashes e retratos de estado são históricos.

## 1. Git e preservação do trabalho

| Local | Estado observado | Ação para a retomada |
| --- | --- | --- |
| Worktree de continuação `C:\Users\eduar\.codex\worktrees\echoa-tutor-progress\Echoa` | Branch `codex/echoa-tutor-progress`; no ponto da auditoria estava limpa em `a71dab2`. O histórico local contém 76 commits a mais que a referência local `origin/codex/echoa-autonomous-development`, e nenhum commit a menos. | Continuar por este branch/worktree, depois de atualizar e comparar a referência remota real. |
| Checkout original `C:\Users\eduar\Documents\Codex\2026-12-10\tud\work\Echoa` | Branch `codex/echoa-autonomous-development`, `07f2acc`, indicada como 39 commits à frente da referência local `origin`. Tem alterações staged e unstaged do Tutor e Agenda e arquivos novos. | Preservar. Não copiar, descartar, resetar, limpar ou misturar estes WIPs automaticamente. |
| Stash | `stash@{0}: wip tutor progress opt-in before remote sync`, presente no checkout original e listado no repositório compartilhado. | Manter intacto; não aplicar nem remover sem instrução futura explícita. |
| Outras branches/worktrees locais | `codex/echoa-agenda-a11y`, `codex/echoa-browser-coverage` e `codex/echoa-proxy-hardening`, além do checkout original e do worktree de Tutor/progresso. | Antes de integrar, inspecionar a relação de cada branch e evitar cherry-pick duplicado. |

O último `origin/codex/echoa-autonomous-development` conhecido localmente aponta para `33e44cd` (`docs(handoff): record pixel-art redesign direction`). **Não fiz fetch**: a contagem 76/0 compara o branch de continuação com essa referência local armazenada e não prova que o GitHub ainda esteja nesse commit. Atualizar a referência remota é a primeira checagem quando o projeto for retomado.

O checkout original tem WIPs em `Program.cs`, `TutorRequest.cs`, `tutor-view.tsx`, `SyntheticTutorTextProvider.cs`, testes e documentação. Há também alterações de Agenda e arquivos novos `apps/web/e2e/agenda.spec.ts` e `src/Echoa.Application/Tutor/TutorLearnerContext.cs`. `IMPLEMENTATION_BACKLOG.md`, `PROJECT_STATUS.md` e `LearningApiOwnershipTests.cs` têm diferenças entre área staged e unstaged. Isso confirma que o estado original não pode ser tratado como uma cópia limpa do branch de continuação.

## 2. O que os anexos pediram

Os textos de retomada em novo computador e estabilização pós-sincronização pediram inspeção do Git, preservação de WIP/stash, investigação das falhas 503 em Metas/Evolução, recuperação das referências e continuidade incremental. Os prompts de fases 2–4 pediram a consolidação do sistema pixel art, redesign funcional de Tutor e Evolução, respeito aos dados reais e verificação responsiva/acessível. O backlog de implementação e o prompt mestre ampliaram o escopo para concluir o produto completo, sem criar um projeto novo, sem inventar métricas e sem ligar serviços externos sem aprovação.

As duas referências visuais estão armazenadas em `docs/design-references/` (`echoa-dashboard-primary-reference.png` e `echoa-retro-supplementary-wireframe.png`). A referência principal determina a hierarquia pixel art do Dashboard. A imagem retrô é complementar; os widgets de música, cassete e capa não devem ser copiados para o Dashboard. As referências orientam o design e não são assets de produção.

O redesign e a revisão visual foram executados incrementalmente nas telas principais. As antigas instruções de “referências ainda ausentes” e hashes/contagens de commits são retratos anteriores à sincronização; não substituem o estado observado acima.

As falhas antigas de E2E 503 em Metas/Evolução foram diagnosticadas como pressuposto incorreto dos mocks: o Next.js em desenvolvimento pode repetir o efeito no Strict Mode, e a resposta 200 da segunda chamada fazia a tela sair do erro antes do retry manual. A aplicação estava correta; os testes agora mantêm 503 até a ação explícita de retry e cobrem a recuperação nos servidores de desenvolvimento e produção. O relatório foi preservado em `EXECUTION_STATUS.md`.

## 3. Como a Echoa funciona hoje

### Arquitetura e dados

- `apps/web`: Next.js, React e TypeScript. As páginas e componentes montam as experiências do estudante.
- `apps/api`: ASP.NET Core, API versionada em `/api/v1`.
- `src/Echoa.Domain`, `src/Echoa.Application` e `src/Echoa.Infrastructure`: regras do domínio, casos de uso e persistência/adaptadores.
- PostgreSQL e EF Core persistem contas, conteúdo/atividade, tentativas, evidências, estimativas, planos, vocabulário/revisões e dados de jogo.
- O caminho de produção previsto é browser → Next.js same-origin proxy → API → PostgreSQL. A API continua a validar autorização e ownership; não confia em IDs de usuário enviados pelo browser.
- Cookies Identity são HttpOnly/SameSite e operações com cookie usam antiforgery. As respostas da API e do proxy usam `private, no-store`. Testes de integração de persistência precisam do banco descartável `echoa_integration_test`.

### Ciclo de aprendizagem

1. A página de Lições obtém do catálogo as atividades publicadas; a rota de uma atividade obtém os dados no servidor.
2. O estudante inicia uma tentativa com proteção CSRF e idempotency key quando aplicável.
3. A resposta é avaliada deterministicamente para o conteúdo local. Respostas brutas não são preservadas; tentativa/evidência guarda apenas dados necessários, como correção/score e tempo.
4. A conclusão transacional registra evidência e regras idempotentes de XP. Participação de Speaking não é score de proficiência.
5. `adaptive-v1` só atualiza a estimativa de uma competência com pelo menos três combinações independentes de atividade/versão; reduz peso de repetição/evidência antiga, registra confiança e limita a variação. É uma heurística provisória, não avaliação psicométrica nem CEFR.
6. O planejador usa atividades ainda não vistas, histórico, metas e estimativas sustentadas para montar o plano diário. A Agenda apresenta a semana em UTC; o Dashboard repara planos interrompidos e abre a próxima atividade disponível.

Vocabulary tem cartões próprios, fila de revisão e intervalos determinísticos. Música usa material original/demonstrativo, áudio sintetizado no navegador, voz do dispositivo e exercício associado; não chama um provedor externo nem autoriza scraping. O Tutor é determinístico/sintético, com diálogos limitados, sem persistência de conversa; contexto resumido de progresso é opt-in e por resposta. Interface PT-BR/en-US é preferência salva do perfil; conteúdo pedagógico, respostas do Tutor, letras e vocabulário do estudante permanecem no idioma de origem.

Gamificação (XP, nível, sequência e conquistas) acompanha prática e fica separada de proficiência. Exportação de dados e exclusão de conta estão implementadas. A política `EchoaAdmin` exige claim autenticado e membership atual no Identity, mas ainda não há endpoint administrativo nem caminho de provisionamento.

## 4. Trabalho entregue nesta continuação

Os commits abaixo estão no worktree de continuação. **Nenhum push foi feito nesta sessão**; sem fetch não é possível afirmar se outra máquina já atualizou o remoto real:

- `76fc6f1 feat(web): add persisted interface language` — preferência persistida de interface PT-BR/en-US, atualização imediata no perfil e contexto de idioma.
- `c8b715f test(web): cover English UI across primary routes` — cenários de idioma em rotas primárias.
- `102bddd fix(api): canonicalize identity rate-limit partitions` — partição por endpoint roteado, reduzindo bypass por variação de caixa na URL.
- `f4fb046 fix(api): verify current admin role membership` — nega cookie com claim admin obsoleto/falso; a confirmação com banco real aguarda runner isolado.
- `8b98dc9 fix(web): clear stale vocabulary queue on error` — esconde a fila durante refresh e descarta cartão obsoleto após falha HTTP.
- `a71dab2 feat(learning): add original library listening lesson` — quarta lição original de Listening, avaliador determinístico, tradução do detalhe do plano e seleção da lição inédita no planejador.

O histórico local também contém o redesign pixel art das telas principais, o Agenda, acessibilidade/Axe, E2E de Firefox/WebKit, CI de auditoria NuGet, limites de proxy/CSRF/cache, melhorias do Tutor determinístico, marcos de gamificação e proposta de integração Rastro. Os commits e diffs estão no histórico, desde `33e44cd`; a visão agrupada por assunto está no backlog e na qualidade.

## 5. Validações e limites conhecidos

Na expansão de Listening, a suíte Application Release passou **96/96**, o build Release da API passou com **0 warnings/0 errors**, e `npm run lint`, `npm run typecheck` e `npm run build` passaram. O primeiro teste da rotação falhou porque o histórico de teste não registrava a nova atividade inédita; o caso foi corrigido para distinguir seleção de item inédito de escolha de atividade repetida, e a suíte então passou.

Na correção recente de Vocabulary passaram os 4 testes Playwright focalizados, lint, typecheck, 11 testes unitários web e build de produção. O conjunto de segurança da política admin passou 24 testes in-memory/TestServer e o build da API; seu caso com Identity/PostgreSQL foi escrito e compilado, mas não executado aqui.

A execução completa de E2E web mais recente registrada antes desta lição passou 55 testes e teve 5 skips esperados, todos de fluxos opt-in/autenticados/de banco. Isso **não** valida os skips. Nesta auditoria, `ECHOA_TEST_CONNECTION_STRING` não está definido e `docker info` falha; não conectei a banco nem executei testes PostgreSQL. Também não rodei uma suíte Playwright completa após a lição nova.

Pendências de evidência: executar testes de ownership/migrations/revogação com PostgreSQL isolado; CI autenticado real da Agenda/Speaking; confirmar auditoria NuGet e integrações na runner remota; revisão manual de tecnologias assistivas; confirmar comportamento de proxy confiável e limitação distribuída; decidir RPO/RTO e executar restore; revisar exportação/exclusão, threat model e secret scanning no GitHub.

## 6. Situação do produto ao pausar

| Estado | Áreas |
| --- | --- |
| Implementado e verificado localmente | Arquitetura modular; design system pixel compartilhado; principais telas; autenticação de desenvolvimento; perfil/preferência; atividades determinísticas; planos e Agenda; estimativas por competência; Vocabulary/revisão; Music original local; Tutor determinístico; gamificação; exportação/exclusão; testes web e API selecionados. |
| Implementado, validação/ambiente pendente | Persistência/migrations/ownership no PostgreSQL; testes admin com revogação real; testes autenticados Agenda/Speaking contra API/DB; job remoto CI/auditoria. |
| Parcial, exige política/produto/integração | Avaliação de segurança e idade do Tutor; avaliação de pronúncia/ASR; conteúdo e vozes de Listening; provedores de música/licenças; modelo operacional/admin/auditoria; compartilhamento Rastro; observabilidade/backup e hosting. |
| Não autorizado nesta etapa | Push, merge para `main`, deploy, ativação de serviços pagos/provedores externos, provisionamento de usuário admin, uso de dados reais fora do ambiente autorizado. |

## 7. Retomada segura

1. Reabrir primeiro `codex/echoa-tutor-progress` e verificar `git status`, HEAD e branches; atualizar a referência remota e comparar antes de qualquer integração.
2. Não alterar o checkout original, o Tutor/Agenda staged/unstaged ou `stash@{0}` até a separação ser revista.
3. Ler este arquivo, `decisoes.md`, `EXECUTION_BACKLOG.md`, `IMPLEMENTATION_BACKLOG.md`, `EXECUTION_STATUS.md` e `QUALITY_REPORT.md`.
4. Executar primeiro as validações locais sem DB; para PostgreSQL, provar o isolamento e o nome exato `echoa_integration_test` antes de definir a connection string.
5. Escolher uma tarefa independente do backlog, fazer diff explícito, testar, documentar e criar commit local separado. Sem push/merge/deploy até autorização.
