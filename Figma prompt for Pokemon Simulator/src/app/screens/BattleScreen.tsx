import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ArrowLeft } from 'lucide-react';

export function BattleScreen() {
  const navigate = useNavigate();

  const moves = [
    { name: 'Tackle', type: 'Normal', pp: '35/35' },
    { name: 'Growl', type: 'Normal', pp: '40/40' },
    { name: 'Quick Attack', type: 'Normal', pp: '30/30' },
    { name: 'Thunder Shock', type: 'Electric', pp: '30/30' },
  ];

  const team = [
    { name: 'Pikachu', hp: 35, maxHp: 35, status: 'Active' },
    { name: 'Charizard', hp: 78, maxHp: 78, status: null },
    { name: 'Blastoise', hp: 79, maxHp: 79, status: null },
    { name: 'Venusaur', hp: 80, maxHp: 80, status: null },
    { name: 'Snorlax', hp: 160, maxHp: 160, status: null },
    { name: 'Dragonite', hp: 91, maxHp: 91, status: null },
  ];

  return (
    <div className="size-full flex flex-col bg-background">
      {/* Header */}
      <div className="bg-white/40 backdrop-blur-sm border-b border-white/50 shadow-sm">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/world')}
              className="p-2 hover:bg-white/60 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-xl bg-gradient-to-r from-primary to-[#8b5cf6] bg-clip-text text-transparent">
              Battle
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">Turn 1</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 overflow-auto">
        {/* Left Side - Battle Field + Actions */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Battle Field */}
          <Card className="flex-1 bg-gradient-to-b from-[#a8d5e2]/30 to-[#d4e9f2]/30 backdrop-blur-sm min-h-[400px] relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-blue-100/20 via-green-100/20 to-green-200/30" />

            {/* Opponent Side */}
            <div className="absolute top-8 right-12">
              <div className="flex flex-col items-end gap-2">
                <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-md border border-border">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-medium">Opponent's Pokemon</span>
                    <span className="text-sm bg-muted px-2 py-0.5 rounded">Lv. 50</span>
                  </div>
                  <div className="w-48 bg-muted rounded-full h-2 overflow-hidden">
                    <div className="bg-green-500 h-full" style={{ width: '75%' }} />
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">HP: 75/100</div>
                </div>
                {/* Opponent Pokemon Placeholder */}
                <div className="w-32 h-32 bg-gradient-to-br from-muted to-accent/50 rounded-lg shadow-lg border-2 border-white flex items-center justify-center">
                  <div className="w-20 h-20 bg-primary/20 rounded-full" />
                </div>
              </div>
            </div>

            {/* Player Side */}
            <div className="absolute bottom-8 left-12">
              <div className="flex flex-col items-start gap-2">
                {/* Player Pokemon Placeholder */}
                <div className="w-32 h-32 bg-gradient-to-br from-muted to-accent/50 rounded-lg shadow-lg border-2 border-white flex items-center justify-center">
                  <div className="w-20 h-20 bg-accent/40 rounded-full" />
                </div>
                <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-md border border-border">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-medium">Your Pokemon</span>
                    <span className="text-sm bg-muted px-2 py-0.5 rounded">Lv. 50</span>
                  </div>
                  <div className="w-48 bg-muted rounded-full h-2 overflow-hidden">
                    <div className="bg-green-500 h-full" style={{ width: '100%' }} />
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">HP: 35/35</div>
                </div>
              </div>
            </div>

            {/* Battle Ground Lines */}
            <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-green-900/10 to-transparent" />
          </Card>

          {/* Action Panel */}
          <div className="grid grid-cols-2 gap-4">
            {/* Moves */}
            <Card className="bg-white/60 backdrop-blur-sm">
              <h3 className="mb-3 text-foreground">Attack</h3>
              <div className="grid grid-cols-2 gap-2">
                {moves.map((move, index) => (
                  <button
                    key={index}
                    className="px-3 py-2 bg-white hover:bg-primary/10 border border-border rounded-lg text-left transition-colors"
                  >
                    <div className="text-sm font-medium">{move.name}</div>
                    <div className="text-xs text-muted-foreground flex justify-between">
                      <span>{move.type}</span>
                      <span>{move.pp}</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            {/* Options */}
            <Card className="bg-white/60 backdrop-blur-sm">
              <h3 className="mb-3 text-foreground">Options</h3>
              <div className="flex flex-col gap-2">
                <Button variant="secondary" className="w-full justify-start">
                  Switch
                </Button>
                <Button variant="secondary" className="w-full justify-start">
                  Bag
                </Button>
                <Button variant="secondary" className="w-full justify-start">
                  Run
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {/* Right Side - Battle Info + Team */}
        <div className="flex flex-col gap-4">
          {/* Battle Info */}
          <Card className="bg-white/60 backdrop-blur-sm">
            <h3 className="mb-3 text-foreground">Battle Info</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Format:</span>
                <span className="font-medium">Single Battle</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Turn:</span>
                <span className="font-medium">1</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Weather:</span>
                <span className="font-medium">Clear</span>
              </div>
            </div>
          </Card>

          {/* Team */}
          <Card className="bg-white/60 backdrop-blur-sm flex-1">
            <h3 className="mb-3 text-foreground">Your Team</h3>
            <div className="space-y-2">
              {team.map((pokemon, index) => (
                <div
                  key={index}
                  className={`p-2 rounded-lg border transition-colors ${
                    pokemon.status === 'Active'
                      ? 'bg-primary/10 border-primary'
                      : 'bg-white hover:bg-muted/30 border-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{pokemon.name}</span>
                    {pokemon.status === 'Active' && (
                      <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-green-500 h-full transition-all"
                      style={{ width: `${(pokemon.hp / pokemon.maxHp) * 100}%` }}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    HP: {pokemon.hp}/{pokemon.maxHp}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
