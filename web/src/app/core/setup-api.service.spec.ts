import { itCalls } from '../../testing/api-calls';
import { SetupApiService } from './setup-api.service';

describe('SetupApiService', () => {
  itCalls(SetupApiService, [
    ['disciplines', (a) => a.disciplines(), 'GET', 'manager/disciplines'],
    ['disciplineUsage', (a) => a.disciplineUsage(), 'GET', 'manager/disciplines?usage=1'],
    [
      'createDiscipline',
      (a) => a.createDiscipline({ name: 'Blues' }),
      'POST',
      'manager/disciplines',
      { name: 'Blues' },
    ],
    [
      'updateDiscipline',
      (a) => a.updateDiscipline(1, { name: 'Blues' }),
      'PUT',
      'manager/disciplines/1',
      { name: 'Blues' },
    ],
    ['deleteDiscipline', (a) => a.deleteDiscipline(1), 'DELETE', 'manager/disciplines/1'],
    [
      'createLevel',
      (a) => a.createLevel(1, 'Advanced'),
      'POST',
      'manager/disciplines/1/levels',
      { name: 'Advanced' },
    ],
    [
      'updateLevel',
      (a) => a.updateLevel(3, 'Advanced'),
      'PUT',
      'manager/levels/3',
      { name: 'Advanced' },
    ],
    ['deleteLevel', (a) => a.deleteLevel(3), 'DELETE', 'manager/levels/3'],
    [
      'reorderLevels',
      (a) => a.reorderLevels(1, [5, 3]),
      'PUT',
      'manager/disciplines/1/levels/order',
      { ids: [5, 3] },
    ],
    ['rooms', (a) => a.rooms(), 'GET', 'manager/rooms'],
    ['createRoom', (a) => a.createRoom({ name: 'A' }), 'POST', 'manager/rooms', { name: 'A' }],
    ['updateRoom', (a) => a.updateRoom(4, { name: 'A' }), 'PUT', 'manager/rooms/4', { name: 'A' }],
    ['deleteRoom', (a) => a.deleteRoom(4), 'DELETE', 'manager/rooms/4'],
    ['roomUsage', (a) => a.roomUsage(), 'GET', 'manager/rooms?usage=1'],
    ['terms', (a) => a.terms(), 'GET', 'manager/terms'],
    ['createTerm', (a) => a.createTerm({ name: 'T' }), 'POST', 'manager/terms', { name: 'T' }],
    ['updateTerm', (a) => a.updateTerm(7, { name: 'T' }), 'PUT', 'manager/terms/7', { name: 'T' }],
    ['classLimits', (a) => a.classLimits(7), 'GET', 'manager/class-limits?term_id=7'],
    ['classLimits of a new term', (a) => a.classLimits(), 'GET', 'manager/class-limits'],
    ['deleteTerm', (a) => a.deleteTerm(7), 'DELETE', 'manager/terms/7'],
    ['deleteTerm, confirmed', (a) => a.deleteTerm(7, true), 'DELETE', 'manager/terms/7?confirm=1'],
  ]);
});
