import { Dex } from '@pkmn/data'

type DexMove = ReturnType<Dex['moves']['get']>
type DexSpecies = ReturnType<Dex['species']['get']>
type DexType = ReturnType<Dex['types']['get']>

export class DataService {
  private dex = new Dex('gen9')

  getMove(id: string): DexMove {
    return this.dex.moves.get(id)
  }

  getSpecies(id: string): DexSpecies {
    return this.dex.species.get(id)
  }

  getType(id: string): DexType {
    return this.dex.types.get(id)
  }
}

export const dataService = new DataService()
