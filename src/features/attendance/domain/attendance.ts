export type AttendanceSnapshot = {
  meetingId: string;
  presentSaintIds: string[];
  recorded: boolean;
};

export type AttendanceRow = {
  id: string;
  saintId: string;
};

export function attendanceRowId(meetingId: string, saintId: string): string {
  return `${meetingId}#${saintId}`;
}

export function collapseAttendanceRows(rows: AttendanceRow[]): string[] {
  return [...new Set(rows.map((row) => row.saintId))];
}

export function selectableSaints<T extends { isActive: boolean }>(
  saints: T[],
): T[] {
  return saints.filter((saint) => saint.isActive);
}
