## Descrição

Resumo claro e objetivo das alterações realizadas.

## Tipo de Alteração

- [ ] `feat`: Nova funcionalidade
- [ ] `fix`: Correção de bug
- [ ] `docs`: Documentação / Obsidian
- [ ] `refactor`: Refatoração sem mudança de comportamento
- [ ] `test`: Testes unitários ou de integração
- [ ] `chore` / `ci`: Configuração, build ou CI

## Escopo / Jogo Afetado

Ex.: `save-parser`, `map-ui`, `gta3-de`, `hub`, `repo`

## Checklist de Governança (AtlasGG)

- [ ] Branch segue Git Flow (`feat/*`, `fix/*`, `docs/*`, etc.) e merge é `--no-ff`
- [ ] Commits seguem **Conventional Commits** (`tipo(escopo): descrição`)
- [ ] Zero uso de `any` (`npx tsc --noEmit` limpo)
- [ ] `pnpm run lint` sem erros
- [ ] `pnpm run test` com todos os testes passando
- [ ] `pnpm run build` concluído com sucesso
- [ ] Acessibilidade (WCAG AA) preservada em alterações de UI
- [ ] Vault do Obsidian atualizado se houve mudança arquitetural
