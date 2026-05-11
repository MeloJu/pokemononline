import { useNavigate } from 'react-router';
import { useState } from 'react';
import { Button } from '../components/Button';
import { Play, HelpCircle, Wifi, Database, User } from 'lucide-react';

export function TitleScreen() {
  const navigate = useNavigate();
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="size-full flex items-center justify-center relative overflow-hidden">
      {/* Ambient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#a8d5e2] via-[#e8f4f8] to-[#ffd6e0]" />

      {/* Noise/grain texture */}
      <div className="absolute inset-0 opacity-[0.015] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=')]" />

      {/* Ambient blobs */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-20 left-20 w-96 h-96 bg-primary rounded-full blur-3xl animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-32 right-32 w-[500px] h-[500px] bg-accent rounded-full blur-3xl animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-secondary rounded-full blur-3xl animate-pulse" style={{ animationDuration: '6s', animationDelay: '2s' }} />
      </div>

      {/* Main card with glassmorphism */}
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-md w-full mx-4 bg-white/70 backdrop-blur-xl rounded-2xl p-10 shadow-2xl border border-white/60 hover:shadow-[0_20px_60px_rgba(74,158,255,0.2)] transition-shadow duration-500">
        {/* Top highlight */}
        <div className="absolute top-0 left-1/4 right-1/4 h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent" />

        {/* Help button */}
        <div className="absolute top-4 right-4">
          <div className="relative">
            <button
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              className="p-2 hover:bg-white/40 rounded-full transition-colors"
            >
              <HelpCircle className="w-5 h-5 text-muted-foreground" />
            </button>
            {showTooltip && (
              <div className="absolute top-full right-0 mt-2 w-56 bg-foreground text-white text-xs p-3 rounded-lg shadow-lg z-50">
                Este é um projeto em desenvolvimento.
              </div>
            )}
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-col items-center gap-3">
          <h1 className="text-5xl bg-gradient-to-r from-primary to-[#8b5cf6] bg-clip-text text-transparent">
            Pokemon Simulator
          </h1>
          <p className="text-foreground/70 text-center text-sm">
            Base scaffold running with HashRouter.
          </p>
        </div>

        {/* Divider */}
        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-border to-transparent" />

        {/* Sprite pedestal */}
        <div className="flex flex-col items-center gap-3 my-2">
          <div className="relative">
            {/* Sprite container with float animation */}
            <div className="w-32 h-32 bg-gradient-to-br from-muted/50 to-white/50 rounded-2xl flex items-center justify-center shadow-lg border border-white/60 animate-pulse" style={{ animationDuration: '3s' }}>
              <div className="w-24 h-24 bg-gradient-to-br from-accent/60 to-primary/20 rounded-xl" />
            </div>
            {/* Pedestal shadow */}
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-28 h-3 bg-foreground/10 rounded-full blur-md" />
          </div>
          {/* Sprite label */}
          <div className="text-center">
            <div className="font-medium text-foreground">Zorua</div>
            <div className="text-xs text-muted-foreground">Gen 9 data</div>
          </div>
        </div>

        {/* Feature chips */}
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/60 border border-border rounded-full text-xs text-foreground shadow-sm">
            <Wifi className="w-3.5 h-3.5" />
            <span>Offline-first</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/60 border border-border rounded-full text-xs text-foreground shadow-sm">
            <Database className="w-3.5 h-3.5" />
            <span>Gen 9 base</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/60 border border-border rounded-full text-xs text-foreground shadow-sm">
            <User className="w-3.5 h-3.5" />
            <span>Single-player</span>
          </div>
        </div>

        {/* Divider */}
        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-border to-transparent" />

        {/* Start button */}
        <div className="flex flex-col items-center gap-2 w-full">
          <Button
            onClick={() => navigate('/world')}
            className="w-full text-lg py-4 flex items-center justify-center gap-2 active:scale-95 transition-transform"
          >
            <Play className="w-5 h-5" />
            <span>Start</span>
          </Button>
          <p className="text-xs text-muted-foreground">Enter world hub</p>
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground pt-2 border-t border-border/50 w-full">
          <span>v0.0.1</span>
          <span>•</span>
          <span>Assets local</span>
          <span>•</span>
          <span>Gen 9</span>
        </div>
      </div>
    </div>
  );
}
