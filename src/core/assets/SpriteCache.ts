export interface SpriteOptions {
  back?: boolean
  shiny?: boolean
  format?: 'png' | 'gif' | 'webp'
  set?: string
}

interface SpriteCacheConfig {
  basePath: string
  spriteSet: string
  defaultFormat: 'png' | 'gif' | 'webp'
}

const defaultConfig: SpriteCacheConfig = {
  basePath: `${import.meta.env.BASE_URL}assets/sprites`,
  spriteSet: 'showdown-xyani',
  defaultFormat: 'gif'
}

export class SpriteCache {
  private cache = new Map<string, HTMLImageElement>()
  private config: SpriteCacheConfig

  constructor(config: Partial<SpriteCacheConfig> = {}) {
    this.config = { ...defaultConfig, ...config }
  }

  setBasePath(basePath: string) {
    this.config.basePath = basePath
  }

  setSpriteSet(spriteSet: string) {
    this.config.spriteSet = spriteSet
  }

  getSpriteUrl(speciesId: string, opts: SpriteOptions = {}): string {
    const format = opts.format ?? this.config.defaultFormat
    const spriteSet = opts.set ?? this.config.spriteSet
    const suffix = `${opts.back ? '-back' : ''}${opts.shiny ? '-shiny' : ''}`
    const folder = `${spriteSet}${suffix}`

    return `${this.config.basePath}/${folder}/${speciesId}.${format}`
  }

  async load(speciesId: string, opts: SpriteOptions = {}): Promise<HTMLImageElement> {
    const key = `${speciesId}-${opts.set ?? this.config.spriteSet}-${opts.back ? 'b' : 'f'}-${opts.shiny ? 's' : 'n'}-${opts.format ?? this.config.defaultFormat}`

    if (this.cache.has(key)) {
      return this.cache.get(key)!
    }

    const img = new Image()
    img.src = this.getSpriteUrl(speciesId, opts)
    await new Promise((resolve, reject) => {
      img.onload = () => resolve(true)
      img.onerror = () => reject(new Error(`Failed to load sprite: ${img.src}`))
    })

    this.cache.set(key, img)
    return img
  }

  async preloadTeam(speciesIds: string[], opts: SpriteOptions = {}) {
    await Promise.all(speciesIds.map((id) => this.load(id, opts)))
  }
}

export const spriteCache = new SpriteCache()
