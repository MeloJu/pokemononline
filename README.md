# Projeto Pokemon

Simulador de Pokemon para desktop usando Electron + Vite + React (TypeScript). O foco e single-player com batalhas, captura e progresso.

## Requisitos

- Node.js 18+
- npm

## Como rodar

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev`: ambiente de desenvolvimento (Electron + Vite)
- `npm run build`: build de producao
- `npm run preview`: preview do build
- `npm run test`: rodar testes
- `npm run typecheck`: checar tipos
- `npm run sprites:fetch`: baixar sprites (nao versionadas)
- `npm run sprites:sweep-showdown`: limpeza/organizacao de sprites

## Estrutura

```
electron/    main e preload do Electron
public/      assets estaticos
scripts/     scripts de utilidade
src/         app React + core do jogo
```

## Assets (sprites)

As sprites ficam em `public/assets/sprites` e nao sao versionadas. Use o script `npm run sprites:fetch` para baixar localmente.
