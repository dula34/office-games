import { sessionRepositoryContract } from '../sessionRepository.contract.js';
import { SqliteSessionRepository } from './sqliteSessionRepository.js';

sessionRepositoryContract('SQLite', () => new SqliteSessionRepository(':memory:'));
