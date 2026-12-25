import * as migration_20261124_090809_initial from './20261124_090809_initial';
import * as migration_20261124_105718_add_post_author from './20261124_105718_add_post_author';
import * as migration_20261124_175325_add_media_storage_columns from './20261124_175325_add_media_storage_columns';
import * as migration_20261201_061524_notes_and_journal from './20261201_061524_notes_and_journal';
import * as migration_20261201_075232_api_keys from './20261201_075232_api_keys';
import * as migration_20261202_032036_api_key_permissions from './20261202_032036_api_key_permissions';
import * as migration_20261223_054801_now_and_til from './20261223_054801_now_and_til';
import * as migration_20261223_232104_uses from './20261223_232104_uses';
import * as migration_20261224_002351_resume from './20261224_002351_resume';
import * as migration_20261224_012658_projects from './20261224_012658_projects';
import * as migration_20261224_032358_pages from './20261224_032358_pages';
import * as migration_20261224_041800_auth_schema from './20261224_041800_auth_schema';
import * as migration_20261224_073000_projects_family_motif from './20261224_073000_projects_family_motif';
import * as migration_20261224_073100_nicol_family_story from './20261224_073100_nicol_family_story';
import * as migration_20261224_110000_auth_email_login from './20261224_110000_auth_email_login';
import * as migration_20261224_120000_auth_email_only from './20261224_120000_auth_email_only';
import * as migration_20261225_055500_projects_leisel_rose_motif from './20261225_055500_projects_leisel_rose_motif';
import * as migration_20261225_055600_leisel_rose from './20261225_055600_leisel_rose';

export const migrations = [
  {
    up: migration_20261124_090809_initial.up,
    down: migration_20261124_090809_initial.down,
    name: '20261124_090809_initial',
  },
  {
    up: migration_20261124_105718_add_post_author.up,
    down: migration_20261124_105718_add_post_author.down,
    name: '20261124_105718_add_post_author',
  },
  {
    up: migration_20261124_175325_add_media_storage_columns.up,
    down: migration_20261124_175325_add_media_storage_columns.down,
    name: '20261124_175325_add_media_storage_columns',
  },
  {
    up: migration_20261201_061524_notes_and_journal.up,
    down: migration_20261201_061524_notes_and_journal.down,
    name: '20261201_061524_notes_and_journal',
  },
  {
    up: migration_20261201_075232_api_keys.up,
    down: migration_20261201_075232_api_keys.down,
    name: '20261201_075232_api_keys',
  },
  {
    up: migration_20261202_032036_api_key_permissions.up,
    down: migration_20261202_032036_api_key_permissions.down,
    name: '20261202_032036_api_key_permissions',
  },
  {
    up: migration_20261223_054801_now_and_til.up,
    down: migration_20261223_054801_now_and_til.down,
    name: '20261223_054801_now_and_til',
  },
  {
    up: migration_20261223_232104_uses.up,
    down: migration_20261223_232104_uses.down,
    name: '20261223_232104_uses',
  },
  {
    up: migration_20261224_002351_resume.up,
    down: migration_20261224_002351_resume.down,
    name: '20261224_002351_resume',
  },
  {
    up: migration_20261224_012658_projects.up,
    down: migration_20261224_012658_projects.down,
    name: '20261224_012658_projects',
  },
  {
    up: migration_20261224_032358_pages.up,
    down: migration_20261224_032358_pages.down,
    name: '20261224_032358_pages',
  },
  {
    up: migration_20261224_041800_auth_schema.up,
    down: migration_20261224_041800_auth_schema.down,
    name: '20261224_041800_auth_schema',
  },
  {
    up: migration_20261224_073000_projects_family_motif.up,
    down: migration_20261224_073000_projects_family_motif.down,
    name: '20261224_073000_projects_family_motif',
  },
  {
    up: migration_20261224_073100_nicol_family_story.up,
    down: migration_20261224_073100_nicol_family_story.down,
    name: '20261224_073100_nicol_family_story',
  },
  {
    up: migration_20261224_110000_auth_email_login.up,
    down: migration_20261224_110000_auth_email_login.down,
    name: '20261224_110000_auth_email_login',
  },
  {
    up: migration_20261224_120000_auth_email_only.up,
    down: migration_20261224_120000_auth_email_only.down,
    name: '20261224_120000_auth_email_only',
  },
  {
    up: migration_20261225_055500_projects_leisel_rose_motif.up,
    down: migration_20261225_055500_projects_leisel_rose_motif.down,
    name: '20261225_055500_projects_leisel_rose_motif',
  },
  {
    up: migration_20261225_055600_leisel_rose.up,
    down: migration_20261225_055600_leisel_rose.down,
    name: '20261225_055600_leisel_rose',
  },
];
