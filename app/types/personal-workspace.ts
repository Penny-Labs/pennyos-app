export type PersonalWorkspaceView =
  | { status: 'ready'; workspaceName: string }
  | { status: 'checking' | 'signed-out' | 'expired' | 'denied' | 'unavailable' }
