# Echoa — decisões e opções para a próxima etapa

**Situação:** documento de decisão para a pausa de 12/12/2026. Estas recomendações mantêm o escopo do prompt mestre: finalizar o produto existente, preservar o trabalho e não declarar pronto antes das evidências.

## Decisões já firmadas

1. **Fonte de verdade e isolamento:** o repositório, seus contratos e testes definem o produto. Continuar no worktree `codex/echoa-tutor-progress`; não reconstruir em outra pasta nem integrar automaticamente ao checkout original, que contém Tutor/Agenda staged e unstaged e um stash a preservar.
2. **Git remoto:** `origin` conhecido localmente aponta para `33e44cd`, mas não houve fetch nesta auditoria. O branch de continuação tem 76 commits a mais que essa referência local. A próxima sessão deve atualizar e comparar refs antes de concluir o que já foi enviado. Nenhum push, merge para `main` ou deploy foi autorizado.
3. **Visual:** pixel art 2D premium, navy/ciano/azul/violeta, texto legível e molduras reutilizáveis. A primeira imagem é a referência principal do Dashboard; a segunda só complementa detalhes retrô. Não colocar widgets/capa de música no Dashboard e não substituir logo/mascote por arte genérica.
4. **Integridade pedagógica:** XP, nível e sequência são gamificação; não são fluência. Só evidência independente e suficiente pode apoiar estimativa provisória. Sem CEFR sem calibração; ausência de evidência é ausência/null, não zero.
5. **Conteúdo e privacidade:** continuar com atividades originais e resposta determinística enquanto políticas/provedores não forem aprovados. Speaking local pode gravar sem enviar áudio e não deve receber score de pronúncia inventado. Mensagens do Tutor não são persistidas nem enviadas a um LLM no estado atual.
6. **Segurança:** não expor rota/tela admin antes de haver processo confiável de grant/revoke, escopo operacional e auditoria. Não compartilhar dados com Rastro sem consentimento e autenticação cliente aprovados.
7. **Banco:** testes que apagam/recriam banco só podem usar o descartável `echoa_integration_test`, identificado explicitamente. Na pausa, a string de teste não está configurada e Docker Engine não responde; nenhum teste com banco deve ser tentado nesse ambiente.

## Próximas possibilidades e recomendação

| Ordem | Possibilidade | Recomendação e condição |
| --- | --- | --- |
| 1 | Confirmar a referência remota atual e proteger os worktrees | Ao retomar, atualizar refs sem integrar mudanças e comparar com os 76 commits locais; conferir `codex/echoa-autonomous-development` e os WIPs do checkout original. Não escolher merge/cherry-pick até entender commits duplicados e arquivos sobrepostos. |
| 2 | Fechar evidência de persistência e segurança | Executar testes de integração e fluxos autenticados somente no runner/serviço descartável confirmado. Prioridade alta: ownership, migrations, mesma sessão após revogação de role, Agenda e Speaking. Isso reduz risco real antes de novas integrações. |
| 3 | Prosseguir com funcionalidades locais seguras | Se o DB continuar indisponível, selecionar tarefa web/application que não exija DB: revisar rotas/estados responsivos e acessibilidade, ampliar material original ou fechar falha reproduzida. Manter conteúdo marcado como sintético e atualizar testes/documentação. |
| 4 | Completar operação administrativa | Primeiro decidir quem concede/remove admin, autenticação forte, motivo, validade/emergência, retenção e acesso a dados. Depois implementar auditoria append-only e testes 401/403/permitido. Até lá, não criar endpoint, tela ou mutação admin. |
| 5 | Decidir Tutor/voz/IA externos | Exige decisão de idade/menores, privacidade/base legal, retenção, internacionalização, dados enviados, custo, fallback e segurança. Até aprovação, manter provider sintético transparente e sem enviar dados reais. ASR não deve virar nota de pronúncia sem método validado. |
| 6 | Decidir integração real de Música | Avaliar direitos de áudio/letra/tradução/derivados/IA, termos da API, quotas e credenciais por provedor. Enquanto não aprovado, manter material original e síntese local; não fazer scraping. |
| 7 | Rastro | Aprovar propósito, campos, consentimento/revogação, menores, identidade opaca, retenção/deleção, autenticação cliente, cache e auditoria. O contrato em `docs/integrations/RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md` é somente proposta, não rota ou API implementada. |
| 8 | Preparação de produção | Antes de considerar hosting: definir proxy confiável, limite distribuído, gestão de secrets/auditoria dependências, threat model, observabilidade, backup RPO/RTO, teste de restore, acessibilidade assistiva manual e CI em runner. Deploy permanece separado e proibido sem autorização. |

### Ordem recomendada

1. Reauditar Git/remoto e WIPs.
2. Conseguir/confirmar um ambiente descartável de PostgreSQL e executar os testes críticos; se não houver, seguir por trabalho independente sem DB.
3. Corrigir gaps demonstrados por testes ou revisão visual/assistiva, um escopo por commit.
4. Resolver decisões humanas de administração, Tutor/IA, Música, Rastro e produção antes de habilitar suas integrações.
5. Fazer auditoria de release cobrindo requisitos do prompt mestre; não tratar builds verdes, mocks ou testes skipped como comprovação suficiente.

## Itens que não devem ser confundidos

- A branch local estar 76 commits à frente da ref remota **armazenada em cache** não prova que todos esses commits estejam no GitHub. O estado remoto atual é desconhecido até fetch/consulta posterior.
- Uma regressão escrita/compilada para PostgreSQL não equivale a um teste executado no banco.
- Synthetic E2E prova apresentação e wiring do cenário, não ownership/persistência real.
- Catálogo original e playback local não equivalem a integração licenciada com provedor musical.
- Tutor fixo com personalização opt-in não é LLM generativo nem certificação de segurança semântica.
- Um endpoint de liveness não comprova recuperação/restore nem readiness operacional completa.

## Referências de continuidade

- Estado e funcionamento: [`progresso.md`](progresso.md)
- Estado detalhado/pendências: [`EXECUTION_STATUS.md`](EXECUTION_STATUS.md), [`QUALITY_REPORT.md`](QUALITY_REPORT.md)
- Backlogs: [`EXECUTION_BACKLOG.md`](EXECUTION_BACKLOG.md), [`IMPLEMENTATION_BACKLOG.md`](IMPLEMENTATION_BACKLOG.md)
- Critérios visuais e integração: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), [`ADMINISTRATION_DESIGN.md`](ADMINISTRATION_DESIGN.md), [`RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md`](integrations/RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md)
