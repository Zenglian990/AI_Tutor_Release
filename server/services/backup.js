const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const logger = require('./logger');
const { getSqliteDb } = require('../db/init');
const dbQueue = require('./dbQueue');

const BACKUP_DIR = path.join(__dirname, '..', '..', 'data', 'backups');
const SQLITE_DB = path.join(__dirname, '..', '..', 'data', 'mistakes.db');
const LANCEDB_DIR = path.join(__dirname, '..', '..', 'data', 'lancedb');

// Purge backups older than 7 days (7 * 24 * 60 * 60 * 1000 = 604800000 ms)
const MAX_BACKUP_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function runBackup() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      await fsPromises.mkdir(BACKUP_DIR, { recursive: true });
    }

    // Prevent backup flood on restart: skip if a backup exists that is less than 12 hours old
    let folders = [];
    try {
      folders = await fsPromises.readdir(BACKUP_DIR);
    } catch (e) {
      logger.warn(`[Backup] Failed to readdir ${BACKUP_DIR}:`, e);
    }
    
    const now = Date.now();
    let recentBackup = null;
    
    for (const folder of folders) {
      if (!folder.startsWith('backup-')) continue;
      try {
        const stat = await fsPromises.stat(path.join(BACKUP_DIR, folder));
        if ((now - stat.mtimeMs) < 12 * 60 * 60 * 1000) {
          recentBackup = folder;
          break;
        }
      } catch (e) {
        // Ignore stat error
      }
    }

    if (recentBackup) {
      logger.info(`[Backup] Skipped. A recent backup exists: ${recentBackup}`);
      return;
    }

    // 0. Perform SQLite WAL Checkpoint and Integrity Check (serialized via dbQueue)
    const sqliteDb = getSqliteDb();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const destFolder = path.join(BACKUP_DIR, `backup-${timestamp}`);
    const backupDbPath = path.join(destFolder, 'mistakes.db').replace(/\\/g, '/');

    if (sqliteDb) {
      await fsPromises.mkdir(destFolder, { recursive: true });
      try {
        await dbQueue.enqueue(async () => {
          await sqliteDb.run('PRAGMA wal_checkpoint(TRUNCATE);');
          logger.info('[Backup] SQLite WAL checkpoint completed (flushed journal to main database file).');

          const integrityResult = await sqliteDb.get('PRAGMA integrity_check;');
          if (integrityResult && integrityResult.integrity_check !== 'ok') {
            throw new Error(`Integrity check failed: ${integrityResult.integrity_check}`);
          }
          logger.info('[Backup] SQLite integrity check passed.');

          await sqliteDb.run('VACUUM INTO ?', [backupDbPath]);
          logger.info(`[Backup] SQLite database atomically backed up via VACUUM INTO to ${destFolder}`);
        }, 60000);
      } catch (err) {
        logger.error('[Backup] Critical error before/during backup:', err.message);
        await fsPromises.rm(destFolder, { recursive: true, force: true }).catch(() => {});
        return;
      }
    } else if (fs.existsSync(SQLITE_DB)) {
      await fsPromises.mkdir(destFolder, { recursive: true });
      await fsPromises.copyFile(SQLITE_DB, path.join(destFolder, 'mistakes.db'));
      logger.info(`[Backup] SQLite database file copied to ${destFolder}`);
    }

    // 2. LanceDB contains static textbook vector databases (1.89GB) which does not need regular backup.
    // We only backup mistakes.db (which contains dynamic user data and is only ~0.2MB).

    // 3. Purge old backups
    await cleanOldBackups();

  } catch (err) {
    logger.error('[Backup] Backup process failed:', err);
  }
}

async function cleanOldBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return;
    const folders = await fsPromises.readdir(BACKUP_DIR);
    const now = Date.now();

    for (const folder of folders) {
      const folderPath = path.join(BACKUP_DIR, folder);
      const stat = await fsPromises.stat(folderPath);
      if (stat.isDirectory() && folder.startsWith('backup-')) {
        const age = now - stat.mtimeMs;
        if (age > MAX_BACKUP_AGE_MS) {
          logger.info(`[Backup] Purging old backup: ${folder}`);
          await fsPromises.rm(folderPath, { recursive: true, force: true });
        }
      }
    }
  } catch (err) {
    logger.error('[Backup] Failed to purge old backups:', err);
  }
}

function startBackupSchedule() {
  // 云端容器环境（已挂载 PERSIST_STATE_DIR GCS FUSE 持久化快照同步）跳过本地临时磁盘 43MB VACUUM INTO，
  // 彻底消除每次 Cloud Run 冷启动 10 秒后持续 60 秒锁死 dbQueue 的超时事故
  if (process.env.PERSIST_STATE_DIR || process.env.CLOUD_PUBLIC_MODE === 'true') {
    logger.info('[Backup Scheduler] Cloud persistent state sync active; skipping local container VACUUM backup.');
    return;
  }

  setTimeout(() => {
    runBackup().catch(err => logger.error('[Backup Scheduler] Startup run failed:', err));
  }, 10000).unref();

  setInterval(() => {
    runBackup().catch(err => logger.error('[Backup Scheduler] Interval run failed:', err));
  }, 24 * 60 * 60 * 1000).unref();
}

module.exports = {
  runBackup,
  startBackupSchedule
};
