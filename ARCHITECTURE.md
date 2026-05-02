# Architecture Deep Dive

Documento técnico aprofundado de cada sistema do **Pokémon Simulator**.
Complementa o ADR.md com diagramas de fluxo, estruturas de dados e decisões de implementação.

---

## 1. Engine de Batalha

### Princípio fundamental
A engine é **pura TypeScript, zero UI, zero efeitos colaterais externos**. Ela recebe um estado, recebe ações, e retorna um novo estado + lista de eventos. A UI consome os eventos para animar. Isso torna a engine 100% testável e desacoplada do React/Canvas.

### Arquitetura Event-Driven

```
BattleState + [Action, Action]
        │
        ▼
  resolveTurn()
        │
        ▼
  [BattleEvent, BattleEvent, ...]   ← fila de eventos
        │
        ▼
  novo BattleState
```

A UI não sabe *como* a batalha funciona. Ela só sabe *o que aconteceu* (eventos) e *qual o estado atual*.

### BattleRules (baseline Gen 9 + flags)

A engine segue regras Gen 9 por padrão. Para suportar mecânicas de diferentes gerações sem forkar código, cada batalha recebe um objeto `BattleRules` que habilita ou desabilita features (Mega, Z-Move, Dynamax, Tera, etc.). Os dados de espécies e moves continuam vindo do `@pkmn/data` para todas as gerações.

```typescript
interface BattleRules {
  baseGen: 9
  allowMega: boolean
  allowZMoves: boolean
  allowDynamax: boolean
  allowTera: boolean
}
```

O `BattleState` carrega essas regras para que a engine e a UI usem a mesma configuração (ex: exibir ou ocultar o botão de Mega/Tera).

### Estruturas de dados principais

```typescript
// Estado completo de uma batalha (serializable)
interface BattleState {
  turn: number
  rules: BattleRules
  phase: 'choosing' | 'resolving' | 'switching' | 'ended'
  weather: Weather | null
  weatherTurnsLeft: number
  terrain: Terrain | null
  terrainTurnsLeft: number
  sides: [BattleSide, BattleSide]   // [player, opponent]
  log: BattleEvent[]                 // histórico completo
  winner: 'player' | 'opponent' | null
}

interface BattleSide {
  trainer: TrainerInfo
  active: ActivePokemon           // Pokémon em campo
  bench: PokemonInstance[]        // restante do time
  statStages: StatStages          // +1/+2... por stat (reseta ao sair)
  volatileStatus: VolatileStatus[] // confusão, flinch, etc. (não persiste)
  megaUsed: boolean
}

interface ActivePokemon {
  instance: PokemonInstance       // referência ao Pokémon real (com EVs, IVs, etc.)
  currentHP: number               // HP atual em batalha
  status: PersistentStatus | null // burn, poison, sleep...
  sleepTurns: number
  chosenAction: BattleAction | null
}

// Ação escolhida pelo jogador ou IA
type BattleAction =
  | { type: 'move'; moveIndex: 0|1|2|3; mega: boolean }
  | { type: 'switch'; benchIndex: number }
  | { type: 'item'; itemId: string; targetSlot: number }
  | { type: 'run' }

// Evento emitido pela engine — a UI os consome em sequência
type BattleEvent =
  | { type: 'damage';      side: Side; amount: number; effectiveness: Effectiveness }
  | { type: 'heal';        side: Side; amount: number }
  | { type: 'faint';       side: Side }
  | { type: 'move_used';   side: Side; moveName: string }
  | { type: 'status_set';  side: Side; status: PersistentStatus }
  | { type: 'stat_change'; side: Side; stat: Stat; stages: number }
  | { type: 'weather_set'; weather: Weather }
  | { type: 'mega_evolve'; side: Side; species: string }
  | { type: 'capture';     success: boolean; shakes: 0|1|2|3 }
  | { type: 'switch_in';   side: Side; species: string }
  | { type: 'message';     text: string }
  | { type: 'battle_end';  winner: Side }
```

### Loop de turno (resolveTurn)

```
resolveTurn(state, playerAction, opponentAction):

1. PRIORITY SORT
   - Ações de run/switch têm prioridade máxima
   - Moves ordenados por: priority do move → Speed (com tie-break aleatório)
   - Trick Room inverte o Speed

2. PARA CADA AÇÃO (em ordem de prioridade):
   a. Verificar se o Pokémon ainda está em campo (pode ter desmaiado)
   b. Se switch → executar troca, emitir switch_in
   c. Se item  → aplicar efeito do item
   d. Se move  → resolveMove()

3. END-OF-TURN EFFECTS (ordem fixa da Gen 9):
   - Weather damage (sandstorm, hail)
   - Terrain tick
   - Burn damage (1/16 HP)
   - Bad poison escalation
   - Leech Seed drain
   - Aqua Ring / Ingrain heal
   - Leftovers / Black Sludge
   - Speed Boost / Moody
   - Perish Song countdown
   - Wish resolution

4. CHECK FAINT → prompt switch se necessário

5. CHECK WIN CONDITION
```

### resolveMove em detalhe

```
resolveMove(state, side, moveId, targetSide, isMega):

1. Se mega=true e ainda não usou → aplicar Mega Evolução
   - Trocar species para mega form
   - Recalcular stats (novo base stats + mesmos EVs/IVs/Nature)
   - Emitir mega_evolve event
   - Pode mudar ability e tipo

2. ACCURACY CHECK
   - Se move.accuracy !== true (sempre acerta):
     roll = random(1, 100)
     threshold = move.accuracy * (accuracyStage[side] / evasionStage[target])
     Se roll > threshold → emitir message('It missed!'), return

3. CALCULAR DANO (se move.category !== 'status'):
   base = calcDamage(attacker, defender, move, state)
   
4. APLICAR EFEITOS SECUNDÁRIOS do move (chance-based ou garantidos)

5. EMITIR EVENTOS na ordem correta

---

calcDamage(attacker, defender, move, state):
  L = attacker.level
  A = stat relevante (Attack ou SpAtk, com stage modifier)
  D = stat relevante (Defense ou SpDef, com stage modifier)
  
  base = floor(floor(floor(2*L/5 + 2) * move.basePower * A/D) / 50) + 2
  
  // Modificadores (multiplicados na ordem):
  × targets    (0.75 se multi-target, 1.0 otherwise)
  × weather    (1.5 se sun+Fire ou rain+Water; 0.5 oposto)
  × critical   (1.5 se crítico, Gen 6+)
  × random     (random entre 0.85 e 1.00)
  × stab       (1.5 se tipo do move = tipo do attacker; 2.0 com Adaptability)
  × type1      (effectiveness contra tipo 1 do defender)
  × type2      (effectiveness contra tipo 2, se houver)
  × burn       (0.5 se attacker está queimado e move é físico)
  × screens    (0.5 se Reflect/Light Screen ativo, 0.66 em Double Battle)
  
  return floor(base × todos_modificadores)
```

### IA do Oponente (single player)

Três níveis configuráveis por trainer/gym leader:

```typescript
type AILevel = 'random' | 'smart' | 'optimal'

// random: escolhe move aleatório (wild Pokémon, trainers iniciais)
// smart:  prefere STAB, não usa moves sem efeito, troca se em desvantagem clara
// optimal: minimax simplificado, considera EVs/naturezas, usa itens estrategicamente
```

---

## 2. Sistema de Dados

### Princípio
Dados do jogo ficam em **duas camadas**:
- **Estática** (`@pkmn/data`): tudo que vem dos jogos oficiais — base stats, learnsets, tipos, etc.
- **Dinâmica** (JSON local): dados customizados do *nosso* jogo — encounter tables, gym leaders, Raid configs, loot tables, TM list, preços de shop.

Nunca misture as duas. Dados dinâmicos referenciam dados estáticos por `speciesId` (string, ex: `"charizard"`).

### Estrutura de arquivos

```
src/data/
  encounters/
    route-1.json
    route-2.json
    ...
  gyms/
    gym-1-brock.json
    gym-2-misty.json
    ...
  raids/
    rayquaza.json
    mewtwo.json
    lugia.json
    ...
  shops/
    pokemart-basic.json
    celadon-dept.json
  world/
    regions.json       ← lista de regiões e seus locais
    locations.json     ← locais com metadados (nome, tipo, desbloqueio)
  items/
    held-items.json    ← efeitos dos held items (engine precisa)
    mega-stones.json   ← qual stone → qual mega form
    tms.json           ← TM número → move id
```

### Schemas principais

```typescript
// encounters/route-1.json
interface EncounterTable {
  locationId: string
  grass: EncounterSlot[]      // encontros em grama
  water: EncounterSlot[]      // surf
  fishing: EncounterSlot[]    // rod
  special: SpecialEncounter[] // horário, clima, item na rota
}

interface EncounterSlot {
  speciesId: string
  levelMin: number
  levelMax: number
  weight: number         // peso relativo (soma = 100)
  ability?: 'normal' | 'hidden'
  shinyLock?: boolean
}

// gyms/gym-1-brock.json
interface GymData {
  id: string
  leaderId: string
  leaderName: string
  badgeName: string
  badgeId: number        // 1–8
  type: PokemonType
  recommendedLevel: number
  puzzle: PuzzleStep[]   // sequência de batalhas antes do leader
  trainersBefore: TrainerData[]
  leader: TrainerData
  reward: {
    badge: string
    tm: string           // move id
    money: number
  }
  rematchLevel: number   // nível do rematch
}

interface TrainerData {
  id: string
  name: string
  class: string          // 'Youngster', 'Gym Leader', etc.
  aiLevel: AILevel
  team: TrainerPokemon[]
  money: number
  dialogue: { before: string; after: string }
}

interface TrainerPokemon {
  speciesId: string
  level: number
  moves?: string[]       // se omitido, usa learnset padrão para o nível
  heldItem?: string
  ability?: 'primary' | 'secondary' | 'hidden'
  ivs?: Partial<StatSet>  // líderes de gym têm IVs altos
  evs?: Partial<StatSet>
  nature?: Nature
}

// raids/rayquaza.json
interface RaidData {
  id: string
  speciesId: string
  formId?: string
  starRating: 1|2|3|4|5|6
  level: number
  ivFloor: number         // IVs mínimos (ex: 20 para 5 estrelas)
  hpMultiplier: number    // ex: 10.0 — HP × 10
  shieldThresholds: number[] // [0.65, 0.35] → shields em 65% e 35% do HP
  shieldHP: number        // HP de cada escudo
  moves: string[]         // pool de moves que usa aleatoriamente
  rewards: RaidReward[]
  catchable: boolean
  catchRateBonus: number  // multiplicador extra na fórmula de captura
  unlockCondition: string // ex: 'badge_count >= 7'
}

// items/mega-stones.json
interface MegaStoneEntry {
  itemId: string          // ex: 'charizardite-x'
  speciesId: string       // ex: 'charizard'
  megaSpeciesId: string   // ex: 'charizard-mega-x'
  displayName: string
  obtainMethod: string    // descrição para o jogador
}
```

### Acesso aos dados

Nunca importe JSONs diretamente nos componentes. Use um `DataService` singleton:

```typescript
// src/core/data/DataService.ts
class DataService {
  private dex = new Dex('gen9')   // @pkmn/data

  getSpecies(id: string) { return this.dex.species.get(id) }
  getMove(id: string) { return this.dex.moves.get(id) }
  getEncounterTable(locationId: string): EncounterTable { ... }
  getGym(gymId: string): GymData { ... }
  getRaid(raidId: string): RaidData { ... }
  getMegaStone(itemId: string): MegaStoneEntry | null { ... }
}

export const dataService = new DataService()  // singleton
```

---

## 3. Persistência e Save System

### Estrutura do save (electron-store)

```typescript
interface SaveFile {
  // Metadados
  version: number          // versão do schema (para migração)
  createdAt: string        // ISO 8601
  updatedAt: string
  playTimeSeconds: number
  saveSlot: 1 | 2 | 3

  // Trainer
  trainer: {
    id: string             // UUID gerado no início
    name: string
    gender: 'male' | 'female' | 'other'
    money: number
    badges: string[]       // ['boulder', 'cascade', ...]
    badgeCount: number
    hasMegaRing: boolean
  }

  // Pokémon
  team: PokemonInstance[]        // max 6
  boxes: {
    [boxIndex: number]: (PokemonInstance | null)[]  // 30 slots por box
  }

  // Progresso
  pokedex: {
    [speciesId: string]: {
      seen: boolean
      caught: boolean
      forms: string[]      // formas vistas/capturadas
    }
  }
  defeatedTrainers: string[]     // IDs dos trainers derrotados
  defeatedGymLeaders: string[]
  completedRaids: string[]       // não impede re-run, só tracked
  unlockedLocations: string[]
  activeQuests: string[]

  // Inventário
  inventory: {
    items: { [itemId: string]: number }    // contagem por item
    tms: string[]                          // TMs que possui (uso ilimitado)
    keyItems: string[]                     // Key Items (Mega Ring, Bikes, etc.)
    megaStones: string[]                   // Stones que possui
  }

  // Configurações inline
  options: {
    battleStyle: 'switch' | 'set'          // pergunta ao trocar após faint
    textSpeed: 'slow' | 'normal' | 'fast' | 'instant'
    animations: boolean
    bgmVolume: number     // 0–1
    sfxVolume: number
  }
}

// PokemonInstance — um Pokémon individual com toda sua história
interface PokemonInstance {
  uuid: string            // UUID único (identidade permanente)
  speciesId: string       // ex: 'charizard'
  formId?: string         // ex: 'mega-x', 'alola'
  nickname?: string
  level: number
  exp: number
  nature: Nature
  ability: string         // ability ID ativa
  gender: 'M' | 'F' | 'U'
  isShiny: boolean
  ivs: StatSet            // 0–31 cada
  evs: StatSet            // 0–252 cada, soma ≤ 510
  moves: MoveSlot[]       // max 4
  heldItem?: string
  happiness: number       // 0–255
  originalTrainerId: string
  caughtAt: {
    locationId: string
    level: number
    ball: string
    date: string
  }
  eggMoves: string[]      // moves de egg que tem mas pode não ter aprendido
  ribbons: string[]
  isEgg: boolean
}

interface MoveSlot {
  moveId: string
  ppCurrent: number
  ppMax: number          // PP base × PP Up bonus
}

interface StatSet {
  hp: number
  atk: number
  def: number
  spa: number
  spd: number
  spe: number
}
```

### Versionamento e migrações

O campo `version` permite migrar saves antigos:

```typescript
// src/core/save/migrations.ts
const migrations: Record<number, (save: any) => any> = {
  1: (save) => save,   // versão inicial
  2: (save) => ({      // ex: adicionou campo 'ribbons'
    ...save,
    team: save.team.map((p: any) => ({ ...p, ribbons: [] })),
  }),
  3: (save) => ({      // ex: adicionou activeQuests
    ...save,
    activeQuests: [],
  }),
}

function migrateSave(raw: any): SaveFile {
  let current = raw
  const latest = getCurrentSchemaVersion()
  
  while (current.version < latest) {
    const migrate = migrations[current.version + 1]
    if (!migrate) throw new Error(`No migration for v${current.version + 1}`)
    current = migrate(current)
    current.version++
  }
  
  return current as SaveFile
}
```

### Quando salvar

Nunca salve continuamente (performance). Salve em pontos determinísticos:

```
SAVE AUTOMÁTICO:
  - Ao sair de uma batalha (vitória ou derrota)
  - Ao capturar um Pokémon
  - Ao entrar em um Pokémon Center (heal completo)
  - Ao receber um badge
  - Ao trocar de tela (world → cidade)

SAVE MANUAL:
  - Menu principal → "Salvar Jogo"

NÃO SALVA:
  - Durante batalha (save scumming prevention)
  - Durante animações
```

### Múltiplos save slots

```typescript
// electron-store com 3 slots independentes
const store = new Store<{ saves: Record<number, SaveFile | null> }>({
  defaults: { saves: { 1: null, 2: null, 3: null } },
  schema: { saves: { type: 'object' } }
})
```

---

## 4. Electron IPC

### Regra de ouro
> O renderer nunca acessa o Node.js diretamente. Toda comunicação passa pelo `preload.ts` via `contextBridge`.

### O que fica onde

| Responsabilidade | Processo |
|---|---|
| Engine de batalha | **Renderer** (precisa ser síncrono com a UI) |
| Save/load de arquivos | **Main** (acesso ao filesystem) |
| Auto-updater | **Main** |
| Tray icon / notificações | **Main** |
| Janelas (nova janela, fullscreen) | **Main** |
| HTTP requests para API (fase 2) | **Renderer** (fetch nativo) |
| WebSocket para batalhas (fase 2) | **Renderer** (nativo) |
| Assets (sprites, sons) | **Renderer** (via URL local ou CDN) |

### preload.ts — o contrato entre main e renderer

```typescript
// electron/preload.ts
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Save system
  save: {
    load: (slot: number) =>
      ipcRenderer.invoke('save:load', slot) as Promise<SaveFile | null>,
    write: (slot: number, data: SaveFile) =>
      ipcRenderer.invoke('save:write', slot, data) as Promise<void>,
    delete: (slot: number) =>
      ipcRenderer.invoke('save:delete', slot) as Promise<void>,
    listSlots: () =>
      ipcRenderer.invoke('save:list') as Promise<SlotMeta[]>,
    exportBackup: (slot: number) =>
      ipcRenderer.invoke('save:export', slot) as Promise<string>, // retorna path
  },

  // Janela
  window: {
    setFullscreen: (value: boolean) =>
      ipcRenderer.send('window:fullscreen', value),
    minimize: () => ipcRenderer.send('window:minimize'),
    close: () => ipcRenderer.send('window:close'),
    onFocusChange: (cb: (focused: boolean) => void) => {
      ipcRenderer.on('window:focus', (_, v) => cb(v))
      return () => ipcRenderer.removeAllListeners('window:focus')
    },
  },

  // Updates
  updater: {
    checkForUpdates: () => ipcRenderer.invoke('updater:check'),
    installUpdate: () => ipcRenderer.send('updater:install'),
    onUpdateAvailable: (cb: (version: string) => void) => {
      ipcRenderer.on('updater:available', (_, v) => cb(v))
      return () => ipcRenderer.removeAllListeners('updater:available')
    },
  },
})

// Tipagem global para o renderer
declare global {
  interface Window {
    electronAPI: typeof api
  }
}
```

### main.ts — handlers IPC

```typescript
// electron/main.ts (trecho)
ipcMain.handle('save:load', async (_, slot: number) => {
  return store.get(`saves.${slot}`, null)
})

ipcMain.handle('save:write', async (_, slot: number, data: SaveFile) => {
  // electron-store usa escrita atômica internamente
  store.set(`saves.${slot}`, { ...data, updatedAt: new Date().toISOString() })
})

ipcMain.handle('save:export', async (_, slot: number) => {
  const data = store.get(`saves.${slot}`)
  const { filePath } = await dialog.showSaveDialog({
    defaultPath: `pokemon-save-slot${slot}.json`,
    filters: [{ name: 'Save File', extensions: ['json'] }]
  })
  if (filePath) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2))
    return filePath
  }
  return null
})
```

### Hook React para usar o IPC

```typescript
// src/hooks/useSave.ts
export function useSave() {
  const setPlayer = usePlayerStore(s => s.setFromSave)

  const loadSlot = useCallback(async (slot: number) => {
    const raw = await window.electronAPI.save.load(slot)
    if (!raw) return null
    const migrated = migrateSave(raw)
    setPlayer(migrated)
    return migrated
  }, [setPlayer])

  const saveGame = useCallback(async (slot: number) => {
    const data = buildSaveFile()   // lê todos os stores e monta o SaveFile
    await window.electronAPI.save.write(slot, data)
  }, [])

  return { loadSlot, saveGame }
}
```

---

## 5. Arquitetura de Telas e Navegação

### Stack de navegação

```
React Router v6 (HashRouter — obrigatório no Electron, sem servidor)
  + React.lazy + Suspense (code splitting por tela)
  + Framer Motion (transições entre telas)
```

### Hierarquia de layouts

```
<App>
  <AudioProvider>         ← contexto de BGM/SFX
    <HashRouter>
      <Routes>
        /                 → <TitleScreen>        (sem layout wrapper)
        /new-game         → <NewGameScreen>
        /load             → <LoadScreen>
        /game/*           → <GameLayout>         (HUD superior: dinheiro, badges)
          /game/world     → <WorldScreen>
          /game/city/:id  → <CityScreen>
          /game/route/:id → <RouteScreen>
          /game/battle/*  → <BattleLayout>       (sem HUD de world)
            /game/battle/wild     → <WildBattleScreen>
            /game/battle/trainer  → <TrainerBattleScreen>
            /game/battle/raid/:id → <RaidScreen>
          /game/team      → <TeamScreen>
          /game/box       → <BoxScreen>
          /game/pokemon/:uuid → <PokemonDetailScreen>
          /game/bag       → <BagScreen>
          /game/pokedex   → <PokedexScreen>
          /game/settings  → <SettingsScreen>
```

### Transições de tela

Regra: a transição deve comunicar a *natureza* da mudança.

```typescript
// src/components/transitions.ts

// Entrada no jogo / saída para title: fade lento (2s)
export const gameTransition = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.8 } },
  exit:    { opacity: 0, transition: { duration: 0.8 } },
}

// Navegar entre locais do mundo: slide horizontal suave
export const worldTransition = {
  initial: { x: 60, opacity: 0 },
  animate: { x: 0,  opacity: 1, transition: { duration: 0.25 } },
  exit:    { x: -60, opacity: 0, transition: { duration: 0.2 } },
}

// Entrar em batalha: flash branco (clássico dos jogos)
// Implementado como overlay no BattleLayout, não como transição de rota
export const battleFlashOverlay = { ... }

// Abrir menus (Team, Bag, Pokédex): slide de baixo para cima
export const menuTransition = {
  initial: { y: '100%' },
  animate: { y: 0, transition: { type: 'spring', damping: 28, stiffness: 300 } },
  exit:    { y: '100%', transition: { duration: 0.2 } },
}
```

### WorldScreen — navegação sem overworld

A WorldScreen é uma imagem de mapa estático com pontos clicáveis (hotspots SVG overlay). Não há movimento, só seleção de destino.

```typescript
interface Location {
  id: string
  name: string
  type: 'route' | 'city' | 'dungeon' | 'special'
  x: number      // posição do hotspot no mapa (% do width)
  y: number
  unlocked: boolean
  connections: string[]   // IDs dos locais acessíveis a partir daqui
}

// WorldScreen renderiza:
// 1. Imagem de fundo da região (PNG/WebP)
// 2. SVG overlay com círculos clicáveis em cada Location
// 3. Ao hover: tooltip com nome e botões (Ir, Info)
// 4. Ao clicar "Ir": navega para /game/route/:id ou /game/city/:id
```

### Prevenção de navegação acidental

Bloquear navegação durante batalha e animações críticas:

```typescript
// Bloqueio global de navegação
const useNavigationGuard = () => {
  const isBattleActive = useBattleStore(s => s.isActive)
  const navigate = useNavigate()

  const safeNavigate = useCallback((path: string) => {
    if (isBattleActive) {
      console.warn('Navigation blocked during battle')
      return
    }
    navigate(path)
  }, [isBattleActive, navigate])

  return safeNavigate
}
```

---

## 6. Renderização da Batalha (Canvas 2D)

### Por que Canvas 2D e não DOM/SVG?

O Canvas 2D permite controle pixel-a-pixel das animações de sprite, shake effects, flash de dano e compositing de efeitos. React DOM não foi feito para animar 60fps com estado de pixel.

A BattleScreen tem **dois layers**:
- **Canvas** (posição absoluta, z-index 0): sprites, animações, fundo
- **React DOM** (posição absoluta, z-index 1): HUD (HP bars, nomes, status icons, menus de ação)

### Sistema de camadas do Canvas

```
Layer 0 — Background     : imagem de fundo do cenário (grama, caverna, água...)
Layer 1 — Shadow         : sombras circulares sob os Pokémon
Layer 2 — Pokémon back   : sprite do Pokémon do jogador (traseira, 2x scale)
Layer 3 — Pokémon front  : sprite do oponente (frente, padrão)
Layer 4 — Effects        : efeitos de moves (partículas, flash, ondas)
Layer 5 — Overlay        : tela preta/branca para transições de batalha
```

Na prática, todos esses layers são desenhados em sequência em um único `<canvas>` a cada frame (não há múltiplos canvas elements). A ordem garante o compositing correto.

### Loop de animação

```typescript
class BattleRenderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private animationQueue: Animation[] = []
  private rafId: number | null = null

  // Chamado quando a engine emite eventos
  async playEvents(events: BattleEvent[]): Promise<void> {
    for (const event of events) {
      await this.playEvent(event)   // cada evento espera a animação terminar
    }
  }

  private async playEvent(event: BattleEvent): Promise<void> {
    switch (event.type) {
      case 'damage':
        await this.animateDamage(event.side, event.amount, event.effectiveness)
        break
      case 'move_used':
        await this.animateMoveUsed(event.side, event.moveName)
        break
      case 'faint':
        await this.animateFaint(event.side)
        break
      case 'mega_evolve':
        await this.animateMegaEvolve(event.side, event.species)
        break
      // ...
    }
  }

  // Animações retornam Promise que resolve ao terminar
  private animateDamage(side: Side, amount: number, eff: Effectiveness): Promise<void> {
    return new Promise(resolve => {
      const duration = 400  // ms
      const start = performance.now()
      let shakePhase = 0

      const tick = (now: number) => {
        const elapsed = now - start
        const t = Math.min(elapsed / duration, 1)

        // Flash branco no sprite ao tomar dano
        if (t < 0.3) this.setSpriteTint(side, 'white', 1 - t / 0.3)
        
        // Shake effect
        shakePhase = Math.sin(t * Math.PI * 8) * 6 * (1 - t)
        this.setSpriteOffset(side, shakePhase, 0)

        this.render()

        if (t < 1) requestAnimationFrame(tick)
        else { this.setSpriteOffset(side, 0, 0); resolve() }
      }

      requestAnimationFrame(tick)
    })
  }
}
```

### Sprites: carregamento e cache

Sprites sao pre-bundled no app (offline-first) para rodar sem rede e evitar latencia em batalha. Em dev, pode-se apontar para o CDN para evitar um bundle enorme.

```typescript
// src/core/assets/SpriteCache.ts
class SpriteCache {
  private cache = new Map<string, HTMLImageElement>()
  private BASE = 'assets/sprites/pokemon' // pre-bundled no app (offline-first)

  getSpriteUrl(speciesId: string, opts: SpriteOptions): string {
    const numId = dex.species.get(speciesId).num
    if (opts.back)  return `${this.BASE}/back/${opts.shiny ? 'shiny/' : ''}${numId}.png`
    if (opts.shiny) return `${this.BASE}/shiny/${numId}.png`
    return `${this.BASE}/${numId}.png`
  }

  async load(speciesId: string, opts: SpriteOptions): Promise<HTMLImageElement> {
    const key = `${speciesId}-${JSON.stringify(opts)}`
    if (this.cache.has(key)) return this.cache.get(key)!

    const img = new Image()
    img.src = this.getSpriteUrl(speciesId, opts)
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej })
    this.cache.set(key, img)
    return img
  }

  // Pré-carregar os sprites do time antes da batalha começar
  async preloadTeam(team: PokemonInstance[]): Promise<void> {
    await Promise.all(team.flatMap(p => [
      this.load(p.speciesId, { back: false, shiny: p.isShiny }),
      this.load(p.speciesId, { back: true,  shiny: p.isShiny }),
    ]))
  }
}

export const spriteCache = new SpriteCache()
```

### HUD React (sobre o Canvas)

O HUD é React puro, posicionado absolutamente sobre o canvas:

```
┌─────────────────────────────────────┐
│ [OponName]  Lv.50  ♂               │  ← barra de cima (DOM)
│ ████████████████░░░░  HP 234/312   │
│                                     │
│                    [CHARIZARD]      │  ← sprites (Canvas)
│  [PIKACHU]                          │
│                                     │
│ [MeuPkmn]  Lv.45  ♂   Status: BRN  │  ← barra de baixo (DOM)
│ ████████████████████  HP 156/190   │
│ ─────────────────────────────────  │
│ [LUTAR]  [POKÉMON]  [MOCHILA] [FUGIR] │  ← menu (DOM, conditional)
└─────────────────────────────────────┘
```

```typescript
// HP bar anima via CSS transition, não Canvas
const HPBar = ({ current, max }: { current: number; max: number }) => {
  const pct = current / max
  const color = pct > 0.5 ? '#44cc44' : pct > 0.2 ? '#f8d030' : '#f85888'
  
  return (
    <div className="hp-bar-track">
      <div
        className="hp-bar-fill"
        style={{
          width: `${pct * 100}%`,
          backgroundColor: color,
          transition: 'width 0.6s ease-out, background-color 0.3s'
        }}
      />
    </div>
  )
}
```

### Resolução e scaling

Sprites do PokeAPI são 96×96px (Gen 5 style) ou menores. Para não ficarem pixelados, usar `imageSmoothingEnabled = false` no canvas para escalar com pixels nítidos (pixel art style), ou aplicar CSS `image-rendering: pixelated` nos `<img>` do HUD.

```typescript
ctx.imageSmoothingEnabled = false
ctx.drawImage(sprite, x, y, width * 2, height * 2)  // 2x scale, pixels nítidos
```

---

## 7. Sistema de Abilities e Held Items — Hook Architecture Unificada

### Princípio
Abilities e held items **compartilham a mesma interface de hooks** (`BattleEntityHooks`). A engine não sabe nem se importa se um modificador vem de uma ability ou de um item — ela chama os hooks em camadas e compõe os resultados.

A ordem de chamada em cada hook é sempre: **ability primeiro, held item depois**. Isso é fiel aos jogos (ex: Guts modifica Attack antes de Life Orb multiplicar o dano final).

```
engine hook call
  → ability hooks   (se existir handler)
  → held item hooks (se existir handler)
  → resultado composto
```

Adicionar uma nova ability ou held item nunca toca o código da engine.

### Interface compartilhada (Abilities e HeldItems)

```typescript
interface BattleEntityHooks {
  // ── Início / fim de batalha ──────────────────────────────────────
  onBattleStart?    (ctx: BattleContext): void
  // Ex: Drizzle seta chuva, Intimidate baixa Attack do oponente

  onSwitchIn?       (ctx: BattleContext): void
  // Ex: Download compara Def/SpDef do oponente e sobe o stat certo
  // Ex: Trace copia a ability do oponente

  onSwitchOut?      (ctx: BattleContext): void
  // Ex: Regenerator cura 1/3 do HP ao sair

  // ── Modificação de Speed (antes do sort de prioridade) ───────────
  modifySpeed?      (ctx: BattleContext, baseSpeed: number): number
  // Ex: Swift Swim dobra Speed na chuva
  // Ex: Sand Rush dobra Speed em sandstorm
  // Ex: Chlorophyll dobra Speed no sol
  // Ex: Slush Rush dobra Speed em hail
  // Ex: Unburden dobra Speed se perdeu held item
  // Ex: Stall retorna 0 (sempre vai por último)

  // ── Modificação de prioridade de move ────────────────────────────
  modifyMovePriority? (ctx: BattleContext, move: Move, priority: number): number
  // Ex: Prankster +1 em status moves (não afeta Pokémon Dark)
  // Ex: Triage +3 em moves de cura
  // Ex: Gale Wings +1 em moves Flying (se HP = 100%, Gen 7+)

  // ── Accuracy / Evasion ───────────────────────────────────────────
  modifyAccuracy?   (ctx: BattleContext, move: Move, accuracy: number): number
  // Ex: Compound Eyes multiplica accuracy por 1.3
  // Ex: Hustle reduz accuracy de moves físicos para 0.8
  // Ex: Victory Star 1.1x (afeta aliados também em doubles)

  modifyEvasion?    (ctx: BattleContext, evasion: number): number
  // Ex: Sand Veil +20% evasion em sandstorm
  // Ex: Snow Cloak +20% evasion em hail

  // ── Imunidade ────────────────────────────────────────────────────
  isImmune?         (ctx: BattleContext, move: Move): boolean
  // Ex: Levitate → imune a Ground
  // Ex: Flash Fire → imune a Fire (e boost)
  // Ex: Water Absorb / Volt Absorb / Motor Drive → imune + efeito
  // Ex: Wonder Guard → só super-effective acerta
  // Ex: Soundproof → imune a sound-based moves
  // Ex: Bulletproof → imune a ball/bomb moves

  // ── Modificação de dano ─────────────────────────────────────────
  modifyAttack?     (ctx: BattleContext, move: Move, atk: number): number
  // Ex: Guts 1.5x Attack se tem status condition
  // Ex: Defeatist 0.5x se HP ≤ 50%
  // Ex: Hustle 1.5x Attack físico
  // Ex: Plus/Minus 1.5x SpAtk se aliado tem a outra

  modifyDefense?    (ctx: BattleContext, move: Move, def: number): number
  // Ex: Marvel Scale 1.5x Defense se tem status
  // Ex: Fur Coat 2x Defense física

  modifyBasePower?  (ctx: BattleContext, move: Move, bp: number): number
  // Ex: Technician 1.5x se base power ≤ 60
  // Ex: Iron Fist 1.2x em punching moves
  // Ex: Reckless 1.2x em recoil moves
  // Ex: Analytic 1.3x se o Pokémon vai por último
  // Ex: Sand Force 1.3x em Rock/Ground/Steel em sandstorm
  // Ex: Tough Claws 1.3x em contact moves
  // Ex: Strong Jaw 1.5x em biting moves
  // Ex: Mega Launcher 1.5x em pulse/aura moves

  modifyFinalDamage?(ctx: BattleContext, move: Move, dmg: number): number
  // Ex: Filter / Solid Rock 0.75x em super-effective
  // Ex: Multiscale / Shadow Shield 0.5x se HP = 100%
  // Ex: Fluffy 0.5x físico, mas 2x Fire
  // Ex: Punk Rock 0.5x em sound moves recebidos

  // ── Tipo do move ────────────────────────────────────────────────
  modifyMoveType?   (ctx: BattleContext, move: Move, type: Type): Type
  // Ex: Pixilate → Normal vira Fairy + 1.2x
  // Ex: Refrigerate → Normal vira Ice + 1.2x
  // Ex: Aerilate → Normal vira Flying + 1.2x
  // Ex: Galvanize → Normal vira Electric + 1.2x
  // Ex: Normalize → todos os moves viram Normal
  // Ex: Liquid Voice → sound moves viram Water
  // Ex: Protean / Libero → muda tipo do Pokémon para o do move

  // ── Após dano recebido ──────────────────────────────────────────
  onDamageTaken?    (ctx: BattleContext, move: Move | null, damage: number): void
  // Ex: Color Change → muda tipo para o do move recebido
  // Ex: Anger Point → sobe Attack ao máximo (+6) se crítico
  // Ex: Berserk → sobe SpAtk +1 se HP cair abaixo de 50%
  // Ex: Justified → +1 Attack ao receber Dark move
  // Ex: Rattled → +1 Speed ao receber Bug/Dark/Ghost move
  // Ex: Weak Armor → -1 Defense, +2 Speed ao receber físico
  // Ex: Stamina → +1 Defense ao receber dano

  onDirectDamage?   (ctx: BattleContext, damage: number): number
  // Ex: Rock Head → sem recoil
  // Ex: Magic Guard → imune a indirect damage (poison, burn, weather...)

  // ── Após causar dano ────────────────────────────────────────────
  onDamageDealt?    (ctx: BattleContext, move: Move, damage: number): void
  // Ex: Moxie → +1 Attack ao dar KO
  // Ex: Beast Boost → sobe o stat mais alto ao dar KO
  // Ex: Chilling Neigh / Grim Neigh → análogos ao Moxie
  // Ex: Soul-Heart → +1 SpAtk ao dar KO em qualquer Pokémon em campo

  // ── Críticos ────────────────────────────────────────────────────
  modifyCritRatio?  (ctx: BattleContext, move: Move, ratio: number): number
  // Ex: Super Luck +1 stage
  // Ex: Sniper → crítico faz 2.25x em vez de 1.5x
  onCritReceived?   (ctx: BattleContext): void
  // Ex: Shell Armor / Battle Armor → cancela crítico (retorna false no isImmune)

  // ── Status conditions ───────────────────────────────────────────
  preventStatus?    (ctx: BattleContext, status: PersistentStatus): boolean
  // Ex: Immunity → imune a poison
  // Ex: Insomnia / Vital Spirit → imune a sleep
  // Ex: Limber → imune a paralysis
  // Ex: Magma Armor → imune a freeze
  // Ex: Water Veil / Water Bubble → imune a burn
  // Ex: Own Tempo → imune a confusion
  // Ex: Oblivious → imune a infatuation e Taunt

  onStatusSet?      (ctx: BattleContext, status: PersistentStatus): void
  // Ex: Synchronize → aplica mesmo status no oponente (50% chance para poison/burn/para)
  // Ex: Hydration → cura status no final do turno se está chovendo

  modifyStatusDamage?(ctx: BattleContext, status: PersistentStatus, dmg: number): number
  // Ex: Poison Heal → em vez de perder HP por poison, ganha 1/8
  // Ex: Heatproof → burn causa 1/16 em vez de 1/8

  // ── End-of-turn ─────────────────────────────────────────────────
  onEndOfTurn?      (ctx: BattleContext): void
  // Ex: Speed Boost → +1 Speed todo turno
  // Ex: Moody → +2 em stat aleatório, -1 em outro
  // Ex: Harvest → 50% de restaurar berry consumida (100% em sol)
  // Ex: Ice Body → cura 1/16 em hail
  // Ex: Rain Dish → cura 1/16 em chuva
  // Ex: Dry Skin → cura 1/8 em chuva, perde 1/8 em sol
  // Ex: Solar Power → +1.5 SpAtk em sol, mas perde 1/8 HP
  // Ex: Bad Dreams → oponente dormindo perde 1/8 HP

  // ── Weather ─────────────────────────────────────────────────────
  onWeatherStart?   (ctx: BattleContext, weather: Weather): void
  onWeatherEnd?     (ctx: BattleContext, weather: Weather): void
  preventWeatherDamage?(ctx: BattleContext, weather: Weather): boolean
  // Ex: Sand Rush, Ice Body, etc.
  modifyWeatherDuration?(ctx: BattleContext, weather: Weather, turns: number): number
  // Ex: Smooth Rock → Sandstorm dura 8 turnos
  // Ex: Damp Rock → Rain dura 8 turnos
  // (esses são held items, mas o hook é o mesmo mecanismo)
}
```

### Como uma ability é implementada

```typescript
// src/core/abilities/implementations/intimidate.ts
import type { AbilityHooks, BattleContext } from '../types'

export const Intimidate: AbilityHooks = {
  onSwitchIn(ctx) {
    // Não afeta oponentes com Clear Body, White Smoke, Hyper Cutter, Full Metal Body
    const target = ctx.opponent.active
    if (isImmuneToStatDrop(target, 'atk')) {
      ctx.emit({ type: 'message', text: `${target.instance.speciesId}'s ability prevented the stat drop!` })
      return
    }
    ctx.applyStatChange(ctx.opponent, 'atk', -1)
    ctx.emit({ type: 'stat_change', side: 'opponent', stat: 'atk', stages: -1 })
    ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId}'s Intimidate lowered the foe's Attack!` })
  }
}

// src/core/abilities/implementations/swiftSwim.ts
export const SwiftSwim: AbilityHooks = {
  modifySpeed(ctx, baseSpeed) {
    if (ctx.battle.weather === 'rain' || ctx.battle.weather === 'heavy-rain') {
      return baseSpeed * 2
    }
    return baseSpeed
  }
}

// src/core/abilities/implementations/protean.ts
export const Protean: AbilityHooks = {
  modifyMoveType(ctx, move, type) {
    // Muda o tipo do Pokémon para o tipo do move ANTES do cálculo
    ctx.self.active.instance.currentTypes = [type]
    ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId} transformed into the ${type} type!` })
    return type  // tipo do move não muda, mas STAB agora se aplica
  }
}
```

### AbilityContext — o que cada hook recebe

```typescript
interface BattleContext {
  battle: BattleState          // estado atual (read-only dentro do hook)
  self: BattleSide             // lado de quem tem a ability
  opponent: BattleSide         // lado do oponente

  // Helpers para emitir eventos e mutações seguras
  emit: (event: BattleEvent) => void
  applyStatChange: (side: BattleSide, stat: Stat, stages: number) => void
  applyStatus: (side: BattleSide, status: PersistentStatus) => void
  heal: (side: BattleSide, amount: number) => void
  changeType: (side: BattleSide, types: Type[]) => void
}
```

### Registry de abilities

```typescript
// src/core/abilities/registry.ts
import { Intimidate } from './implementations/intimidate'
import { SwiftSwim }  from './implementations/swiftSwim'
// ...

export const AbilityRegistry: Record<string, BattleEntityHooks> = {
  'intimidate':  Intimidate,
  'swift-swim':  SwiftSwim,
  'chlorophyll': Chlorophyll,
  'protean':     Protean,
  // ... uma entrada por ability
}

export function getAbilityHooks(abilityId: string): BattleEntityHooks {
  return AbilityRegistry[abilityId] ?? {}  // ability sem efeito → objeto vazio
}
```

### Como a engine chama os hooks

```typescript
// Dentro de resolveTurn, antes de ordenar ações:
function applySpeedModifiers(state: BattleState): BattleState {
  for (const side of state.sides) {
    const hooks = getAbilityHooks(side.active.instance.ability)
    if (hooks.modifySpeed) {
      const base = calcRawSpeed(side.active)
      side.active.effectiveSpeed = hooks.modifySpeed(makeContext(state, side), base)
    }
  }
  return state
}

// Ao aplicar dano:
function applyDamage(state, targetSide, amount, move) {
  const hooks = getAbilityHooks(targetSide.active.instance.ability)
  
  // Magic Guard: ignora indirect damage
  if (!move && hooks.onDirectDamage) {
    const modified = hooks.onDirectDamage(ctx, amount)
    if (modified === 0) return state  // bloqueou
  }

  // Aplicar o dano
  targetSide.active.currentHP = Math.max(0, targetSide.active.currentHP - amount)
  
  // Notify
  if (hooks.onDamageTaken) {
    hooks.onDamageTaken(ctx, move, amount)
  }
  
  return state
}
```

---

## 8. Move Flags — Comportamentos Especiais Declarativos

### Princípio
Todo comportamento especial de um move é declarado em flags no JSON. A engine lê as flags e executa os comportamentos associados. Nunca há `if (move.id === 'outrage')` na engine — só `if (move.flags.includes('lock'))`.

### Schema de flags no JSON de moves

```typescript
interface MoveData {
  id: string
  name: string
  type: Type
  category: 'physical' | 'special' | 'status'
  basePower: number | null
  accuracy: number | true       // true = sempre acerta
  pp: number
  priority: number              // -7 a +5
  target: MoveTarget
  flags: MoveFlag[]
  effect: MoveEffect | null     // efeito secundário
  selfEffect: MoveSelfEffect | null  // efeito no próprio usuário
}

type MoveFlag =
  // ── Comportamento de turno múltiplo ─────────
  | 'lock'            // Outrage, Petal Dance, Thrash: lock 2-3 turnos, confusão ao fim
  | 'charge'          // Solar Beam, Skull Bash, etc: carrega turno 1, ataca turno 2
  | 'two-turn'        // Fly, Dig, Dive, Bounce: fica invulnerável no turno de carga
  | 'recharge'        // Hyper Beam, Giga Impact: recharge turn após usar
  | 'rollout'         // Rollout, Ice Ball: dobra BP a cada uso consecutivo (até 5x), Defense Curl dobra
  | 'bide'            // Bide: acumula dano por 2 turnos, retorna o dobro

  // ── Contato e acesso ────────────────────────
  | 'contact'         // ativa Rocky Helmet, Rough Skin, Static, etc.
  | 'punch'           // Iron Fist, Punching Glove
  | 'bite'            // Strong Jaw
  | 'bullet'          // Bulletproof imunidade
  | 'sound'           // Soundproof imunidade, Punk Rock, Throat Spray
  | 'pulse'           // Mega Launcher
  | 'slice'           // Sharpness ability
  | 'wind'            // Wind Rider, Wind Power
  | 'powder'          // Overcoat, grass-types imunes
  | 'dance'           // Dancer ability

  // ── Troca e pivô ────────────────────────────
  | 'pivot'           // U-turn, Volt Switch, Flip Turn: ataca e força troca
  | 'pursuit'         // Pursuit: dobra BP se alvo está trocando naquele turno

  // ── Proteção e bloqueio ──────────────────────
  | 'protect'         // Protect, Detect, Spiky Shield, etc.
  | 'bypassProtect'   // Feint, Phantom Force: ignora Protect
  | 'bypassSubstitute'// Moves que acertam através de Substitute
  | 'ohko'            // Sheer Cold, Fissure: mata em 1 hit se acerta, imune se maior nível

  // ── Alvejamento especial ─────────────────────
  | 'alwaysHit'       // Lock-On, Mind Reader: próximo move não pode errar
  | 'firstTurn'       // Fake Out, First Impression: só funciona no 1º turno em campo
  | 'afterYou'        // Acelide, After You: alvo age imediatamente após

  // ── Dano variável ───────────────────────────
  | 'fixed'           // Seismic Toss, Night Shade: dano = nível
  | 'ohko'
  | 'multi-hit'       // Bullet Seed, Rock Blast: 2-5 hits
  | 'double-hit'      // Bonemerang, Double Hit: exatamente 2 hits
  | 'triple-hit'      // Triple Kick, Triple Axel: hits crescentes
  | 'spread'          // em doubles: acerta todos os oponentes (0.75x dano)

  // ── Recuperação e recoil ────────────────────
  | 'recoil'          // Double-Edge, Flare Blitz: recoil de 1/3 do dano causado
  | 'drain'           // Giga Drain, Leech Life: recupera 50% do dano causado
  | 'healSelf'        // Recover, Roost: cura % do HP max

  // ── Campo e clima ────────────────────────────
  | 'setWeather'      // Rain Dance, Sunny Day, etc.
  | 'setTerrain'      // Electric Terrain, Grassy Terrain, etc.
  | 'setScreen'       // Reflect, Light Screen, Aurora Veil

  // ── Trapping ────────────────────────────────
  | 'trap'            // Wrap, Bind, Fire Spin: prende por 4-5 turnos

  // ── Misc ────────────────────────────────────
  | 'thawUser'        // Scald, Flame Wheel: descongela o usuário
  | 'highCrit'        // Razor Leaf, Stone Edge: critical hit ratio aumentado
  | 'neverMiss'       // Swift, Aerial Ace: ignora accuracy/evasion (≠ sempre acerta)
  | 'mirrorMove'      // pode ser copiado por Mirror Move
  | 'snatch'          // pode ser snatchado
  | 'gravity'         // afetado por Gravity
  | 'defrost'         // descongela o alvo (Tri Attack chance)
```

### MoveEffect — efeitos secundários declarativos

```typescript
interface MoveEffect {
  chance: number              // 0–100 (100 = garantido)
  status?: PersistentStatus   // burn, paralysis, poison, freeze, sleep
  volatile?: VolatileStatus   // flinch, confusion, infatuation
  statChange?: {
    target: 'self' | 'opponent' | 'both'
    stat: Stat
    stages: number
  }[]
  weather?: Weather
  terrain?: Terrain
  // Efeito condicional baseado em flag
  onlyIfFlag?: MoveFlag       // ex: só confunde se 'lock' terminar
}

// Exemplos de moves com effect:
// Iron Head: { chance: 30, volatile: 'flinch' }
// Flamethrower: { chance: 10, status: 'burn' }
// Crunch: { chance: 20, statChange: [{ target: 'opponent', stat: 'def', stages: -1 }] }
// Outrage: flags: ['lock'], effect: { chance: 100, volatile: 'confusion', onlyIfFlag: 'lock' }
```

### Como a engine processa flags

```typescript
// src/core/moves/flagHandlers.ts

// Executado ANTES do move (turno de carga)
export function handlePreMoveFlags(ctx: MoveContext): 'proceed' | 'wait' | 'cancel' {
  const { move, user } = ctx

  if (move.flags.includes('charge') || move.flags.includes('two-turn')) {
    if (!user.chargingMove) {
      // Turno 1: entrar em estado de carga
      user.chargingMove = move.id
      if (move.flags.includes('two-turn')) {
        user.isInvulnerable = true  // Fly/Dig: invulnerável
      }
      ctx.emit({ type: 'message', text: `${user.instance.speciesId} is charging up!` })
      return 'wait'  // não executa o dano neste turno
    } else {
      // Turno 2: executar
      user.chargingMove = null
      user.isInvulnerable = false
      return 'proceed'
    }
  }

  if (move.flags.includes('firstTurn') && user.turnsInField > 0) {
    ctx.emit({ type: 'message', text: 'But it failed!' })
    return 'cancel'
  }

  if (move.flags.includes('recharge') && user.mustRecharge) {
    user.mustRecharge = false
    ctx.emit({ type: 'message', text: `${user.instance.speciesId} must recharge!` })
    return 'cancel'
  }

  return 'proceed'
}

// Executado APÓS o dano
export function handlePostMoveFlags(ctx: MoveContext, damageDealt: number): void {
  const { move, user, target } = ctx

  if (move.flags.includes('recharge')) {
    user.mustRecharge = true
  }

  if (move.flags.includes('recoil')) {
    const recoil = Math.floor(damageDealt / 3)
    ctx.applyDamage('self', recoil, null)
    ctx.emit({ type: 'damage', side: 'self', amount: recoil, effectiveness: 'neutral' })
    ctx.emit({ type: 'message', text: `${user.instance.speciesId} is damaged by recoil!` })
  }

  if (move.flags.includes('drain')) {
    const heal = Math.floor(damageDealt / 2)
    ctx.heal('self', heal)
    ctx.emit({ type: 'heal', side: 'self', amount: heal })
  }

  if (move.flags.includes('pivot')) {
    // Força a tela de troca após o dano
    ctx.battle.phase = 'switching'
    ctx.battle.switchingside = 'self'
  }

  // Lock moves (Outrage, Petal Dance, Thrash)
  if (move.flags.includes('lock')) {
    if (!user.lockMove) {
      user.lockMove = { moveId: move.id, turnsLeft: randInt(2, 3) }
    } else {
      user.lockMove.turnsLeft--
      if (user.lockMove.turnsLeft <= 0) {
        user.lockMove = null
        ctx.applyVolatile('self', 'confusion')
        ctx.emit({ type: 'message', text: `${user.instance.speciesId} became confused due to fatigue!` })
      }
    }
  }

  // Pursuit — verificação especial: já foi tratado no sort de prioridade
  // se target está trocando, o basePower já foi dobrado antes do cálculo

  // Rollout / Ice Ball
  if (move.flags.includes('rollout')) {
    if (!user.rolloutCount) {
      user.rolloutCount = 1
    } else if (user.rolloutCount < 5) {
      user.rolloutCount++
    } else {
      user.rolloutCount = 0  // resetou após 5 hits
    }
  }
}
```

### Integração: Pursuit + troca no mesmo turno

Pursuit é o caso mais complexo pois depende da *ação do oponente*:

```typescript
// No sort de prioridade, antes de executar ações:
function handlePursuit(state: BattleState, playerAction: BattleAction, aiAction: BattleAction) {
  const playerUsingPursuit = playerAction.type === 'move' &&
    getMove(playerAction.moveId).id === 'pursuit'
  const opponentSwitching = aiAction.type === 'switch'

  if (playerUsingPursuit && opponentSwitching) {
    // Pursuit executa ANTES da troca, com BP dobrado
    state.pendingPursuitBoost = true
    // Reordenar: Pursuit vai antes do switch
  }
}

// Em modifyBasePower:
if (move.id === 'pursuit' && ctx.battle.pendingPursuitBoost) {
  return bp * 2
}
```

---

## Resumo: Fluxo completo de uma batalha

```
1. RouteScreen → encontro selvagem triggerado
2. spriteCache.preloadTeam(playerTeam + [wildPokemon])
3. Navegar para /game/battle/wild com state { wildPokemon, locationId }
4. BattleScreen monta:
   a. Inicializa BattleState via initWildBattle(playerTeam, wildPokemon)
   b. BattleRenderer começa a renderizar (canvas)
   c. React HUD renderiza estado inicial
5. Jogador escolhe ação (click no HUD React → dispara no useBattleStore)
6. IA escolhe ação para o oponente
7. resolveTurn(state, playerAction, aiAction) → { newState, events }
8. BattleRenderer.playEvents(events) → animações sequenciais (async)
9. Enquanto animações rodam: HUD fica desabilitado (noBattleActions = true)
10. Animações terminam → atualizar useBattleStore com newState
11. React HUD re-renderiza com novo estado
12. Checar fim de batalha → se sim, animar derrota/vitória
13. Pós-batalha: ganho de EXP, level up, tentativa de evolução
14. auto-save
15. Navegar de volta para /game/route/:id
```

---

## 9. Sistema de Itens

### Categorias de itens

```
HELD ITEMS (equipados no Pokémon)
  ├── Passivos stat-based    → Choice Scarf, Life Orb, Eviolite, Assault Vest
  ├── Passivos condicionais  → Leftovers, Black Sludge, Shed Shell
  ├── Reativos               → Rocky Helmet, Sticky Barb, Jaboca/Rowap Berry
  ├── Choice lock            → Choice Band, Choice Specs, Choice Scarf
  ├── Berries                → Sitrus, Lum, Pinch berries, Natural Gift, Fling
  ├── Type-boosting          → Charcoal, Mystic Water, Plates, Drives
  ├── Evolução               → Metal Coat, Dragon Scale, Upgrade... (fora de batalha)
  └── Mega Stones            → sistema próprio (ver ADR-010)

ITENS DO TRAINER (usados como ação de turno)
  ├── Cura                   → Potion, Super Potion, Full Restore, Revive
  ├── Status                 → Antidote, Full Heal, Awakening
  ├── Stat boost             → X Attack, X Speed, X Accuracy (consumível, +2 stages)
  └── Captura                → Poké Balls (não são ação de turno em batalha trainer)

KEY ITEMS (não entram na batalha diretamente)
  └── Mega Ring, Bike, Rod, Repel, etc.
```

### HeldItemHooks — implementação via BattleEntityHooks

Held items implementam exatamente a mesma interface `BattleEntityHooks` das abilities.
O `HeldItemRegistry` é análogo ao `AbilityRegistry`:

```typescript
// src/core/items/registry.ts
import type { BattleEntityHooks } from '../battle/hooks'

export const HeldItemRegistry: Record<string, BattleEntityHooks> = {
  'choice-scarf':    ChoiceScarf,
  'choice-band':     ChoiceBand,
  'choice-specs':    ChoiceSpecs,
  'life-orb':        LifeOrb,
  'leftovers':       Leftovers,
  'rocky-helmet':    RockyHelmet,
  'eviolite':        Eviolite,
  'assault-vest':    AssaultVest,
  'black-sludge':    BlackSludge,
  'sitrus-berry':    SitrusBerry,
  'lum-berry':       LumBerry,
  // ... uma entrada por item
}

export function getItemHooks(itemId: string | undefined): BattleEntityHooks {
  if (!itemId) return {}
  return HeldItemRegistry[itemId] ?? {}
}
```

### Como a engine compõe ability + item

```typescript
// src/core/battle/hookRunner.ts

// Padrão para hooks que retornam um valor modificado (modifyX)
function runModifyHook<T>(
  hookName: keyof BattleEntityHooks,
  ctx: BattleContext,
  initialValue: T,
  ...args: unknown[]
): T {
  const abilityHooks = getAbilityHooks(ctx.self.active.instance.ability)
  const itemHooks    = getItemHooks(ctx.self.active.instance.heldItem)

  let value = initialValue
  if (abilityHooks[hookName]) value = (abilityHooks[hookName] as Function)(ctx, value, ...args)
  if (itemHooks[hookName])    value = (itemHooks[hookName]    as Function)(ctx, value, ...args)
  return value
}

// Padrão para hooks void (onX)
function runEventHook(
  hookName: keyof BattleEntityHooks,
  ctx: BattleContext,
  ...args: unknown[]
): void {
  const abilityHooks = getAbilityHooks(ctx.self.active.instance.ability)
  const itemHooks    = getItemHooks(ctx.self.active.instance.heldItem)

  if (abilityHooks[hookName]) (abilityHooks[hookName] as Function)(ctx, ...args)
  if (itemHooks[hookName])    (itemHooks[hookName]    as Function)(ctx, ...args)
}

// Uso na engine:
const finalSpeed = runModifyHook('modifySpeed', ctx, baseSpeed)
const finalBP    = runModifyHook('modifyBasePower', ctx, move.basePower, move)
runEventHook('onDamageTaken', ctx, move, damageDealt)
```

### Implementações de held items

```typescript
// ── Choice items ─────────────────────────────────────────────────────────────

// src/core/items/implementations/choiceScarf.ts
export const ChoiceScarf: BattleEntityHooks = {
  modifySpeed(ctx, speed) {
    return Math.floor(speed * 1.5)
  },
  // Choice lock: após usar um move, só pode usar aquele move
  onMoveChosen(ctx, move) {
    if (!ctx.self.choiceLock) {
      ctx.self.choiceLock = move.id
    }
  },
  preventMoveSelection(ctx, move) {
    // Bloqueia todos os moves exceto o locado
    if (ctx.self.choiceLock && move.id !== ctx.self.choiceLock) {
      return true  // bloqueado
    }
    return false
  }
}

export const ChoiceBand: BattleEntityHooks = {
  modifyAttack(ctx, move, atk) {
    if (move.category === 'physical') return Math.floor(atk * 1.5)
    return atk
  },
  onMoveChosen: ChoiceScarf.onMoveChosen,    // mesmo lock
  preventMoveSelection: ChoiceScarf.preventMoveSelection,
}

export const ChoiceSpecs: BattleEntityHooks = {
  modifyAttack(ctx, move, atk) {
    if (move.category === 'special') return Math.floor(atk * 1.5)
    return atk
  },
  onMoveChosen: ChoiceScarf.onMoveChosen,
  preventMoveSelection: ChoiceScarf.preventMoveSelection,
}

// Choice lock reseta ao trocar de Pokémon:
// handleado em onSwitchOut → ctx.self.choiceLock = null


// ── Life Orb ─────────────────────────────────────────────────────────────────

export const LifeOrb: BattleEntityHooks = {
  modifyFinalDamage(ctx, move, dmg) {
    return Math.floor(dmg * 1.3)
  },
  onDamageDealt(ctx, move, dmg) {
    // Recoil de 1/10 do HP máximo (não do dano causado)
    // Não se aplica se tem Magic Guard
    if (getAbilityHooks(ctx.self.active.instance.ability).onDirectDamage) return
    const recoil = Math.floor(ctx.self.active.instance.maxHP / 10)
    ctx.applyDamage('self', recoil, null)
    ctx.emit({ type: 'damage', side: 'self', amount: recoil, effectiveness: 'neutral' })
  }
}


// ── Leftovers / Black Sludge ─────────────────────────────────────────────────

export const Leftovers: BattleEntityHooks = {
  onEndOfTurn(ctx) {
    const heal = Math.floor(ctx.self.active.instance.maxHP / 16)
    ctx.heal('self', heal)
    ctx.emit({ type: 'heal', side: 'self', amount: heal })
  }
}

export const BlackSludge: BattleEntityHooks = {
  onEndOfTurn(ctx) {
    const isPoisonType = ctx.self.active.instance.types.includes('Poison')
    if (isPoisonType) {
      const heal = Math.floor(ctx.self.active.instance.maxHP / 16)
      ctx.heal('self', heal)
      ctx.emit({ type: 'heal', side: 'self', amount: heal })
    } else {
      // Causa dano em Pokémon que não são Poison
      const dmg = Math.floor(ctx.self.active.instance.maxHP / 8)
      ctx.applyDamage('self', dmg, null)
      ctx.emit({ type: 'damage', side: 'self', amount: dmg, effectiveness: 'neutral' })
    }
  }
}


// ── Rocky Helmet ─────────────────────────────────────────────────────────────

export const RockyHelmet: BattleEntityHooks = {
  onDamageTaken(ctx, move, _dmg) {
    // Só ativa em moves de contato
    if (!move?.flags.includes('contact')) return
    const dmg = Math.floor(ctx.opponent.active.instance.maxHP / 6)
    ctx.applyDamage('opponent', dmg, null)
    ctx.emit({ type: 'damage', side: 'opponent', amount: dmg, effectiveness: 'neutral' })
    ctx.emit({ type: 'message', text: `${ctx.opponent.active.instance.speciesId} was hurt by the Rocky Helmet!` })
  }
}


// ── Eviolite ─────────────────────────────────────────────────────────────────

export const Eviolite: BattleEntityHooks = {
  modifyDefense(ctx, move, def) {
    // Só funciona se o Pokémon ainda pode evoluir
    const species = dataService.getSpecies(ctx.self.active.instance.speciesId)
    if (species.evos && species.evos.length > 0) {
      return Math.floor(def * 1.5)
    }
    return def
  }
  // modifyDefense é chamado tanto para Def quanto SpDef dependendo da categoria do move
}


// ── Assault Vest ─────────────────────────────────────────────────────────────

export const AssaultVest: BattleEntityHooks = {
  modifyDefense(ctx, move, def) {
    if (move?.category === 'special') return Math.floor(def * 1.5)
    return def
  },
  preventMoveSelection(ctx, move) {
    // Não pode usar status moves
    if (move.category === 'status') return true
    return false
  }
}


// ── Sticky Barb ──────────────────────────────────────────────────────────────

export const StickyBarb: BattleEntityHooks = {
  onEndOfTurn(ctx) {
    const dmg = Math.floor(ctx.self.active.instance.maxHP / 8)
    ctx.applyDamage('self', dmg, null)
    ctx.emit({ type: 'damage', side: 'self', amount: dmg, effectiveness: 'neutral' })
  },
  onDamageTaken(ctx, move) {
    // Transfere para quem usou move de contato
    if (!move?.flags.includes('contact')) return
    const opp = ctx.opponent.active.instance
    if (!opp.heldItem) {
      opp.heldItem = 'sticky-barb'
      ctx.self.active.instance.heldItem = undefined
      ctx.emit({ type: 'message', text: `The Sticky Barb transferred to ${opp.speciesId}!` })
    }
  }
}
```

### Sistema de Berries

Berries são held items com lógica adicional: **consomem a si mesmas** ao ativar e podem ser restauradas por Recycle ou Harvest.

```typescript
// Estado extra no ActivePokemon para berries
interface ActivePokemon {
  // ... campos existentes ...
  consumedBerry: string | null   // ID da berry consumida neste turno (para Recycle/Harvest)
  lastConsumedItem: string | null // Histórico para Recycle (persiste até trocar)
}
```

#### Pinch Berries (ativam em HP baixo)

```typescript
// src/core/items/berries/pinchBerries.ts

// Helper compartilhado: verifica se deve ativar
function shouldActivatePinchBerry(ctx: BattleContext, threshold = 0.25): boolean {
  const pct = ctx.self.active.currentHP / ctx.self.active.instance.maxHP
  // Gluttony ability reduz threshold para 50%
  const limit = ctx.self.active.instance.ability === 'gluttony' ? 0.5 : threshold
  return pct <= limit
}

function consumeBerry(ctx: BattleContext) {
  const berry = ctx.self.active.instance.heldItem!
  ctx.self.active.consumedBerry = berry
  ctx.self.active.lastConsumedItem = berry
  ctx.self.active.instance.heldItem = undefined
}

// Sitrus Berry: cura 25% do HP máximo quando HP ≤ 50%
export const SitrusBerry: BattleEntityHooks = {
  onDamageTaken(ctx) {
    if (!shouldActivatePinchBerry(ctx, 0.5)) return
    consumeBerry(ctx)
    const heal = Math.floor(ctx.self.active.instance.maxHP / 4)
    ctx.heal('self', heal)
    ctx.emit({ type: 'heal', side: 'self', amount: heal })
    ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId} restored HP using its Sitrus Berry!` })
  }
}

// Oran Berry: cura 10 HP fixos quando HP ≤ 50%
export const OranBerry: BattleEntityHooks = {
  onDamageTaken(ctx) {
    if (!shouldActivatePinchBerry(ctx, 0.5)) return
    consumeBerry(ctx)
    ctx.heal('self', 10)
    ctx.emit({ type: 'heal', side: 'self', amount: 10 })
  }
}

// Berries de stat +2 ao HP ≤ 25% (Liechi, Ganlon, Salac, Petaya, Apicot, Lansat, Starf)
const pinchStatBerries: Record<string, { stat: Stat; stages: number }> = {
  'liechi-berry':  { stat: 'atk', stages: 1 },
  'ganlon-berry':  { stat: 'def', stages: 1 },
  'salac-berry':   { stat: 'spe', stages: 1 },
  'petaya-berry':  { stat: 'spa', stages: 1 },
  'apicot-berry':  { stat: 'spd', stages: 1 },
  'lansat-berry':  { stat: 'critRatio', stages: 2 },  // +2 crit ratio
  'starf-berry':   { stat: 'random', stages: 2 },     // stat aleatório +2
}

// Factory para não repetir código
function makePinchStatBerry(stat: Stat, stages: number): BattleEntityHooks {
  return {
    onDamageTaken(ctx) {
      if (!shouldActivatePinchBerry(ctx)) return
      consumeBerry(ctx)
      const s = stat === 'random' ? randomStat() : stat
      ctx.applyStatChange(ctx.self, s, stages)
      ctx.emit({ type: 'stat_change', side: 'self', stat: s, stages })
    }
  }
}

export const LiechiBerry  = makePinchStatBerry('atk', 1)
export const GanlonBerry  = makePinchStatBerry('def', 1)
export const SalacBerry   = makePinchStatBerry('spe', 1)
export const PetayaBerry  = makePinchStatBerry('spa', 1)
export const ApicotBerry  = makePinchStatBerry('spd', 1)
```

#### Lum Berry e Berries de status

```typescript
// Lum Berry: cura qualquer status condition imediatamente
export const LumBerry: BattleEntityHooks = {
  onStatusSet(ctx, status) {
    consumeBerry(ctx)
    ctx.self.active.status = null
    ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId}'s Lum Berry cured its ${status}!` })
  },
  // Também cura confusão
  onVolatileSet(ctx, volatile) {
    if (volatile !== 'confusion') return
    consumeBerry(ctx)
    ctx.removeVolatile('self', 'confusion')
    ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId}'s Lum Berry snapped it out of confusion!` })
  }
}

// Berries de status específico (Chesto=sleep, Pecha=poison, Rawst=burn, etc.)
const statusBerries: Record<string, PersistentStatus> = {
  'chesto-berry': 'sleep',
  'pecha-berry':  'poison',
  'rawst-berry':  'burn',
  'aspear-berry': 'freeze',
  'cheri-berry':  'paralysis',
  'persim-berry': 'confusion',   // volatile, não persistent
}

function makeStatusBerry(cures: PersistentStatus): BattleEntityHooks {
  return {
    onStatusSet(ctx, status) {
      if (status !== cures) return
      consumeBerry(ctx)
      ctx.self.active.status = null
      ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId}'s berry cured its ${status}!` })
    }
  }
}
```

#### Natural Gift

Natural Gift tem poder e tipo determinados pela berry equipada:

```typescript
// src/data/items/natural-gift-table.ts
// Tabela oficial Gen 8
export const naturalGiftData: Record<string, { type: Type; power: number }> = {
  'cheri-berry':   { type: 'Fire',     power: 80 },
  'chesto-berry':  { type: 'Water',    power: 80 },
  'pecha-berry':   { type: 'Electric', power: 80 },
  'rawst-berry':   { type: 'Grass',    power: 80 },
  'aspear-berry':  { type: 'Ice',      power: 80 },
  'sitrus-berry':  { type: 'Psychic',  power: 80 },
  'oran-berry':    { type: 'Poison',   power: 80 },
  'lum-berry':     { type: 'Steel',    power: 80 },
  'salac-berry':   { type: 'Fighting', power: 100 },
  'petaya-berry':  { type: 'Dragon',   power: 100 },
  // ... tabela completa
}

// Hook no move Natural Gift (via flags):
// flags: ['natural-gift']  →  handler especial que:
// 1. Verifica se tem berry equipada
// 2. Consulta naturalGiftData para tipo e power
// 3. Injeta esses valores no cálculo de dano
// 4. Consome a berry ao acertar
```

#### Recycle e Harvest

```typescript
// src/core/moves/implementations/recycle.ts
// Recycle: restaura o último item consumido
export function handleRecycle(ctx: BattleContext): void {
  const last = ctx.self.active.lastConsumedItem
  if (!last) {
    ctx.emit({ type: 'message', text: 'But it failed!' })
    return
  }
  ctx.self.active.instance.heldItem = last
  ctx.self.active.lastConsumedItem = null
  ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId} found one ${last}!` })
}

// Harvest: ability que restaura berry no end-of-turn
// (já documentado na seção de abilities, mas depende do consumedBerry do estado)
export const Harvest: BattleEntityHooks = {
  onEndOfTurn(ctx) {
    const consumed = ctx.self.active.consumedBerry
    if (!consumed) return
    // 50% de chance base, 100% em sol
    const inSun = ctx.battle.weather === 'sun' || ctx.battle.weather === 'harsh-sun'
    const roll  = inSun ? 0 : Math.random()
    if (roll < 0.5 || inSun) {
      ctx.self.active.instance.heldItem = consumed
      ctx.self.active.consumedBerry = null
      ctx.emit({ type: 'message', text: `${ctx.self.active.instance.speciesId} harvested one ${consumed}!` })
    }
  }
}
```

### Itens de batalha do trainer (ação de turno)

Esses itens são usados como **ação** pelo trainer (substitui a escolha de move). Implementados como funções puras fora do sistema de hooks:

```typescript
// src/core/items/trainerItems.ts
interface TrainerItemEffect {
  canUse: (state: BattleState, targetSlot: number) => boolean
  apply:  (state: BattleState, targetSlot: number) => BattleEvent[]
}

export const TrainerItemRegistry: Record<string, TrainerItemEffect> = {
  'potion': {
    canUse: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)
      return pkmn !== null && pkmn.currentHP > 0 && pkmn.currentHP < pkmn.instance.maxHP
    },
    apply: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)!
      const heal = Math.min(20, pkmn.instance.maxHP - pkmn.currentHP)
      pkmn.currentHP += heal
      return [{ type: 'heal', side: 'player', amount: heal }]
    }
  },
  'super-potion':  makeHealItem(50),
  'hyper-potion':  makeHealItem(200),
  'max-potion':    makeHealItem(Infinity),   // cura total
  'full-restore': {
    canUse: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)
      return pkmn !== null && pkmn.currentHP > 0
    },
    apply: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)!
      const healAmt = pkmn.instance.maxHP - pkmn.currentHP
      pkmn.currentHP = pkmn.instance.maxHP
      pkmn.status = null
      return [
        { type: 'heal',         side: 'player', amount: healAmt },
        { type: 'status_cured', side: 'player' },
      ]
    }
  },
  'revive': {
    canUse: (state, slot) => getTeamSlot(state, 'player', slot)?.currentHP === 0,
    apply: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)!
      const heal = Math.floor(pkmn.instance.maxHP / 2)
      pkmn.currentHP = heal
      return [{ type: 'revive', side: 'player', amount: heal }]
    }
  },
  'max-revive': {
    canUse: (state, slot) => getTeamSlot(state, 'player', slot)?.currentHP === 0,
    apply: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)!
      pkmn.currentHP = pkmn.instance.maxHP
      return [{ type: 'revive', side: 'player', amount: pkmn.instance.maxHP }]
    }
  },

  // X items: +2 stages no stat (máx +6, não acumulam além disso)
  'x-attack':   makeXItem('atk'),
  'x-defense':  makeXItem('def'),
  'x-sp-atk':   makeXItem('spa'),
  'x-sp-def':   makeXItem('spd'),
  'x-speed':    makeXItem('spe'),
  'x-accuracy': makeXItem('accuracy'),  // accuracy stage especial
  'dire-hit':   makeXItem('critRatio'), // +1 crit ratio
}

function makeXItem(stat: Stat): TrainerItemEffect {
  return {
    canUse: (state, slot) => {
      const pkmn = getTeamSlot(state, 'player', slot)
      return pkmn !== null && pkmn.currentHP > 0 && getStatStage(state, 'player', stat) < 6
    },
    apply: (state, slot) => {
      applyStatStage(state, 'player', stat, 2)
      return [{ type: 'stat_change', side: 'player', stat, stages: 2 }]
    }
  }
}

// RESTRIÇÃO: itens de batalha não podem ser usados em batalhas de Gym Leader
// ou em Raids — configurável no BattleConfig
interface BattleConfig {
  allowTrainerItems: boolean   // false em gym battles, raids
  allowRun: boolean            // false em batalhas de trainer
  catchable: boolean           // false em batalhas de trainer
}
```

### Itens fora de batalha (overworld)

```typescript
// src/core/items/overworldItems.ts
// Usados na BagScreen ou automaticamente ao ganhar item

interface OverworldItemEffect {
  category: 'medicine' | 'evolution' | 'tm' | 'berry' | 'key'
  canUse?: (pokemon: PokemonInstance) => boolean
  apply?:  (pokemon: PokemonInstance, store: GameStores) => OverworldItemResult
}

// Pedras de evolução, itens de cura fora de batalha, TMs são todos aqui
// TM: chama learnMove() se o Pokémon é compatível com o move
// Pedras: triggeram checkEvolution() com condição 'stone'
```

---

## 10. Princípios de Desenvolvimento

### A regra de ouro para este projeto

> **Se você precisa explicar para a IA o que uma classe faz antes de pedir ajuda, ela é complexa demais.**

Cada arquivo deve ser autoexplicativo pelo nome e ter responsabilidade única o suficiente para que um prompt direto ("adicione Intimidate ao AbilityRegistry") funcione sem contexto extra.

---

### SOLID aplicado — só onde faz sentido

#### S — Single Responsibility ✅ sempre

Cada arquivo faz uma coisa. Se o nome precisa de "and", divide.

```
✅ src/core/battle/damage.ts        → só calcula dano
✅ src/core/abilities/registry.ts   → só mapeia ability id → hooks
✅ src/core/items/berries/sitrus.ts → só implementa Sitrus Berry

❌ src/core/battle/battleAndItems.ts → duas responsabilidades
❌ src/core/PokemonManager.ts        → nome vago = responsabilidade vaga
```

**Regra prática:** arquivo com mais de ~150 linhas provavelmente está fazendo coisas demais. Quebre antes de continuar.

---

#### O — Open/Closed ✅ na engine, ❌ nas telas

A engine de batalha é open/closed por design: adicionar uma ability ou item **nunca modifica** código existente, só adiciona novos arquivos. Isso é o hook system.

Mas nas telas React? Não force isso. Uma `BagScreen` que cresce com novos tipos de item é só crescimento normal — não precisa de Strategy Pattern para renderizar abas.

```typescript
// ✅ Engine: open/closed por arquitetura
// Novo item: cria o arquivo, registra no registry. Fim.
export const HeldItemRegistry = {
  'leftovers':   Leftovers,
  'rocky-helmet': RockyHelmet,
  // adicionar aqui não quebra nada
}

// ❌ Não fazer isso nas telas:
// Não crie ItemRendererFactory com Strategy para cada categoria de item
// Um switch/case na BagScreen é perfeitamente aceitável
```

---

#### L — Liskov Substitution ✅ implícito via interface

`BattleEntityHooks` garante LSP: qualquer ability ou item pode ser substituído por qualquer outro sem quebrar a engine. Você não precisa pensar nisso ativamente — a interface já impõe.

---

#### I — Interface Segregation ✅ via hooks opcionais

Todos os métodos de `BattleEntityHooks` são opcionais (`?`). Uma ability que só precisa de `modifySpeed` não é forçada a implementar `onDamageTaken`. Isso é ISP por design — sem interfaces gordas.

```typescript
// ✅ Implementa só o que precisa
export const SwiftSwim: BattleEntityHooks = {
  modifySpeed(ctx, speed) {
    return ctx.battle.weather === 'rain' ? speed * 2 : speed
  }
  // Não precisa dos outros 20 hooks
}
```

---

#### D — Dependency Inversion ⚠️ só onde há múltiplas implementações reais

Não crie interfaces abstratas por hábito. Crie quando você **tem ou terá** múltiplas implementações concretas.

```typescript
// ❌ Overengineering — só tem uma implementação, nunca vai ter outra
interface ISpriteLoader { load(id: string): Promise<HTMLImageElement> }
class HttpSpriteLoader implements ISpriteLoader { ... }

// ✅ Simples — singleton direto, fácil para a IA trabalhar
export const spriteCache = new SpriteCache()

// ✅ DI justificado — IA e player têm lógicas genuinamente diferentes
interface OpponentStrategy {
  chooseAction(state: BattleState): BattleAction
}
class RandomAI     implements OpponentStrategy { ... }
class SmartAI      implements OpponentStrategy { ... }
class OptimalAI    implements OpponentStrategy { ... }
// Gym leaders recebem OpponentStrategy no construtor
```

---

### Regras práticas para trabalhar com AI

#### 1. Arquivos pequenos e focados são prompts melhores

A IA performa melhor com contexto limitado e preciso. Um arquivo de 80 linhas com uma responsabilidade clara gera código melhor do que um arquivo de 400 linhas com várias.

```
❌ "Aqui está o BattleEngine.ts com 600 linhas, adicione o sistema de terrain"
✅ "Aqui está o terrain.ts (vazio), implemente os 4 terrains seguindo o padrão
    do weather.ts (anexo, 60 linhas)"
```

#### 2. Convenções explícitas valem mais que comentários

Nomes consistentes eliminam a necessidade de explicar contexto:

```typescript
// Convenções deste projeto — sempre seguir:
// - Hooks de ability/item: sempre prefixo on/modify/prevent
// - Registries: sempre Record<string, T> exportado como const
// - Funções puras da engine: sempre (state, ...args) => resultado
// - Stores Zustand: sempre useXxxStore, arquivo xxxStore.ts
// - Telas React: sempre XxxScreen.tsx em src/screens/XxxScreen/
// - Componentes reutilizáveis: sempre XxxComponent ou só Xxx em src/components/
```

#### 3. Nunca deixe a IA escolher a arquitetura

A IA é ótima para implementar dentro de padrões definidos. Péssima para definir os padrões. Use os documentos de arquitetura como âncora:

```
✅ "Implemente a ability Intimidate seguindo o padrão do arquivo
    swiftSwim.ts e registre no AbilityRegistry"

❌ "Implemente o sistema de abilities"
   → A IA vai inventar uma arquitetura própria que conflita com a sua
```

#### 4. Estrutura de pastas como documentação viva

```
src/
  core/                  ← lógica pura, zero React, zero UI
    battle/
      battle.ts          ← loop principal (resolveTurn)
      damage.ts          ← cálculo de dano
      capture.ts         ← fórmula de captura
      exp.ts             ← ganho de XP e level up
      evolution.ts       ← condições de evolução
      ai/
        randomAI.ts
        smartAI.ts
        optimalAI.ts
    abilities/
      registry.ts        ← AbilityRegistry
      implementations/   ← um arquivo por ability
        intimidate.ts
        swiftSwim.ts
        protean.ts
        ...
    items/
      heldItems/
        registry.ts      ← HeldItemRegistry
        implementations/ ← um arquivo por item
          choiceScarf.ts
          lifeOrb.ts
          leftovers.ts
          ...
        berries/         ← separado por volume
          registry.ts
          pinchBerries.ts
          statusBerries.ts
          lumBerry.ts
      trainerItems.ts    ← itens usados como ação de turno
      overworldItems.ts  ← itens usados fora de batalha
    moves/
      registry.ts        ← MoveRegistry (flags + efeitos)
      flagHandlers.ts    ← handlers de move flags
      implementations/   ← só moves com lógica que não cabe em flags
        naturalGift.ts
        weatherBall.ts
        transform.ts
    pokemon/
      stats.ts           ← cálculo de stats com EV/IV/Nature
      learnset.ts        ← moves disponíveis por nível
    data/
      DataService.ts     ← singleton de acesso a dados
    save/
      migrations.ts      ← pipeline de migração de save
      saveBuilder.ts     ← monta SaveFile a partir dos stores

  store/                 ← Zustand stores (estado global)
    playerStore.ts
    teamStore.ts
    boxStore.ts
    inventoryStore.ts
    battleStore.ts       ← estado da batalha em andamento
    settingsStore.ts

  screens/               ← telas React
    TitleScreen/
    WorldScreen/
    CityScreen/
    BattleScreen/
      BattleScreen.tsx
      BattleRenderer.ts  ← classe Canvas (não é componente React)
      BattleHUD.tsx      ← HUD React sobre o canvas
      MoveMenu.tsx
      SwitchMenu.tsx
    TeamScreen/
    BoxScreen/
    BagScreen/
    PokemonDetailScreen/
    PokedexScreen/
    GymScreen/
    RaidScreen/
    SettingsScreen/

  components/            ← componentes reutilizáveis
    PokemonSprite.tsx
    TypeBadge.tsx
    StatBar.tsx
    HPBar.tsx
    StatusIcon.tsx
    PokemonCard.tsx      ← card resumido (usado no TeamScreen e BoxScreen)

  hooks/                 ← custom hooks React
    useSave.ts
    useBattle.ts         ← interface entre React e a engine
    useNavigationGuard.ts

  assets/
    sprites/             ← sprites cacheados localmente (shiny, ícones)
    audio/               ← cries, BGMs
    images/              ← fundos de batalha, mapas de região

  data/                  ← JSONs de design do jogo
    encounters/
    gyms/
    raids/
    shops/
    world/
    items/
```

---

### Testes — estratégia balanceada

**Princípio:** testes onde um bug silencioso custa caro. Sem testes onde um bug é imediatamente visível na UI.

#### Testar obrigatoriamente (lógica crítica invisível)

```typescript
// src/core/battle/__tests__/damage.test.ts
// A fórmula de dano tem 8 modificadores encadeados.
// Um erro silencioso quebra toda a experiência sem aviso visual.

describe('calcDamage', () => {
  it('calcula dano base corretamente', () => {
    const dmg = calcDamage(
      { level: 50, effectiveAtk: 100 },
      { effectiveDef: 100 },
      { basePower: 80, category: 'physical' },
      makeDefaultBattleState()
    )
    expect(dmg).toBe(58)  // valor calculado manualmente
  })

  it('aplica STAB corretamente', () => { ... })
  it('aplica super effective 2x', () => { ... })
  it('aplica critical hit 1.5x', () => { ... })
  it('aplica burn penalty em moves físicos', () => { ... })
  it('aplica Multiscale quando HP = 100%', () => { ... })
})

// src/core/battle/__tests__/capture.test.ts
// Fórmula de captura é complexa e erros são difíceis de detectar
// (o jogo parece funcionar mas taxas de captura ficam erradas)

describe('calcCaptureRate', () => {
  it('captura garantida com Master Ball', () => { ... })
  it('aplica bônus de Ultra Ball (2x)', () => { ... })
  it('aplica bônus de status (sleep/freeze = 2.5x)', () => { ... })
  it('taxa correta para Pokémon com catchRate 45 em HP cheio', () => { ... })
})

// src/core/battle/__tests__/abilities.test.ts
describe('SwiftSwim', () => {
  it('dobra speed em chuva', () => { ... })
  it('não ativa em outros weathers', () => { ... })
})

describe('Intimidate', () => {
  it('reduz Attack do oponente em 1 stage ao entrar', () => { ... })
  it('não ativa contra Clear Body', () => { ... })
})
```

#### Não testar (visível imediatamente na UI)

```typescript
// ❌ Não vale o esforço — quebrou? Você vê na hora
// - Componentes React renderizando corretamente
// - Animações e transições de tela  
// - Sprites carregando
// - Layout do BattleHUD
// - Navegação entre telas
```

#### Configuração de testes (mínima)

```json
// package.json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

```typescript
// vite.config.ts — Vitest é integrado ao Vite, zero config extra
import { defineConfig } from 'vite'
export default defineConfig({
  test: {
    include: ['src/core/**/__tests__/**/*.test.ts'],
    // Só testa src/core — engine pura, sem DOM, sem React
  }
})
```

**Por que Vitest e não Jest?** Mesmo config do Vite, sem babel transform separado, muito mais rápido. A IA conhece os dois igualmente bem.

---

### O que não fazer (anti-patterns para este projeto)

```typescript
// ❌ God object — a IA vai encher de responsabilidades com o tempo
class PokemonGame {
  battle() { ... }
  save() { ... }
  render() { ... }
  loadData() { ... }
}

// ❌ Abstração prematura — não há segundo BattleEngine ainda
interface IBattleEngine { ... }
class BattleEngineImpl implements IBattleEngine { ... }

// ❌ Barrel exports gigantes que a IA adora criar
// src/core/index.ts com 50 exports → contexto ambíguo para o Copilot
export * from './battle'
export * from './abilities'
export * from './items'
// ...

// ❌ Comentários que explicam o quê (o código já diz)
// Calculates damage  ← inútil
const dmg = calcDamage(...)

// ✅ Comentários que explicam o porquê (contexto não óbvio)
// Gen 6+: critical hits ignoram stat drops do atacante e boosts do defensor
const atkForCrit = isCritical ? baseAtk : modifiedAtk

// ❌ Tipos genéricos onde tipos específicos bastam
function applyEffect(target: any, effect: object): void

// ✅ Tipos específicos — a IA gera código melhor com tipos precisos
function applyStatChange(side: BattleSide, stat: Stat, stages: number): void
```

---

### Checklist antes de commitar

```
□ O arquivo tem menos de 150 linhas? (se não, provavelmente precisa quebrar)
□ O nome do arquivo descreve exatamente o que ele faz?
□ Se adicionei uma ability/item, registrei no Registry?
□ Se modifiquei a fórmula de dano ou captura, os testes ainda passam?
□ Tem algum 'any' que poderia ser tipado melhor?
□ A IA gerou alguma abstração que não existia no ARCHITECTURE.md?
  → Se sim, ou remove ou documenta aqui antes de continuar
```
