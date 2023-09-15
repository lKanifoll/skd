const redis = require('redis')
const config = require("config");
const db = redis.createClient(config.redis_main)
process.on('SkdClose', () => {
  db.quit()
})

class UserAccessProfileModel {
  /*
  * Get user profiles
   * @return {string[]} - access profiles uuids
   */
  static getUserProfiles(userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`token:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${userUuid} profiles: ${err}`))
        }
        const result = []
        for (const key in res){
          if(key.includes('access_profile')){
            result.push(res[key])
          }
        }

        resolve(result)
      })
    })
  }

  static readUserAccessProfile(uuid, userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`access_profile:${uuid}:user:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access profile ${uuid} attached access points: ${err}`))
        } else {
          db.hget(`access_profile:${uuid}`, 'name', (nameErr, name) => {
            if(nameErr){
              reject(new Error(`Error reading access point name ${err}`))
            }
            resolve({from: +res.from, to: res.to, name})
          })
      }
    })
  })}
}

module.exports = UserAccessProfileModel