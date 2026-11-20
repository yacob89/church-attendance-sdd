import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * Signed-in users can read all attendance data. ADMIN has full access.
 * OPERATOR can create/delete Attendance, create/update MeetingHeadcount,
 * and create Saint and SaintTag records.
 */
const schema = a.schema({
  UserProfile: a
    .model({
      displayName: a.string().required(),
      bio: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  MeetingType: a
    .model({
      name: a.string().required(),
      nameKey: a.string().required(),
      description: a.string(),
      isActive: a.boolean().default(true),
      meetings: a.hasMany('Meeting', 'meetingTypeId'),
    })
    .secondaryIndexes((index) => [index('nameKey')])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('ADMIN'),
    ]),

  Meeting: a
    .model({
      meetingTypeId: a.id().required(),
      meetingType: a.belongsTo('MeetingType', 'meetingTypeId'),
      date: a.date().required(),
      notes: a.string(),
      attendanceMode: a.enum(['NAMED', 'HEADCOUNT']),
      attendanceRecordedAt: a.datetime(),
      attendances: a.hasMany('Attendance', 'meetingId'),
      headcount: a.hasOne('MeetingHeadcount', 'meetingId'),
    })
    .secondaryIndexes((index) => [index('meetingTypeId'), index('date')])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('ADMIN'),
    ]),

  MeetingHeadcount: a
    .model({
      meetingId: a.id().required(),
      meeting: a.belongsTo('Meeting', 'meetingId'),
      brothers: a.integer().required(),
      sisters: a.integer().required(),
      confirmedByName: a.string().required(),
      confirmedAt: a.datetime().required(),
    })
    .identifier(['meetingId'])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('OPERATOR').to(['create', 'update']),
      allow.group('ADMIN'),
    ]),

  Saint: a
    .model({
      firstName: a.string().required(),
      lastName: a.string().required(),
      gender: a.enum(['MALE', 'FEMALE']),
      username: a.string(),
      email: a.email(),
      phone: a.phone(),
      isActive: a.boolean().default(true),
      tagLinks: a.hasMany('SaintTag', 'saintId'),
      attendances: a.hasMany('Attendance', 'saintId'),
    })
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('OPERATOR').to(['create']),
      allow.group('ADMIN'),
    ]),

  Tag: a
    .model({
      name: a.string().required(),
      nameKey: a.string().required(),
      color: a.string(),
      saintLinks: a.hasMany('SaintTag', 'tagId'),
    })
    .secondaryIndexes((index) => [index('nameKey')])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('ADMIN'),
    ]),

  SaintTag: a
    .model({
      saintId: a.id().required(),
      tagId: a.id().required(),
      pairKey: a.string().required(),
      saint: a.belongsTo('Saint', 'saintId'),
      tag: a.belongsTo('Tag', 'tagId'),
    })
    .secondaryIndexes((index) => [
      index('saintId'),
      index('tagId'),
      index('pairKey'),
    ])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('OPERATOR').to(['create']),
      allow.group('ADMIN'),
    ]),

  Attendance: a
    .model({
      meetingId: a.id().required(),
      saintId: a.id().required(),
      meeting: a.belongsTo('Meeting', 'meetingId'),
      saint: a.belongsTo('Saint', 'saintId'),
    })
    .secondaryIndexes((index) => [index('meetingId'), index('saintId')])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.group('OPERATOR').to(['create', 'delete']),
      allow.group('ADMIN'),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
