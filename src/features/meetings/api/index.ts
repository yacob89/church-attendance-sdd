import { createAmplifyMeetingStore } from './meetingStore';
import { createMeetingRepository } from './meetingRepository';

export type { MeetingRepository } from './meetingRepository';
export const meetingRepository = createMeetingRepository(
  createAmplifyMeetingStore(),
);
