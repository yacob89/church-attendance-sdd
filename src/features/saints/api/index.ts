import { createAmplifySaintStore } from './saintStore';
import { createSaintRepository } from './saintRepository';

export type { SaintRepository, SaintWriteInput } from './saintRepository';
export const saintRepository = createSaintRepository(createAmplifySaintStore());
