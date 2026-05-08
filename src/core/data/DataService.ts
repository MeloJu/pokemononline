import { Dex, type ModdedDex } from '@pkmn/dex'

type DexMove = ReturnType<ModdedDex['moves']['get']>
type DexSpecies = ReturnType<ModdedDex['species']['get']>
type DexType = ReturnType<ModdedDex['types']['get']>
type DexLearnset = ReturnType<ModdedDex['learnsets']['get']>

export class DataService {
  private dex = Dex.forGen(9)

  getMove(id: string): DexMove {
    return this.dex.moves.get(id)
  }

  getSpecies(id: string): DexSpecies {
    return this.dex.species.get(id)
  }

  getType(id: string): DexType {
    return this.dex.types.get(id)
  }

  getLearnset(id: string): DexLearnset | null {
    const learnsets = this.dex.learnsets
    return learnsets ? learnsets.get(id) : null
  }
}

export const dataService = new DataService()
