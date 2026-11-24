import * as migration_20261124_090809_initial from './20261124_090809_initial';
import * as migration_20261124_105718_add_post_author from './20261124_105718_add_post_author';

export const migrations = [
  {
    up: migration_20261124_090809_initial.up,
    down: migration_20261124_090809_initial.down,
    name: '20261124_090809_initial',
  },
  {
    up: migration_20261124_105718_add_post_author.up,
    down: migration_20261124_105718_add_post_author.down,
    name: '20261124_105718_add_post_author'
  },
];
