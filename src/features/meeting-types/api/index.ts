import { createAmplifyMeetingTypeStore } from './meetingTypeStore';
import { createMeetingTypeRepository } from './meetingTypeRepository';

export type { MeetingTypeRepository } from './meetingTypeRepository';
export const meetingTypeRepository = createMeetingTypeRepository(
  createAmplifyMeetingTypeStore(),
);
