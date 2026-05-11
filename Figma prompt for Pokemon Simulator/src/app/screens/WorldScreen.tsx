import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { MapPin } from 'lucide-react';

const locations = [
  { id: 1, name: 'Pallet Town', description: 'Where your journey begins', locked: false },
  { id: 2, name: 'Viridian City', description: 'A gateway to the forest', locked: false },
  { id: 3, name: 'Pewter City', description: 'Home of the first gym', locked: true },
  { id: 4, name: 'Cerulean City', description: 'The water-type paradise', locked: true },
  { id: 5, name: 'Vermilion City', description: 'Port town with electric energy', locked: true },
];

export function WorldScreen() {
  const navigate = useNavigate();

  return (
    <div className="size-full flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#a8d5e2] via-[#e8f4f8] to-[#d4e9f2]" />

      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-20 right-20 w-96 h-96 bg-primary rounded-full blur-3xl" />
        <div className="absolute bottom-20 left-20 w-80 h-80 bg-accent rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 bg-white/40 backdrop-blur-sm border-b border-white/50 shadow-sm">
        <div className="max-w-6xl mx-auto px-8 py-4 flex items-center justify-between">
          <h2 className="text-2xl bg-gradient-to-r from-primary to-[#8b5cf6] bg-clip-text text-transparent">World</h2>
          <Button variant="secondary" onClick={() => navigate('/')}>
            Back to title
          </Button>
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-auto p-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="flex flex-col gap-4">
            <h3 className="text-foreground">Region Map</h3>
            <div className="bg-white/60 backdrop-blur-sm rounded-xl p-8 aspect-square flex items-center justify-center relative border border-white/50 shadow-lg">
              <div className="absolute inset-0 bg-gradient-to-br from-muted/30 to-white/30 rounded-xl" />
              <div className="relative text-muted-foreground text-sm text-center">Static Region Map</div>
              <MapPin className="absolute top-1/4 left-1/3 text-primary w-8 h-8 drop-shadow-lg animate-bounce" style={{ animationDuration: '2s' }} />
              <MapPin className="absolute top-1/2 left-1/2 text-primary w-8 h-8 drop-shadow-lg animate-bounce" style={{ animationDuration: '2.5s', animationDelay: '0.3s' }} />
              <MapPin className="absolute bottom-1/4 right-1/3 text-muted-foreground w-8 h-8 drop-shadow-lg opacity-50" />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-foreground">Locations</h3>
            <div className="flex flex-col gap-3">
              {locations.map((location) => (
                <Card
                  key={location.id}
                  className="cursor-pointer hover:bg-white/80 hover:scale-[1.02] transition-all bg-white/60 backdrop-blur-sm"
                  onClick={() => !location.locked && navigate('/battle')}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h4 className="mb-1 text-foreground">{location.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        {location.description}
                      </p>
                    </div>
                    <Badge variant={location.locked ? 'locked' : 'unlocked'}>
                      {location.locked ? 'Locked' : 'Unlocked'}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
