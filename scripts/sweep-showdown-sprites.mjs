import { spawn } from 'node:child_process'
import process from 'node:process'

const INDEX_URL = 'https://play.pokemonshowdown.com/sprites/'
const DEFAULT_LIMIT = 12
const args = parseArgs(process.argv.slice(2))

const html = await fetchText(INDEX_URL)
const dirs = Array.from(extractDirectories(html))

const targets = dirs.filter(isSpriteDir).sort()
if (targets.length === 0) {
  console.log('No sprite directories found in Showdown index.')
  process.exit(1)
}

console.log(`Found ${targets.length} sprite directories. Starting sweep...`)

for (const dir of targets) {
  const baseUrl = `${INDEX_URL}${dir}`
  const outDir = getOutDir(dir)
  const needsGif = dir.includes('ani')

  const fetchArgs = [
    'scripts/fetch-showdown-sprites.mjs',
    '--set',
    dir,
    '--base-url',
    baseUrl,
    '--out',
    outDir,
    '--include-forms',
    '--include-nonstandard',
    '--limit',
    String(args.limit)
  ]

  if (needsGif) {
    fetchArgs.push('--ext', 'gif')
  } else {
    fetchArgs.push('--ext', 'png')
  }

  console.log(`\n[${dir}] -> ${outDir}`)
  await runNode(fetchArgs)
}

console.log('\nSweep complete.')

function parseArgs(argv) {
  const result = { limit: DEFAULT_LIMIT }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--limit') {
      result.limit = Number(argv[index + 1]) || result.limit
      index += 1
    }
  }

  return result
}

async function fetchText(url) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (${response.status})`)
  }
  return response.text()
}

function extractDirectories(html) {
  const regex = /href="\.\/([^"#?]+)"/g
  const dirs = new Set()
  let match

  while ((match = regex.exec(html))) {
    const name = match[1].replace(/\/$/, '')
    if (name && !name.includes('/')) {
      dirs.add(name)
    }
  }

  return dirs
}

function isSpriteDir(name) {
  if (!name) {
    return false
  }

  const lower = name.toLowerCase()
  if (lower.includes('icons') || lower.includes('bgs')) {
    return false
  }

  if (
    lower.startsWith('categories') ||
    lower.startsWith('digimon') ||
    lower.startsWith('itemicons') ||
    lower.startsWith('misc') ||
    lower.startsWith('substitutes') ||
    lower.startsWith('trainers') ||
    lower.startsWith('types') ||
    lower.startsWith('pokemonicons')
  ) {
    return false
  }

  if (lower.startsWith('gen') || lower.startsWith('ani') || lower.startsWith('xyani') || lower.startsWith('home') || lower.startsWith('dex')) {
    return true
  }

  return false
}

function getOutDir(name) {
  if (name === 'gen5') {
    return 'src/assets/sprites/showdown'
  }
  if (name === 'gen5-shiny') {
    return 'src/assets/sprites/showdown-shiny'
  }
  if (name === 'ani') {
    return 'src/assets/sprites/showdown-ani'
  }
  if (name === 'ani-shiny') {
    return 'src/assets/sprites/showdown-ani-shiny'
  }

  return `src/assets/sprites/showdown-${name}`
}

function runNode(nodeArgs) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, nodeArgs, { stdio: 'inherit' })
    child.on('close', (code) => {
      if (code === 0) {
        resolve()
        return
      }
      reject(new Error(`Process exited with code ${code}`))
    })
  })
}
