const fs = require('fs');
const path = require('path');
const {promisify} = require('util');

class RedisBackupRestore {
    constructor(db) {
        this.client = db;
        this.bgsaveAsync = promisify(this.client.bgsave).bind(this.client);
        this.lastsaveAsync = promisify(this.client.lastsave).bind(this.client);
        this.configGetAsync = promisify(this.client.config).bind(this.client);
    }

    async getRedisDumpFolderPath() {
        const [, dumpFolderPath] = await this.configGetAsync('GET', 'dir');
        return dumpFolderPath;
    }

    async waitForDumpCompletion() {
        let lastSaveAfterBgsave;
        const lastSaveBeforeBgsave = await this.lastsaveAsync();
        await this.bgsaveAsync();

        do {
            lastSaveAfterBgsave = await this.lastsaveAsync();
        } while (lastSaveBeforeBgsave === lastSaveAfterBgsave);

        return lastSaveAfterBgsave;
    }

    async moveFile(src, dest) {
        return new Promise((resolve, reject) => {
            fs.rename(src, dest, (err) => {
                if (err) {
                    reject(err);
                } else {
                    resolve();
                }
            });
        });
    }

    async restoreRedisDump(dumpFilePath) {
        const dumpFolderPath = await this.getRedisDumpFolderPath();
        const targetDumpFilePath = path.join(dumpFolderPath, 'dump.rdb');
        await this.moveFile(dumpFilePath, targetDumpFilePath);
    }
}

module.exports = RedisBackupRestore;