export {}

declare global {
  interface Window {
    electronAPI: Record<string, unknown>
  }
}
