export function buildImagePath(agentId: string, propertyId: string): string {
  return `${agentId}/${propertyId}/${crypto.randomUUID()}.webp`
}
