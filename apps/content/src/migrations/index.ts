import * as migration_20261124_090809_initial from './20261124_090809_initial';

export const migrations = [
  {
    up: migration_20261124_090809_initial.up,
    down: migration_20261124_090809_initial.down,
    name: '20261124_090809_initial'
  },
];
