import { access, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const DEFAULT_POKEDEX_URL = 'https://play.pokemonshowdown.com/data/pokedex.json'
const DEFAULT_OUT_DIR = 'src/assets/sprites/showdown'
const DEFAULT_SET = 'gen5'
const DEFAULT_LIMIT = 8

const POKEAPI_NAME_OVERRIDES = {
  greninjabond: 'greninja-battle-bond',
  vivillonpokeball: 'vivillon-poke-ball',
  meowsticf: 'meowstic-female',
  rockruffdusk: 'rockruff-own-tempo',
  miniormeteor: 'minior-red-meteor',
  necrozmaduskmane: 'necrozma-dusk',
  necrozmadawnwings: 'necrozma-dawn',
  sinisteaantique: 'sinistea',
  polteageistantique: 'polteageist',
  indeedeef: 'indeedee-female',
  basculegionf: 'basculegion-female',
  oinkolognef: 'oinkologne-female',
  mausholdfour: 'maushold-family-of-four',
  squawkabillyblue: 'squawkabilly-blue-plumage',
  squawkabillyyellow: 'squawkabilly-yellow-plumage',
  squawkabillywhite: 'squawkabilly-white-plumage',
  poltchageistartisan: 'poltchageist',
  sinistchamasterpiece: 'sinistcha',
  ogerponwellspring: 'ogerpon-wellspring-mask',
  ogerponhearthflame: 'ogerpon-hearthflame-mask',
  ogerponcornerstone: 'ogerpon-cornerstone-mask',
  ogerpontealtera: 'ogerpon',
  ogerponwellspringtera: 'ogerpon-wellspring-mask',
  ogerponhearthflametera: 'ogerpon-hearthflame-mask',
  ogerponcornerstonetera: 'ogerpon-cornerstone-mask'
}

const options = parseArgs(process.argv.slice(2))
if (options.help) {
  printHelp()
  process.exit(0)
}

const outDir = path.resolve(process.cwd(), options.outDir)
const baseUrl = options.baseUrl || `https://play.pokemonshowdown.com/sprites/${options.set}`
const ext = normalizeExt(options.ext || inferExt(options.set))

const pokedex = await fetchJson(options.pokedexUrl)
const entries = Object.entries(pokedex)
  .filter(([, entry]) => isEligible(entry, options))
  .map(([id, entry]) => ({ id, entry }))

if (options.dryRun) {
  console.log(`[dry-run] Would download ${entries.length} sprites.`)
  process.exit(0)
}

await mkdir(outDir, { recursive: true })

const availableIds = []
const missingIds = []
const failedIds = []

let downloaded = 0
let skipped = 0

const isShinySet = options.set.includes('shiny')
const pokeApiCache = new Map()

const tasks = entries.map(({ id, entry }) => async () => {
  const fileId = getShowdownFileId(id, entry, options)
  const fileName = `${id}.${ext}`
  const filePath = path.join(outDir, fileName)

  if (!options.force && (await fileExists(filePath))) {
    skipped += 1
    availableIds.push(id)
    return
  }

  const url = `${trimSlash(baseUrl)}/${encodeURIComponent(fileId)}.${ext}`

  let response
  try {
    response = await fetch(url)
  } catch {
    failedIds.push(id)
    return
  }

  if (response.status === 404) {
    if (options.fallback === 'pokeapi') {
      const fallbackResult = await fetchFromPokeApi(entry, id, isShinySet, pokeApiCache)
      if (fallbackResult.ok) {
        await writeFile(filePath, fallbackResult.buffer)
        downloaded += 1
        availableIds.push(id)
        return
      }
    }

    missingIds.push(id)
    return
  }

  if (!response.ok) {
    failedIds.push(id)
    return
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  await writeFile(filePath, buffer)
  downloaded += 1
  availableIds.push(id)
})

await runPool(tasks, options.limit)

await writeFile(
  path.join(outDir, 'index.json'),
  JSON.stringify(availableIds.sort(), null, 2) + '\n',
  'utf8'
)

console.log(
  `Done. Downloaded ${downloaded}, skipped ${skipped}, missing ${missingIds.length}, failed ${failedIds.length}.`
)
if (missingIds.length > 0) {
  console.log(`Missing sample: ${missingIds.slice(0, 20).join(', ')}${missingIds.length > 20 ? ' ...' : ''}`)
}
if (failedIds.length > 0) {
  console.log(`Failed sample: ${failedIds.slice(0, 20).join(', ')}${failedIds.length > 20 ? ' ...' : ''}`)
}
console.log(`Output: ${outDir}`)

function parseArgs(args) {
  const result = {
    outDir: DEFAULT_OUT_DIR,
    set: DEFAULT_SET,
    baseUrl: '',
    ext: '',
    pokedexUrl: DEFAULT_POKEDEX_URL,
    includeForms: false,
    includeNonstandard: false,
    fallback: '',
    force: false,
    limit: DEFAULT_LIMIT,
    dryRun: false,
    help: false
  }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]

    switch (arg) {
      case '--out':
        result.outDir = args[index + 1] || result.outDir
        index += 1
        break
      case '--set':
        result.set = args[index + 1] || result.set
        index += 1
        break
      case '--base-url':
        result.baseUrl = args[index + 1] || result.baseUrl
        index += 1
        break
      case '--ext':
        result.ext = args[index + 1] || result.ext
        index += 1
        break
      case '--pokedex-url':
        result.pokedexUrl = args[index + 1] || result.pokedexUrl
        index += 1
        break
      case '--limit':
        result.limit = Number(args[index + 1]) || result.limit
        index += 1
        break
      case '--include-forms':
        result.includeForms = true
        break
      case '--include-nonstandard':
        result.includeNonstandard = true
        break
      case '--fallback':
        result.fallback = args[index + 1] || result.fallback
        index += 1
        break
      case '--force':
        result.force = true
        break
      case '--dry-run':
        result.dryRun = true
        break
      case '--help':
      case '-h':
        result.help = true
        break
      default:
        if (arg.startsWith('--')) {
          console.error(`Unknown option: ${arg}`)
          result.help = true
        }
        break
    }
  }

  return result
}

function printHelp() {
  console.log(`Usage: node scripts/fetch-showdown-sprites.mjs [options]

Options:
  --out <dir>           Output directory (default: ${DEFAULT_OUT_DIR})
  --set <name>          Sprite set under /sprites (default: ${DEFAULT_SET})
  --base-url <url>      Override the sprite base URL
  --ext <ext>           File extension (default: inferred from --set)
  --pokedex-url <url>   Override Pokedex data URL
  --limit <n>           Concurrent downloads (default: ${DEFAULT_LIMIT})
  --include-forms       Include alternate forms
  --include-nonstandard Include non-standard entries
  --fallback <mode>      Try another source (use: pokeapi)
  --force               Redownload existing files
  --dry-run             Print counts without downloading
  --help, -h            Show help
`)
}

function isEligible(entry, options) {
  if (!entry || typeof entry !== 'object') {
    return false
  }

  if (typeof entry.num !== 'number' || entry.num <= 0) {
    return false
  }

  if (!options.includeNonstandard && entry.isNonstandard) {
    return false
  }

  if (!options.includeForms && entry.baseSpecies && entry.baseSpecies !== entry.name) {
    return false
  }

  return true
}

async function fetchJson(url) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (${response.status})`)
  }
  return response.json()
}

async function fileExists(filePath) {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

function inferExt(setName) {
  return setName.startsWith('ani') ? 'gif' : 'png'
}

function normalizeExt(ext) {
  return ext.replace(/^\./, '')
}

function trimSlash(value) {
  return value.endsWith('/') ? value.slice(0, -1) : value
}

function getShowdownFileId(id, entry, options) {
  const setName = options.set || ''
  const baseUrl = options.baseUrl || ''
  const isXyAni = setName.startsWith('xyani') || baseUrl.includes('/xyani')

  if (!isXyAni) {
    return id
  }

  if (entry?.baseSpecies && entry?.forme) {
    return `${toId(entry.baseSpecies)}-${toId(entry.forme)}`
  }

  return id
}

function toId(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

async function fetchFromPokeApi(entry, id, isShinySet, cache) {
  const normalizedName = getPokeApiName(entry, id)
  if (cache.has(normalizedName)) {
    return cache.get(normalizedName)
  }

  const endpoints = [
    `https://pokeapi.co/api/v2/pokemon/${normalizedName}`,
    `https://pokeapi.co/api/v2/pokemon-form/${normalizedName}`
  ]

  for (const apiUrl of endpoints) {
    const response = await fetch(apiUrl)
    if (!response.ok) {
      continue
    }

    const data = await response.json()
    const spriteUrl = isShinySet ? data?.sprites?.front_shiny : data?.sprites?.front_default
    if (!spriteUrl) {
      continue
    }

    const spriteResponse = await fetch(spriteUrl)
    if (!spriteResponse.ok) {
      continue
    }

    const buffer = Buffer.from(await spriteResponse.arrayBuffer())
    const result = { ok: true, buffer }
    cache.set(normalizedName, result)
    return result
  }

  const result = { ok: false, buffer: null }
  cache.set(normalizedName, result)
  return result
}

function getPokeApiName(entry, id) {
  const override = POKEAPI_NAME_OVERRIDES[id]
  if (override) {
    return override
  }

  if (entry?.baseSpecies === 'Pikachu' && entry.forme) {
    const forme = normalizePokemonName(entry.forme)
    return `pikachu-${forme}-cap`
  }

  if (entry?.baseSpecies === 'Tauros' && entry.forme) {
    const forme = normalizePokemonName(entry.forme)
    if (forme.startsWith('paldea')) {
      return `tauros-${forme}-breed`
    }
  }

  return normalizePokemonName(entry.name)
}

function normalizePokemonName(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u2640/g, '-f')
    .replace(/\u2642/g, '-m')
    .replace(/[.'’]/g, '')
    .replace(/[:]/g, '')
    .replace(/\s+/g, '-')
    .replace(/--+/g, '-')
    .toLowerCase()
}

async function runPool(tasks, limit) {
  const executing = new Set()

  for (const task of tasks) {
    const promise = task().finally(() => executing.delete(promise))
    executing.add(promise)

    if (executing.size >= limit) {
      await Promise.race(executing)
    }
  }

  await Promise.all(executing)
}
