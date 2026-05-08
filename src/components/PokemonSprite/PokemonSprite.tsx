import { spriteCache } from '../../core/assets/SpriteCache'

export interface PokemonSpriteProps {
  speciesId: string
  alt?: string
  size?: number
  back?: boolean
  shiny?: boolean
  set?: string
  format?: 'png' | 'gif' | 'webp'
  className?: string
}

export default function PokemonSprite({
  speciesId,
  alt,
  size = 96,
  back,
  shiny,
  set,
  format,
  className
}: PokemonSpriteProps) {
  const src = spriteCache.getSpriteUrl(speciesId, { back, shiny, set, format })
  const label = alt ?? speciesId

  return (
    <img
      className={className}
      src={src}
      alt={label}
      width={size}
      height={size}
      loading="lazy"
    />
  )
}
