# AtlasGG — Interactive Game Maps Platform

> **🌐 Demo ao Vivo (Cloudflare Pages):** [https://atlasgg-4te.pages.dev](https://atlasgg-4te.pages.dev)

Plataforma open-source, **100% gratuita**, **sem anúncios** e **sem paywalls** para mapas interativos de jogos com sincronização de save **100% client-side**.

> **Jogo Piloto:** *Grand Theft Auto III: The Definitive Edition* (suporte dual para saves `.sav` UE4 GVAS e `.b` clássico).

## Por que o AtlasGG?

| Dor da Comunidade | Referência | Solução AtlasGG |
| --- | --- | --- |
| Limite de 100 marcadores / paywall | MapGenie | **Rastreamento e perfis ilimitados grátis** |
| Anúncios cobrindo filtros | MapGenie | **Zero anúncios, UI cartográfica limpa** |
| Interface legada sem rota tática | GTASnP | **UI *Liberty Nocturne* + rota otimizada (TSP)** |
| App desktop/trainer obrigatório | Wand | **100% web, zero executáveis, zero risco** |
| Sem suporte a `.sav` DE (GVAS) | `jeanropke/GTA3Map` | **Parser dual `.sav` (GVAS) + `.b` no navegador** |

## Funcionalidades do Piloto (GTA III DE)

- **Save Sync 100% local (`< 5ms`)**: Arraste seu `GTA3sf1.sav` (ou `.b`) sobre o mapa — seu arquivo nunca sai do computador.
- **Save Demo Real**: Teste a sincronização instantaneamente em 1 clique ou baixe um `.sav` GVAS binário válido para arrastar e soltar.
- **Telemetria do Save**: Anel SVG de 100%, progresso por ilha (Portland / Staunton / Shoreside), dinheiro, última missão, saltos, rampages e pacotes.
- **Checklist Visual de Garagens Import/Export**: 39 veículos (Portland Crane 7, Portland Harbor 16, Shoreside Vale 16) sincronizados direto dos bitmasks do save.
- **Planejador de Rota Otimizada (Nearest-Neighbor TSP)**: Polilinha dourada ligando os próximos itens pendentes da categoria/ilha filtrada.
- **Alertas de Zonas Hostis & Perdíveis**: Avisos para regiões como Saint Mark's após *Sayonara Salvatore*.
- **Pinos Customizados + Notas + Deep-Links (`?marker=...`) + Múltiplos Perfis + Export/Import JSON**.
- **Atalhos de Teclado**: `/` (buscar), `H` (ocultar coletados), `R` (rota otimizada), `U` (importar save), `B` (alternar sidebar), `Esc` (fechar modais).
- **PT-BR & EN**: Alternância instantânea de idioma.

## Arquitetura Multi-Game

O motor central é agnóstico ao jogo. Cada título implementa `GameDefinition` em `src/games/<id>/` e é registrado em `src/games/registry.ts`.

## Desenvolvimento

```bash
pnpm.cmd install
node scripts/fetch-gta3-assets.mjs   # Baixa tiles e dados em domínio público (local)
pnpm.cmd run dev                     # Servidor local
pnpm.cmd run test                    # Testes unitários (Vitest)
pnpm.cmd run lint                    # ESLint
npx.cmd tsc --noEmit                 # Typecheck estrito
pnpm.cmd run build                   # Build de produção
```

## Deploy Gratuito

- **Primário (Recomendado):** **Cloudflare Pages** (banda estática ilimitada) — `wrangler.jsonc`, `public/_headers`, `public/_redirects`.
- **Alternativa:** **Vercel** (100 GB/mês Hobby) — `vercel.json`.

## Licença & Atribuições

Código licenciado sob [MIT](./LICENSE). Tiles e dados base do GTA III oriundos de `jeanropke/GTA3Map` (The Unlicense / Domínio Público). Consulte [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).
