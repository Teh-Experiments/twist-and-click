import { itCalls } from '../../testing/api-calls';
import { StatsApiService } from './stats-api.service';

describe('StatsApiService', () => {
  itCalls(StatsApiService, [
    ['stats', (a) => a.stats(), 'GET', 'manager/stats'],
    ['stats of a term', (a) => a.stats(7), 'GET', 'manager/stats?term_id=7'],
    ['classStats', (a) => a.classStats(10), 'GET', 'manager/stats/classes/10'],
    [
      'classStats of a term',
      (a) => a.classStats(10, 7),
      'GET',
      'manager/stats/classes/10?term_id=7',
    ],
    ['studentStats', (a) => a.studentStats(20), 'GET', 'manager/stats/students/20'],
    [
      'studentStats of a term',
      (a) => a.studentStats(20, 7),
      'GET',
      'manager/stats/students/20?term=7',
    ],
    [
      'studentStats of all terms',
      (a) => a.studentStats(20, 'all'),
      'GET',
      'manager/stats/students/20?term=all',
    ],
    ['dashboard', (a) => a.dashboard(), 'GET', 'manager/dashboard?days=7'],
  ]);
});
