# Pokémon Simulator — Contexto do Projeto (LLM Reference)

> Cole este arquivo inteiro no início de qualquer conversa com uma IA sobre este projeto.
> Ele serve como memória persistente e contexto técnico.

---

## O que é este projeto?

Um simulador de Pokémon completo para desktop, distribuído via **Electron**, com foco em progressão single-player (fase 1) e multiplayer online (fase 2). A proposta é ser o que o **Pokémon Showdown** é para batalhas competitivas, mas com toda a camada de RPG: captura, EV/IV, leveling, itens, Mega Evolução, Gyms, Raids e lendários.

Não há mapa navegável (overworld). Toda a navegação é por **menus e telas** (ex: escolher rota, entrar em cidade, iniciar batalha), o que mantém o escopo viável e o foco no core loop do jogo.

---

## Stack técnica

### Cliente (Electron)
- **Electron** + **Vite** + **React** (TypeScript)
- Renderer process: toda a UI, Canvas 2D para batalha e sprites
- Main process: saves em disco, auto-updater, tray icon
- IPC via `contextBridge` + `preload.ts` (sem `nodeIntegration`)
- Estado global: **Zustand** (leve, sem boilerplate)
- Roteamento de telas: **React Router** (hash mode, compatível com Electron)
- Estilização: **Tailwind CSS** + tokens customizados

### Backend (Fase 2 — Online)
- **Node.js** + **Fastify** (API REST)
- **Socket.IO** (batalhas em tempo real)
- **PostgreSQL** (contas, Pokémon, saves na nuvem)
- **Redis** (sessões, ranking, matchmaking)
- **S3/R2** (sprites e assets, servidos via CDN)

### Assets
- Sprites: **PokeAPI Sprites** (GitHub: `PokeAPI/sprites`) — pre-bundled no app para offline (CDN opcional em dev), 1000+ Pokémon, formas, shiny, back sprites
- Dados de Pokémon (base stats, moves, learnsets): **`@pkmn/data`** ou JSON do PokeAPI
- Áudio: cries do PokeAPI, músicas de batalha (livre de direitos ou compostas)

---

## Estrutura de pastas (cliente)

```
src/
  core/           # Lógica pura (sem UI): batalha, captura, EV/IV, exp
    battle/
    pokemon/
    items/
    moves/
  store/          # Zustand stores
  screens/        # Telas principais (React components)
    WorldScreen/    # Mapa de menus (rotas, cidades)
    BattleScreen/
    TeamScreen/
    BoxScreen/
    ShopScreen/
    GymScreen/
    RaidScreen/
  components/     # Componentes reutilizáveis
    PokemonSprite/
    BattleHUD/
    TypeBadge/
    StatBar/
  assets/         # Sprites cacheados localmente
  hooks/          # Custom hooks React
  utils/
electron/
  main.ts
  preload.ts
```

---

## Sistemas do jogo (fase 1 — single player)

### Progressão do trainer
- Nível do trainer (badge count ou XP próprio)
- Pokédex (visto / capturado)
- Dinheiro (Pokédollars)
- Inventário: Poké Balls, itens de cura, TMs, Hold Items, Key Items, Mega Stones

### Pokémon
- **EV/IV completo**: cada Pokémon tem 6 IVs (0–31) gerados no encontro e 6 EVs acumulados em batalha
- **Nature**: afeta multiplicadores de stat (+10% / -10%)
- **Ability**: habilidades primária e secundária, Hidden Ability (rara)
- **Moveset**: 4 moves, aprendidos por level-up ou TM
- **Held items**: afetam batalha e alguns evoluem Pokémon
- **Happiness**: impacta certas evoluções e moves (Return, Frustration)
- **Forma alternativa**: Mega Evolução, formas regionais (Alola, Galar, Hisui)

### Batalha
- Engine de batalha fiel aos jogos principais (Gen 9 como base)
- Turnos simultâneos (escolha de ação → resolução por prioridade/Speed)
- Cálculo de dano: `((2*Level/5+2) * Power * Atk/Def / 50 + 2) * modifiers`
- Status conditions: burn, poison, paralysis, sleep, freeze, confusion, flinch
- Weather: sun, rain, sand, hail (e suas versões extremas)
- Terrain: electric, grassy, misty, psychic
- Modificadores de stat: +1/+2/+3 (até +6/-6)
- Críticos: Gen 6+ (1/24 base, ratios por move)
- STAB, type effectiveness (imune/0.25/0.5/1/2/4)

### Captura
- Fórmula oficial de captura rate com modificadores de Poké Ball
- Pokémon selvagens encontrados por rota (encounter table configurável)
- Taxa de shiny: 1/4096 (base), boosted por Shiny Charm
- Encontros especiais: horário do dia, clima in-game, itens na rota

### Evolução
- Por level (com ou sem condição: day/night, happiness, held item)
- Por pedra (Fire Stone, Thunder Stone, etc.)
- Por troca (com ou sem held item)
- Por Mega Stone + Mega Ring (durante batalha, reversível ao fim)
- Formas regionais: depende do jogo/região de origem (config do save)

### TMs e Move Tutor
- TMs: 100 TMs disponíveis, infinitos (Gen 5+), nao consumiveis
- Move Tutor: NPCs em cidades ensinam moves por Shards/dinheiro
- Egg Moves: Pokémon gerados/capturados podem ter egg moves aleatórios conforme learnset

### Gyms
- 8 gyms com leader, tema de tipo, badge e recompensa de TM
- Badge progressão desbloqueia evolução por troca e obediência de Pokémon de alto nível
- Gym puzzle: sequência de batalhas contra trainers antes do leader
- Rematch disponível após certo ponto da história

### Raids
- Inspiradas nas Max Raids do Sword/Shield e Tera Raids do Scarlet/Violet
- Pokémon lendário ou raro com HP multiplicado e escudo de fase
- 1 a 4 jogadores (fase 1: 1 jogador com 3 NPCs aliados)
- Recompensa: chance de captura única, TMs raros, itens exclusivos
- Exemplos: Rayquaza (Sky Pillar Raid), Mewtwo (Lab Raid), Lugia (Whirl Islands Raid)

---

## Decisões técnicas já tomadas

| Decisão | Escolha | Motivo |
|---|---|---|
| Desktop client | Electron | Reutiliza stack web, acesso ao filesystem |
| UI framework | React + Vite | Ecossistema rico, hot reload funciona no Electron |
| Estado | Zustand | Simples, sem boilerplate de Redux |
| Sprites | PokeAPI/sprites (pre-bundled offline-first) | Offline total, sprites instantaneos |
| Dados Pokémon | @pkmn/data | Tipado, completo até Gen 9, leve |
| Engine de batalha | Custom (TypeScript, Gen 9 + flags) | Controle total e escalavel por mecanicas |
| TMs | Nao consumiveis (Gen 5+) | UX moderna, menos friccao |
| Save local | electron-store (JSON) | Simples, funciona no main process |
| Fase 2 backend | Node.js + Fastify | Mesmo ecossistema JS |

---

## O que NÃO está no escopo (fase 1)

- Mapa overworld navegável
- Multiplayer / batalhas PvP online
- Breeding (pode entrar na fase 1.5)
- Grand Festival / Contests
- Pokémon-Amie / Refresh / camp

---

## Como conversar com IA sobre este projeto

Quando for pedir ajuda, forneça contexto relevante como:
- Em qual sistema está trabalhando (`core/battle`, `screens/BattleScreen`, etc.)
- Se é lógica pura (sem React) ou componente de UI
- Se é fase 1 (single player) ou fase 2 (online)

Exemplos de prompts úteis:
- "Estou implementando o sistema de EV/IV em `src/core/pokemon/stats.ts`. A interface `PokemonInstance` tem..."
- "Preciso calcular a fórmula de captura em TypeScript. O Pokémon tem catchRate X, HP atual Y, HP máx Z, usando uma Ultra Ball..."
- "Estou na `BattleScreen` e preciso animar o sprite do oponente quando toma dano. Usando Canvas 2D..."

---

## Regras de desenvolvimento (para a IA seguir sempre)

### Arquitetura — não inventar, seguir o padrão

Antes de gerar qualquer código, perguntar: **esse padrão já existe no projeto?**

- Nova ability → implementa `BattleEntityHooks`, registra em `AbilityRegistry`
- Novo held item → implementa `BattleEntityHooks`, registra em `HeldItemRegistry`
- Nova berry → usa `consumeBerry(ctx)`, segue padrão de `SitrusBerry` ou `LumBerry`
- Novo move especial → adiciona flag em `MoveFlag`, handler em `flagHandlers.ts`
- Nova tela → pasta em `src/screens/XxxScreen/`, registra rota em `App.tsx`

**Nunca criar nova abstração (interface, classe, factory) sem ser pedido explicitamente.**

### Tamanho de arquivo

- Arquivo com mais de 150 linhas → perguntar se deve quebrar antes de continuar
- Função com mais de 30 linhas → provavelmente pode ser extraída
- Switch/case com mais de 8 casos em tela React → ok, não precisa de Strategy Pattern

### Tipos

- Nunca usar `any` — se não sabe o tipo, usar `unknown` e fazer type guard
- Preferir tipos específicos do projeto (`Stat`, `Type`, `PersistentStatus`) a `string`
- Inferência do TypeScript é suficiente na maioria dos casos — não anotar o óbvio

### Comentários

```typescript
// ❌ Não fazer — explica o quê (o código já diz)
// Calcula o dano
const dmg = calcDamage(...)

// ✅ Fazer — explica o porquê (contexto não óbvio)
// Gen 6+: críticos ignoram drops do atacante e boosts do defensor
const atkForCrit = isCritical ? baseAtk : modifiedAtk
```

### Imports

- Sem barrel exports (`export * from`) — imports explícitos
- Imports de `src/core/` em componentes React sempre via hook intermediário (`useBattle`, etc.)
- Componentes React nunca importam diretamente de `src/core/battle/`

### Convenções de nomenclatura

```
useXxxStore      → Zustand stores
XxxScreen        → telas (componentes de rota)
XxxHooks         → interfaces de hooks (BattleEntityHooks)
xxxRegistry      → objetos Registry (AbilityRegistry, HeldItemRegistry)
calcXxx          → funções de cálculo puro (calcDamage, calcCaptureRate)
handleXxx        → handlers de eventos/flags
makeXxx          → factories (makeXItem, makePinchStatBerry)
```
