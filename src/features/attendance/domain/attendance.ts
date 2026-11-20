export type AttendanceSnapshot = {
  meetingId: string;
  presentSaintIds: string[];
  recordedAt: string | null;
};

export type AttendanceRow = {
  id: string;
  saintId: string;
  pairKey: string;
};

export function attendancePairKey(
  meetingId: string,
  saintId: string,
): string {
  return `${meetingId}#${saintId}`;
}

export function attendanceDiff(
  currentSaintIds: string[],
  desiredSaintIds: string[],
): { toAdd: string[]; toRemove: string[] } {
  const current = new Set(currentSaintIds);
  const desired = new Set(desiredSaintIds);

  return {
    toAdd: [...desired].filter((saintId) => !current.has(saintId)),
    toRemove: [...current].filter((saintId) => !desired.has(saintId)),
  };
}

export function selectableSaints<T extends { isActive: boolean }>(
  saints: T[],
): T[] {
  return saints.filter((saint) => saint.isActive);
}
