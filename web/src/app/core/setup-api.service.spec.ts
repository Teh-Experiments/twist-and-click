import { itCalls } from '../../testing/api-calls';
import { SetupApiService } from './setup-api.service';

describe('SetupApiService', () => {
  itCalls(SetupApiService, [
    ['disciplines', (a) => a.disciplines(), 'GET', 'disciplines'],
    ['disciplineUsage', (a) => a.disciplineUsage(), 'GET', 'disciplines?usage=1'],
    [
      'createDiscipline',
      (a) => a.createDiscipline({ name: 'Blues' }),
      'POST',
      'disciplines',
      { name: 'Blues' },
    ],
    [
      'updateDiscipline',
      (a) => a.updateDiscipline(1, { name: 'Blues' }),
      'PUT',
      'disciplines/1',
      { name: 'Blues' },
    ],
    ['deleteDiscipline', (a) => a.deleteDiscipline(1), 'DELETE', 'disciplines/1'],
    [
      'createLevel',
      (a) => a.createLevel(1, 'Advanced'),
      'POST',
      'disciplines/1/levels',
      { name: 'Advanced' },
    ],
    ['updateLevel', (a) => a.updateLevel(3, 'Advanced'), 'PUT', 'levels/3', { name: 'Advanced' }],
    ['deleteLevel', (a) => a.deleteLevel(3), 'DELETE', 'levels/3'],
    [
      'reorderLevels',
      (a) => a.reorderLevels(1, [5, 3]),
      'PUT',
      'disciplines/1/levels/order',
      { ids: [5, 3] },
    ],
    ['rooms', (a) => a.rooms(), 'GET', 'rooms'],
    ['createRoom', (a) => a.createRoom({ name: 'A' }), 'POST', 'rooms', { name: 'A' }],
    ['updateRoom', (a) => a.updateRoom(4, { name: 'A' }), 'PUT', 'rooms/4', { name: 'A' }],
    ['deleteRoom', (a) => a.deleteRoom(4), 'DELETE', 'rooms/4'],
    ['roomUsage', (a) => a.roomUsage(), 'GET', 'rooms?usage=1'],
    ['terms', (a) => a.terms(), 'GET', 'terms'],
    ['createTerm', (a) => a.createTerm({ name: 'T' }), 'POST', 'terms', { name: 'T' }],
    ['updateTerm', (a) => a.updateTerm(7, { name: 'T' }), 'PUT', 'terms/7', { name: 'T' }],
    ['classLimits', (a) => a.classLimits(7), 'GET', 'class-limits?term_id=7'],
    ['classLimits of a new term', (a) => a.classLimits(), 'GET', 'class-limits'],
    ['deleteTerm', (a) => a.deleteTerm(7), 'DELETE', 'terms/7'],
    ['deleteTerm, confirmed', (a) => a.deleteTerm(7, true), 'DELETE', 'terms/7?confirm=1'],
  ]);
});
