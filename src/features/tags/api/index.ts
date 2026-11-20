import { createAmplifyTagStore } from './tagStore';
import { createTagRepository } from './tagRepository';

export type { TagRepository } from './tagRepository';
export const tagRepository = createTagRepository(createAmplifyTagStore());
