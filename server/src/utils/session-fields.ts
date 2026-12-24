// Session tokens stay inside the authentication layer, including nested reads.
export const sessionFields = {
  id: true, userId: true, computerId: true,
  startedAt: true, expiresAt: true, endedAt: true, endReason: true, createdAt: true,
} as const;

export const customerSessionFields = {
  ...sessionFields,
  user: { select: { id: true, username: true } },
  computer: { select: { id: true, name: true } },
} as const;
