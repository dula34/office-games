import { InMemorySessionRepository } from './inMemorySessionRepository.js';
import { sessionRepositoryContract } from './sessionRepository.contract.js';

sessionRepositoryContract('InMemory', () => new InMemorySessionRepository());
