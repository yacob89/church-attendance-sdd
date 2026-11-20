import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * Every model uses the same rule: signed-in users can read, while only
 * members of the ADMIN Cognito group may create, update, or delete.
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
      attendanceRecordedAt: a.datetime(),
      attendances: a.hasMany('Attendance', 'meetingId'),
    })
    .secondaryIndexes((index) => [index('meetingTypeId'), index('date')])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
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
      allow.group('ADMIN'),
    ]),

  Attendance: a
    .model({
      meetingId: a.id().required(),
      saintId: a.id().required(),
      pairKey: a.string().required(),
      meeting: a.belongsTo('Meeting', 'meetingId'),
      saint: a.belongsTo('Saint', 'saintId'),
    })
    .secondaryIndexes((index) => [
      index('meetingId'),
      index('saintId'),
      index('pairKey'),
    ])
    .authorization((allow) => [
      allow.authenticated().to(['read']),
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
