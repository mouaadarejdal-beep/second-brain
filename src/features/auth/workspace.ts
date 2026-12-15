export type WorkspaceActions = {
  email?: string
  openDemo?: () => void
  exitDemo?: () => void
  resetDemo?: () => void
  useDevice?: () => void
  openAccount?: () => void
  signOut?: () => Promise<void>
}
