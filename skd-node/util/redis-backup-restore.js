const JSONStream = require('JSONStream');
const intel = require('intel')
const log = intel.getLogger('UTIL.REDIS_BACKUP_RESTORE')
/**
 * A class to backup and restore Redis databases.
 */
class RedisBackupRestore {
  /**
   * Creates an instance of RedisBackupRestore.
   * @param {Object} redisClient - Redis client instance.
   */
  constructor(redisClient) {
    this.redisClient = redisClient;
  }

  /**
   * Get keys from the specified Redis database.
   * @param {number} db - Redis database index.
   * @returns {Promise<Array<string>>} - A promise that resolves with an array of keys.
   */
  async getKeys(db) {
    return new Promise((resolve, reject) => {
      this.redisClient.select(db, (err) => {
        if (err) return reject(err);

        this.redisClient.keys('*', (err, keys) => {
          if (err) return reject(err);
          resolve(keys);
        });
      });
    });
  }

  /**
   * Get the type of the specified Redis key.
   * @param {string} key - Redis key.
   * @returns {Promise<string>} - A promise that resolves with the type of the key.
   */
  async getType(key) {
    return new Promise((resolve, reject) => {
      this.redisClient.type(key, (err, type) => {
        if (err) return reject(err);
        resolve(type);
      });
    });
  }

  /**
   * Get the type of the specified Redis key.
   * @param {string} key - Redis key.
   * @returns {Promise<string>} - A promise that resolves with the type of the key.
   */
  async getString(key) {
    return new Promise((resolve, reject) => {
      this.redisClient.get(key, (err, value) => {
        if (err) return reject(err);
        resolve(value);
      });
    });
  }

  /**
   * Get the type of the specified Redis key.
   * @param {string} key - Redis key.
   * @returns {Promise<string>} - A promise that resolves with the type of the key.
   */
  async getHash(key) {
    return new Promise((resolve, reject) => {
      this.redisClient.hgetall(key, (err, hash) => {
        if (err) return reject(err);
        resolve(hash);
      });
    });
  }

  /**
   * Get the type of the specified Redis key.
   * @param {string} key - Redis key.
   * @returns {Promise<string>} - A promise that resolves with the type of the key.
   */
  async getSortedSet(key) {
    return new Promise((resolve, reject) => {
      this.redisClient.zrange(key, 0, -1, 'WITHSCORES', (err, zset) => {
        if (err) return reject(err);
        const zsetWithScores = [];

        for (let i = 0; i < zset.length; i += 2) {
          zsetWithScores.push({value: zset[i], score: parseFloat(zset[i + 1])});
        }

        resolve(zsetWithScores);
      });
    });
  }

  /**
   * Get the type of the specified Redis key.
   * @param {string} key - Redis key.
   * @returns {Promise<string>} - A promise that resolves with the type of the key.
   */
  async getList(key) {
    return new Promise((resolve, reject) => {
      this.redisClient.lrange(key, 0, -1, (err, items) => {
        if (err) return reject(err);
        resolve(items);
      });
    });
  }

  /**
   * Dump the specified Redis key with its data.
   * @param {string} key - Redis key.
   * @param {number} db - Redis database index.
   * @returns {Promise<Object>} - A promise that resolves with the key data.
   */
  async dumpKey(key, db) {
    const type = await this.getType(key);

    let value;

    switch (type) {
      case 'string':
        value = await this.getString(key);
        break;

      case 'hash':
        value = await this.getHash(key);
        break;

      case 'list':
        value = await this.getList(key);
        break;

      case 'zset':
        value = await this.getSortedSet(key);
        break;

      default:
        return null;
    }

    return {type, key, value, db};
  }

  /**
   * Iterate over all keys in all Redis databases.
   * @returns {AsyncGenerator<Object>} - An async generator that yields key data objects.
   */
  async* iterateKeys() {
    for (let db = 0; db <= 14; db++) {
      const keys = await this.getKeys(db);
      if (!keys.length) continue;

      for (const key of keys) {
        const dump = await this.dumpKey(key, db);
        if (dump) {
          yield dump;
        }
      }
    }
  }

  /**
   * Create a backup of all Redis databases and write it to the response stream.
   * @param {Object} response - HTTP response object.
   * @returns {Promise<void>} - A promise that resolves when the backup is completed.
   */
  async backup(response) {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Content-Disposition', 'attachment; filename=redis-backup.json');

    response.write('[\n');

    let first = true;
    try {
      for await (const dump of this.iterateKeys()) {
        if (!first) {
          response.write(',\n');
        } else {
          first = false;
        }
        response.write(JSON.stringify(dump, null, 2));
      }
    } catch (err) {
      log.error(`Redis backup error: ${err.message}`)
    }
    response.write('\n]');
    response.end();
  }

  /**
   * Restore a single item to its respective Redis database.
   * @param {Object} item - The item to restore.
   * @returns {Promise<void>} - A promise that resolves when the item is restored.
   */
  async restoreItem(item) {
    const {type, key, value, db} = item;

    // Выберите базу данных
    await new Promise((resolve, reject) => {
      this.redisClient.select(db, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    switch (type) {
      case 'string':
        await this.restoreString(key, value);
        break;
      case 'hash':
        await this.restoreHash(key, value);
        break;
      case 'list':
        await this.restoreList(key, value);
        break;
      case 'zset':
        await this.restoreSortedSet(key, value);
        break;
      default:
        log.info(`Unknown data type: ${type}`);
    }
  }

  /**
   * Restore all items from the request stream to their respective Redis databases.
   * @param {Object} request - HTTP request object.
   * @returns {Promise<void>} - A promise that resolves when the restore is completed.
   */
  async restore(request) {
    try {
      await this.flushAll();
    } catch (error) {
      return Promise.reject(error);
    }

    return new Promise((resolve, reject) => {
      const stream = request.pipe(JSONStream.parse('*'));
      const errors = [];

      (async () => {
        try {
          for await (const item of this.streamToAsyncIterator(stream)) {
            try {
              await this.restoreItem(item);
            } catch (error) {
              errors.push({key: item.key, error: error.message});
            }
          }

          if (errors.length) {
            reject(errors);
          } else {
            resolve();
          }
        } catch (error) {
          reject(error);
        }
      })();
    });
  }

  /**
   * Creates an async iterator from a stream.
   * @async
   * @generator
   * @param {stream.Readable} stream - The readable stream.
   * @yields {Object} - The next value from the stream.
   */
  async* streamToAsyncIterator(stream) {
    const queue = [];
    let end = false;

    stream.on("data", (data) => {
      queue.push(data);
    });

    stream.on("end", () => {
      end = true;
    });

    stream.on("error", (err) => {
      throw err;
    });

    while (!end || queue.length) {
      if (queue.length) {
        yield queue.shift();
      } else {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }

  /**
   * Flushes all data from all Redis databases.
   * @returns {Promise<void>} - A promise that resolves when the flush operation is completed.
   */
  async flushAll() {
    return new Promise((resolve, reject) => {
      this.redisClient.flushall((err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  /**
   * Restores a string value to Redis.
   * @param {string} key - The key of the string.
   * @param {string} value - The value of the string.
   * @returns {Promise<void>} - A promise that resolves when the restore operation is completed.
   */
  async restoreString(key, value) {
    return new Promise((resolve, reject) => {
      this.redisClient.set(key, value, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  /**
   * Restores a hash value to Redis.
   * @param {string} key - The key of the hash.
   * @param {Object} value - The value of the hash.
   * @returns {Promise<void>} - A promise that resolves when the restore operation is completed.
   */
  async restoreHash(key, value) {
    return new Promise((resolve, reject) => {
      this.redisClient.hmset(key, value, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  /**
   * Restores a list value to Redis.
   * @param {string} key - The key of the list.
   * @param {Array} value - The value of the list.
   * @returns {Promise<void>} - A promise that resolves when the restore operation is completed.
   */
  async restoreList(key, value) {
    return new Promise((resolve, reject) => {
      const promises = value.map((item) =>
        new Promise((resolve, reject) => {
          this.redisClient.rpush(key, item, (err) => {
            if (err) return reject(err);
            resolve();
          });
        })
      );

      Promise.all(promises)
        .then(() => resolve())
        .catch((err) => reject(err));
    });
  }

  /**
   * Restores a sorted set value to Redis.
   * @param {string} key - The key of the sorted set.
   * @param {Array} value - The value of the sorted set.
   * @returns {Promise<void>} - A promise that resolves when the restore operation is completed.
   */
  async restoreSortedSet(key, value) {
    return new Promise((resolve, reject) => {
      const args = value.flatMap(item => [item.score, item.value]);
      this.redisClient.zadd(key, args, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }
}

module.exports = RedisBackupRestore;