import pokeballs from '../../data/items/pokeballs.json'

export interface PokeballDefinition {
  id: string
  name: string
  modifier: number
}

const balls = pokeballs as PokeballDefinition[]

export function getPokeball(id: string): PokeballDefinition | undefined {
  return balls.find((ball) => ball.id === id)
}

export function listPokeballs(): PokeballDefinition[] {
  return balls
}
