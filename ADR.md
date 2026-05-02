# Architecture Decision Records (ADR)

Registro de decisões arquiteturais do projeto **Pokémon Simulator**.
Cada ADR documenta uma decisão importante: o contexto, as alternativas consideradas e o motivo da escolha.

---

## ADR-001 — Electron como runtime desktop

**Status:** Aceito  
**Data:** 2025

### Contexto
O projeto precisa de um cliente desktop distribuível que tenha acesso ao sistema de arquivos (saves locais), funcione em Windows/Mac/Linux, e permita reuso de código web.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Godot 4** | Engine completa, exports nativas, bom para 2D | Linguagem GDScript/C#, ecossistema diferente, sem reuso de web stack |
| **Tauri** | Menor bundle (~3MB vs ~150MB), Rust backend | Rust é barreira de entrada, WebView nativo tem inconsistências entre SOs |
| **Web app puro** | Sem instalação, fácil deploy | Sem acesso a filesystem, auto-update complexo, UX inferior para jogo |
| **Electron** | Stack web completo, acesso a Node.js, ecossistema enorme | Bundle grande (~150MB), uso de RAM |

### Decisão
**Electron**. O custo do bundle é aceitável para um jogo. A stack web (React + TypeScript) é familiar, e ter Node.js no main process resolve saves, auto-update e recursos nativos sem fricção.

---

## ADR-002 — React + Vite como stack de UI

**Status:** Aceito  
**Data:** 2025

### Contexto
Escolher o framework de UI para o renderer process do Electron.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Vue 3** | Simples, boa DX, SFCs elegantes | Ecossistema menor para jogos, menos familiaridade |
| **Svelte** | Reatividade compile-time, levíssimo | Menos maduro para apps complexos, ecossistema menor |
| **HTML/CSS/JS puro** | Zero overhead, estilo Showdown | Difícil de escalar, sem componentização |
| **React + Vite** | Componentização madura, TS first-class, Vite HMR funciona no Electron, ecossistema enorme | Verbosidade, re-renders se mal gerenciado |

### Decisão
**React + Vite**. O Vite tem integração oficial com Electron via `electron-vite`. Hot reload funciona dentro da janela Electron em dev, o que acelera muito a iteração. React é familiar ao time.

---

## ADR-003 — Zustand para gerenciamento de estado

**Status:** Aceito  
**Data:** 2025

### Contexto
O jogo tem estado complexo: save do jogador, Pokémon no time, inventário, estado da batalha em andamento, configurações. Precisamos de um gerenciador de estado global.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Redux Toolkit** | Padrão de mercado, DevTools excelente, previsível | Boilerplate mesmo com RTK, overhead para um jogo |
| **Jotai** | Atômico, leve, bom TS | Pode fragmentar demais o estado do jogo |
| **Context API** | Nativo React, zero dependência | Re-renders globais, não escala bem para estado de batalha |
| **Zustand** | Minimal, sem boilerplate, funciona fora de React (para engine de batalha), TS excelente, persist middleware | Menos estruturado (pode ser visto como contras) |

### Decisão
**Zustand**. O ponto decisivo é que funciona **fora de React**: a engine de batalha (pura TypeScript) pode ler e escrever no store sem hooks, o que é essencial para o loop de batalha. O middleware `persist` serializa o save automaticamente.

Estrutura de stores:
```
usePlayerStore     — trainer, pokédex, badges, dinheiro
useTeamStore       — 6 Pokémon do time ativo
useBoxStore        — caixas de armazenamento
useInventoryStore  — itens, TMs, Mega Stones, Key Items
useBattleStore     — estado da batalha em andamento (não persiste)
useSettingsStore   — volume, idioma, preferências
```

---

## ADR-004 — Engine de batalha customizada em TypeScript

**Status:** Aceito  
**Data:** 2025

### Contexto
Precisamos de uma engine de batalha fiel à mecânica dos jogos principais (Gen 8 como baseline, atualizado para Gen 9 em ADR-026).

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **`@pkmn/sim`** (engine do Showdown) | Completa, testada, fiel à Smogon | Acoplada ao Showdown, difícil de customizar, licença restritiva para derivados |
| **`pokemon-showdown` fork** | Tudo pronto | Altamente acoplado, JS não tipado |
| **Engine custom TypeScript** | Controle total, totalmente tipada, testável unitariamente, extensível | Trabalho considerável para implementar corretamente |

### Decisão
**Engine customizada**. O projeto tem mecânicas que o Showdown não suporta (leveling, captura, Mega em single-player com save state). Implementar do zero permite testes unitários por sistema e adicionar mecânicas novas sem hackear código alheio.

A engine vive em `src/core/` e é **pura TypeScript sem dependências de UI** — pode rodar em Node.js para testes e no renderer para exibição.

Sistemas da engine (ordem de implementação):
1. `stats.ts` — cálculo de stats com EV/IV/Nature
2. `damage.ts` — fórmula de dano + modificadores
3. `moves.ts` — efeitos de moves
4. `battle.ts` — loop de turno
5. `capture.ts` — fórmula de captura
6. `exp.ts` — ganho de EXP e leveling
7. `evolution.ts` — condições de evolução

---

## ADR-005 — PokeAPI/sprites para assets visuais

**Status:** Aceito  
**Data:** 2025

### Contexto
Precisamos de sprites para todos os Pokémon: frente, costas, shiny, formas alternativas, ícones.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Sprites personalizados** | Únicos, sem risco legal | Anos de trabalho de artistas |
| **Rips de ROMs** | Alta qualidade, fiéis aos jogos | Direitos da Nintendo, risco legal alto |
| **PokeAPI/sprites (GitHub)** | Completo (Gen 1–9), gratuito, inclui shiny/back/formas/dream-world, manutenido pela comunidade | Qualidade variada por geração, sprites 2D (sem modelos 3D) |
| **Recursos do Smogon** | Alta qualidade para comp | Não inclui tudo, foco em frente apenas |

### Decisão
**PokeAPI/sprites** como fonte principal. O repositório `PokeAPI/sprites` no GitHub tem estrutura consistente e é amplamente usado por fangames. Para o cliente Electron, os sprites podem ser:
- Carregados sob demanda da CDN (fase 1, mais simples)
- Baixados em bundle selectivo (sprites dos Pokémon do time)

URL base: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/`

---

## ADR-006 — @pkmn/data para dados de Pokémon

**Status:** Aceito  
**Data:** 2025

### Contexto
Precisamos de dados completos: base stats, tipos, movesets por level, compatibilidade com TMs, catch rates, evolução, abilities.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **PokeAPI (REST)** | Oficial, completo | Requer requisições de rede, lento para consultas durante batalha |
| **JSON manual** | Controle total | Manutenção enorme, sujeito a erros |
| **`@pkmn/data`** | NPM, TypeScript-first, Gen 1–9, derivado dos dados do Showdown, zero network calls | Depende do ecossistema Smogon |
| **`pokedex-promise-v2`** | Wrapper do PokeAPI | Assíncrono, problemático em batalha |

### Decisão
**`@pkmn/data`**. É síncrono (dados in-memory), completamente tipado, e vem com utilitários para calcular stats, verificar learnsets e acessar dados de geração específica. Essencial para a engine de batalha funcionar sem async/await.

```typescript
import { Dex } from '@pkmn/data';
const dex = new Dex('gen9');
const charizard = dex.species.get('Charizard');
// charizard.baseStats, charizard.types, charizard.abilities...
```

---

## ADR-007 — Sistema de save com electron-store (fase 1)

**Status:** Aceito  
**Data:** 2025

### Contexto
Precisamos persistir o save do jogador localmente de forma confiável.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **SQLite (better-sqlite3)** | Queries, relacional, performático | Overkill para fase 1, binário nativo (rebuild ao atualizar Electron) |
| **IndexedDB** | Web API, sem dependência nativa | Vive no renderer, difícil de acessar no main process para backup |
| **JSON em disco (manual)** | Simples | Sem atomicidade, risco de corrupção em crash |
| **electron-store** | Wrapper seguro de JSON, escrita atômica, tipado com zod, acesso no main process | Não escala para milhares de Pokémon (fase 2 migra para nuvem) |

### Decisão
**electron-store** para fase 1. Escrita atômica previne corrupção. Fácil de migrar dados para PostgreSQL na fase 2 (o save é um JSON bem estruturado).

Na fase 2, o save é sincronizado com a nuvem e o electron-store serve como cache offline.

---

## ADR-008 — Arquitetura de telas (sem overworld)

**Status:** Aceito  
**Data:** 2025

### Contexto
Decidimos não ter mapa navegável. Precisamos de um sistema de navegação que seja intuitivo e não pareça "pobre" por ser baseado em menus.

### Decisão
**Hub de regiões → locais → ações**, navegado por React Router.

```
/world              — Mapa-menu: lista de regiões + locais disponíveis
/world/route/:id    — Tela de rota (wild encounters, itens no chão)
/world/city/:id     — Hub da cidade (Pokémon Center, Shop, Gym, etc.)
/battle/wild        — Batalha contra selvagem
/battle/trainer     — Batalha contra trainer/gym leader
/battle/raid/:id    — Tela de raid
/team               — Gerenciar time
/box                — PC Box
/pokemon/:id        — Detalhes do Pokémon (stats, moves, EV/IV)
/pokedex            — Pokédex
/bag                — Inventário
/settings           — Configurações
```

A `WorldScreen` exibe um "mapa visual estático" (imagem ou SVG da região) com pontos clicáveis para cada local — dá a sensação de exploração sem implementar um engine 2D completo.

---

## ADR-009 — Roadmap de fases

**Status:** Referência  
**Data:** 2025

### Fase 1 — Single Player (MVP)
- [ ] Setup: Electron + Vite + React + Zustand
- [ ] Core engine: stats, damage, moves básicos, battle loop
- [ ] BattleScreen com Canvas 2D + sprites
- [ ] Sistema de captura (encontros selvagens por rota)
- [ ] Leveling + evolução (por level e pedra)
- [ ] Save/load com electron-store
- [ ] Inventário básico: Poké Balls, itens de cura
- [ ] 8 Gyms com leaders e puzzles simples
- [ ] Team screen + Box screen
- [ ] Pokédex

### Fase 1.5 — Expansão Single Player
- [ ] TMs e Move Tutor
- [ ] Mega Evolução (Mega Stone + Mega Ring)
- [ ] Raids single player (com NPCs aliados)
- [ ] Lendários via Raid (Rayquaza, Mewtwo, Lugia...)
- [ ] Breeding básico (Day Care)
- [ ] Abilities completas
- [ ] Weather e terrain

### Fase 2 — Online
- [ ] Backend: Node.js + Fastify + PostgreSQL + Redis
- [ ] Autenticação: conta + OAuth (Discord/Google)
- [ ] Saves na nuvem (sync com electron-store local)
- [ ] Batalhas PvP em tempo real (Socket.IO)
- [ ] Matchmaking + ranking
- [ ] Trading (troca de Pokémon)
- [ ] Raids multiplayer (até 4 jogadores)

---

## ADR-010 — Mega Evolução: mecânica e implementação

**Status:** Aceito  
**Data:** 2025

### Contexto
Mega Evolução é um sistema que diferencia este projeto do Showdown. Precisa ser fiel aos jogos principais.

### Decisão
**Modelo fiel ao jogo original:**

1. O trainer precisa ter o **Mega Ring** (Key Item desbloqueado após derrotar o 4º Gym)
2. O Pokémon precisa segurar a **Mega Stone** correta (ex: Charizardite X/Y)
3. Durante a batalha, o botão "Mega" aparece ao selecionar move — usa a mega naquele turno
4. A Mega Evolução é **revertida ao fim da batalha** (não persiste no save)
5. Apenas **1 Mega por batalha** por trainer
6. Mega Stones são obtidas: exploração de rotas, drops de raids, NPCs em cidades

Implementação: `useBattleStore.megaUsed: boolean` + `PokemonInstance.heldItem` + lookup em `megaStones` no `@pkmn/data`.

---

*Ultima atualizacao: abril/2026*
*Proximo ADR a definir: sistema de audio*

---

## ADR-011 — Engine de batalha: event-driven, sem side effects

**Status:** Aceito  
**Data:** 2025

### Contexto
A engine precisa ser testável, desacoplada da UI e determinística. Jogos Pokémon têm lógica de batalha extremamente complexa — se acoplar ao React vai impossibilitar testes unitários.

### Decisão
`resolveTurn(state, actions) → { newState, events }` — função pura. Nenhum efeito colateral. A UI recebe a lista de `BattleEvent[]` e os anima em sequência. Durante animações, o input do jogador fica desabilitado.

**Consequência:** a engine pode ser testada com Jest sem browser, sem React, sem Canvas. Um turno de batalha inteiro é um teste de 3 linhas.

---

## ADR-012 — Canvas 2D para renderização de batalha + React para HUD

**Status:** Aceito  
**Data:** 2025

### Contexto
Precisamos de animações suaves (shake, flash, tween de sprites) e ao mesmo tempo de UI reativa (HP bar animada, menu de ações).

### Decisão
**Dois layers sobrepostos:**
- `<canvas>` (z-index 0): sprites e efeitos de animação — controlado por `BattleRenderer`
- `<div>` React (z-index 1, pointer-events nas regiões de UI): HUD, HP bars, menus

HP bars animam via CSS `transition` (mais suave que Canvas para esse caso). Sprites animam via `requestAnimationFrame` no Canvas. Os dois layers nunca disputam o mesmo elemento.

**Alternativa rejeitada:** PixiJS ou Phaser — overhead desnecessário para o que é essencialmente sprite 2D estático com tweens simples.

---

## ADR-013 — HashRouter obrigatório no Electron

**Status:** Aceito  
**Data:** 2025

### Contexto
React Router no Electron não pode usar `BrowserRouter` porque não há servidor HTTP para servir `index.html` em rotas aninhadas. Uma navegação para `/game/battle/wild` resultaria em "arquivo não encontrado".

### Decisão
**`HashRouter`** — rotas ficam no fragment: `file:///app/index.html#/game/battle/wild`. Funciona nativamente com o protocolo `file://` do Electron. Zero configuração no main process.

**Alternativa considerada:** Electron `protocol.registerFileProtocol` com BrowserRouter — funciona mas adiciona complexidade desnecessária.

---

## ADR-014 — Versionamento de save com migrations

**Status:** Aceito  
**Data:** 2025

### Contexto
O schema do SaveFile vai evoluir (novos campos, sistemas novos). Saves antigos precisam continuar funcionando.

### Decisão
Cada `SaveFile` tem um campo `version: number`. Ao carregar, um pipeline de migrations transforma o save da versão antiga para a atual, aplicando uma função por versão. Cada migration é pequena e focada. Saves nunca são perdidos por incompatibilidade.

**Regra:** nunca remova um campo em uma migration — marque como `deprecated` e ignore. Remoção só em major versions com aviso ao usuário.

---

## ADR-015 — preload.ts como único contrato de IPC

**Status:** Aceito  
**Data:** 2025

### Contexto
Electron permite `nodeIntegration: true` que dá acesso total ao Node.js no renderer — é uma vulnerabilidade de segurança grave (XSS poderia executar código nativo).

### Decisão
`nodeIntegration: false` + `contextIsolation: true` (padrões seguros do Electron moderno). O `preload.ts` é o único ponto de contato, expondo uma API mínima e tipada via `contextBridge`. O renderer nunca vê `require`, `fs`, ou `ipcRenderer` diretamente.

O `preload.ts` é o **contrato público** entre main e renderer — se não está no preload, o renderer não pode fazer. Isso força a pensar duas vezes antes de expor algo.

---

## ADR-016 — Dados estáticos (@pkmn/data) vs dados dinâmicos (JSONs locais)

**Status:** Aceito  
**Data:** 2025

### Contexto
Há dois tipos de dados: os que vêm dos jogos oficiais (base stats, moves, tipos) e os que são design choices do nosso jogo (encounter tables, gym leaders, loot de raids).

### Decisão
**Separação total:**
- `@pkmn/data` para tudo oficial — nunca duplicar base stats num JSON próprio
- JSONs em `src/data/` para design do jogo — nunca colocar lógica de batalha nesses JSONs, só dados declarativos
- `DataService` singleton como única interface — componentes nunca importam JSONs diretamente

**Motivo:** se um dia quisermos suportar Gen 9 ou uma gen customizada, só precisamos atualizar o `DataService`, não varrer todos os componentes.

---

## ADR-017 — Abilities: hook architecture, não if-chains

**Status:** Aceito  
**Data:** 2025

### Contexto
O jogo vai implementar todas as abilities dos jogos oficiais. São mais de 300. Colocar `if (ability === 'x')` espalhados pela engine é insustentável — qualquer nova ability exige editar múltiplos arquivos, e bugs cruzados são inevitáveis.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **if-chains inline** | Simples para começar | Impossível de manter com 300+ abilities, sem isolamento |
| **Subset curado** | Menos trabalho inicial | Jogo incompleto, difícil de expandir depois |
| **Hook system** | Cada ability em arquivo próprio, testável isoladamente, engine nunca muda para adicionar ability | Mais setup inicial |

### Decisão
**Hook system**: a engine expõe ~25 pontos de interceptação (onSwitchIn, modifySpeed, modifyBasePower, onDamageTaken, etc.). Cada ability implementa só os hooks que precisa. Um `AbilityRegistry` mapeia ability ID → handlers. A engine chama os hooks na ordem correta.

**Consequência direta:** adicionar Intimidate, Protean, Magic Guard ou qualquer ability futura de Gen 10 nunca toca o código da engine. É criar um arquivo novo e registrar no Registry.

---


## ADR-018 — Move flags: comportamento declarativo em JSON

**Status:** Aceito  
**Data:** 2025

### Contexto
Moves têm comportamentos especiais radicalmente diferentes: Outrage trava por 2-3 turnos e confunde, Fly fica invulnerável no turno de carga, U-turn força troca após dano, Pursuit dobra BP contra quem está trocando. São dezenas de comportamentos.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **case-by-case no código** | Direto, sem abstração | `if (move.id === 'outrage')` em 5 lugares diferentes, impossível de auditar |
| **Flags declarativas no JSON** | Move data-driven, engine lê flags e executa handlers genéricos, auditável | Requer design cuidadoso das flags para cobrir todos os casos |

### Decisão
**Flags declarativas**: cada move tem um array `flags: MoveFlag[]` no JSON. A engine tem `flagHandlers.ts` com handlers para cada flag executados em momentos determinísticos (pre-move, post-move, end-of-turn). O JSON nunca contém lógica — só declarações.

**Exemplo:** Outrage tem `flags: ['lock']` e `effect: { chance: 100, volatile: 'confusion', onlyIfFlag: 'lock' }`. O handler de `'lock'` gerencia o estado de trava e chama o effect quando os turnos acabam. Nenhuma menção a "outrage" no código da engine.

**Pursuit** é o único caso especial que exige lógica no sort de prioridade (verificar se oponente está trocando no mesmo turno) — documentado explicitamente como exceção.

---

## ADR-019 — Itens: mesma interface de hooks das abilities (BattleEntityHooks)

**Status:** Aceito  
**Data:** 2025

### Contexto
Held items precisam interceptar os mesmos momentos da batalha que abilities (modificar dano, reagir a eventos, end-of-turn). A questão era se teriam sistema próprio ou compartilhariam a interface.

### Decisão
**Interface unificada `BattleEntityHooks`**. Ability e HeldItem implementam o mesmo contrato. A engine chama ability primeiro, item depois em cada hook. O `HeldItemRegistry` é análogo ao `AbilityRegistry`.

**Consequência:** a engine tem um único `runModifyHook` / `runEventHook` que compõe os dois. Adicionar um novo held item é idêntico a adicionar uma nova ability — cria arquivo, registra no registry.

**Choice lock** é implementado via hooks `onMoveChosen` + `preventMoveSelection`, sem lógica especial na engine.

---

## ADR-020 — Berries: consumo via estado, Recycle/Harvest completos

**Status:** Aceito  
**Data:** 2025

### Contexto
Berries são held items que se autodestroem. Recycle e Harvest dependem de saber qual berry foi consumida.

### Decisão
`ActivePokemon` tem dois campos extras: `consumedBerry` (limpo no fim da batalha ou ao trocar) e `lastConsumedItem` (persiste para Recycle). Ao ativar, a berry chama `consumeBerry(ctx)` que zera o `heldItem` e popula esses campos.

Natural Gift usa uma tabela declarativa `naturalGiftData` para determinar tipo e poder por berry — zero lógica hardcoded na engine. Recycle é um move com efeito especial. Harvest é uma ability com hook `onEndOfTurn`.

---

## ADR-021 — Itens de batalha do trainer não usam hooks

**Status:** Aceito  
**Data:** 2025

### Contexto
Potions, Revives e X Items são usados como **ação de turno** pelo trainer, não passivamente pelo Pokémon. O sistema de hooks (que opera no Pokémon) não se aplica.

### Decisão
`TrainerItemRegistry` separado com interface `{ canUse, apply }`. `canUse` valida pré-condições (HP não cheio para Potion, desmaiado para Revive). `apply` retorna `BattleEvent[]` — mesma convenção da engine.

**Restrição de jogo:** `BattleConfig.allowTrainerItems: false` em batalhas de Gym Leader e Raids — configurado no JSON de cada gym/raid.

---

## ADR-022 — SOLID seletivo: aplicar onde a complexidade justifica

**Status:** Aceito  
**Data:** 2025

### Contexto
O projeto é desenvolvido solo com assistência de AI (Copilot/Continue). Overengineering tem custo duplo: tempo de implementação e tokens de contexto para a IA.

### Decisão
**SOLID aplicado cirurgicamente:**
- **SRP sempre** — arquivos pequenos e focados performam melhor com AI
- **OCP na engine** — hook system é open/closed por design
- **LSP implícito** — via interface `BattleEntityHooks`
- **ISP por padrão** — todos os hooks são opcionais
- **DIP só com múltiplas implementações reais** — `OpponentStrategy` sim, `ISpriteLoader` não

**Anti-patterns proibidos:** God objects, barrel exports gigantes (`export * from`), interfaces abstratas sem segunda implementação, comentários que explicam o quê (só o porquê).

---

## ADR-023 — Testes só em src/core, com Vitest

**Status:** Aceito  
**Data:** 2025

### Contexto
Testes têm custo de tokens e manutenção. Solo dev precisa de ROI claro em cada teste escrito.

### Decisão
**Testar apenas `src/core/`** — lógica pura sem UI. Foco em: fórmula de dano, fórmula de captura, abilities críticas (Intimidate, Multiscale, etc.), migração de saves.

**Não testar:** componentes React, animações, navegação — bugs são imediatamente visíveis na UI.

**Vitest** (não Jest): integrado ao Vite sem config extra, mesma velocidade de HMR.

**Regra de bolso:** se um bug naquele código pode ficar escondido por dias sem aparecer na UI → escreve teste. Se quebrou e você viu na hora → não vale o esforço.

---

## ADR-024 — TMs não consumíveis (Gen 5+)

**Status:** Aceito  
**Data:** 2026

### Contexto
TMs são usadas com frequência para montar movesets. Se forem consumíveis (Gen 1–4), o jogador fica com medo de “gastar errado”, o que trava a experimentação. Para um jogo single-player focado em progressão, queremos reduzir fricção e incentivar testes.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Consumíveis (Gen 1–4)** | Valoriza escolhas, limita abuso | Fricção alta, reforça medo de errar, exige grind | 
| **Não consumíveis (Gen 5+)** | UX moderna, incentiva experimentação | Exige balancear economia/raridade por outros meios |
| **Configurável por modo** | Flexível | Mais complexidade de UI e balanceamento |

### Decisão
**TMs não consumíveis**. Cada TM desbloqueada fica disponível de forma ilimitada. O balanceamento vem de disponibilidade (lojas/quests/gyms), preço e progressão por badges.

---

## ADR-025 — Sprites pre-bundle (offline-first)

**Status:** Aceito  
**Data:** 2026

### Contexto
O app precisa funcionar 100% offline e com latência zero no carregamento de sprites. Dependência de CDN cria risco de falhas e atraso perceptível em batalhas.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **CDN on-demand** | Bundle pequeno, updates leves | Depende de rede, latência, falhas offline |
| **Pre-bundle completo** | Offline total, sprites instantâneos | Instalador maior, updates pesados |
| **Híbrido (time local + resto CDN)** | Reduz tamanho e latência crítica | Lógica extra de cache e fallback |

### Decisão
**Pre-bundle completo** dos sprites (PokeAPI/sprites) junto com o app. Em dev, pode-se apontar para CDN para evitar bundle enorme.

**Consequência:** aumento do tamanho do instalador e da atualização, mas a experiência offline e a fluidez de batalha ficam consistentes.

---

## ADR-026 — Engine Gen 9 baseline + flags de mecânicas

**Status:** Aceito  
**Data:** 2026

### Contexto
O projeto quer suportar conteúdos de todas as gerações, mas sem forkar a engine por gen. Precisamos de uma base moderna e extensível para adicionar mecânicas novas (Mega, Z-Move, Dynamax, Tera) com o mínimo de retrabalho.

### Alternativas consideradas
| Alternativa | Prós | Contras |
|---|---|---|
| **Engine por geração** | Fidelidade histórica alta | Código duplicado, QA pesado, evolução lenta |
| **Baseline moderno sem flags** | Simples | Difícil adaptar mecânicas específicas |
| **Baseline Gen 9 + flags** | Escalável, adiciona mecânicas sem forkar | Não simula 100% das regras antigas |

### Decisão
**Baseline Gen 9 + flags de mecânicas.** A engine segue regras Gen 9 por padrão e usa um `BattleRules` para habilitar/desabilitar sistemas (Mega, Z-Move, Dynamax, Tera, etc.). Dados continuam vindo do `@pkmn/data` com todas as gerações.

**Observação:** simulação fiel de regras antigas (Gen 1–7) pode ser adicionada depois como “gen target”, mas não é requisito inicial.
