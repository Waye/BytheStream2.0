export type AtlasCommand = {
  route: string[]
  action: 'world' | 'route' | 'in' | 'out' | 'focus'
  place?: string
}
export type EarthProps = {
  html: string
  command: AtlasCommand
  onPlace: (name: string) => void
}
