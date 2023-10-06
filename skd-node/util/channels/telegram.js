const TelegramBot = require('node-telegram-bot-api')
const BasicChannel = require('./basic')
const intel = require('intel')
const config = require('config')
const dbManager = require('../redis-manager')


const log = intel.getLogger('REST.TELEGRAM_CHANNELS')
const db = dbManager.createConnection(config.redis_main, log)

const POLLING_SETTINGS = {
  interval: 300,
  autoStart: true
}

const COMMANDS = [
  { command: 'start', description: 'Начать получать сообщения' },
  { command: 'stop', description: 'Отписаться от рассылки' },
 ]

class TelegramChannel extends BasicChannel {
  constructor(data){
    super(data)
    this.bot = data?.token ? new TelegramBot(data.token, {polling: POLLING_SETTINGS}) : null
    this.chats = data?.chats || new Map()

    if (this.bot) this.subscribeBot()
  }

  static get TYPE (){
    return 'TELEGRAM'
  }

  async getBotName(){
    return this.bot.getMyName()
  }

  async createChat(chatId, username){
    this.chats.set(chatId, username)

    return new Promise ((resolve, reject) => {
      db.hmset(`channel:${this.id}:chats`, chatId, username, (err) => {
        if (err) {
          return reject(err)
        }

        resolve()
      })
    })
  }

  async deleteChat(chatId){
    this.chats.delete(chatId)

    return new Promise ((resolve, reject) => {
      db.hdel(`channel:${this.id}:chats`, chatId, (err) => {
        if (err) {
          return reject(err)
        }

        resolve()
      })
    })
  }

  async subscribeBot(){
    await this.bot.setMyCommands(COMMANDS)

    this.bot.onText(/\/start/, async (msg) => {
      const { chat: { id, username, type } } = msg

      this.bot.sendMessage(id, 'Вы подписались на рассылку')
      await this.createChat(String(id), username || type)
    })

    this.bot.onText(/\/stop/, async (msg) => {
      const { chat: { id } } = msg

      this.bot.sendMessage(id, 'Вы отписались от рассылки')
      await this.deleteChat(String(id))
    })

    this.bot.on('polling_error', (err) => {
      log.error(err.message)
    });
  }

  async stopPolling(){
    this.bot && await this.bot.stopPolling()
  }

  sendMessage(message){
    this.chats.forEach(async (_, chatId) => {
      try {
        await this.bot.sendMessage(chatId, message)
      } catch(err){
        console.log(err.response.body.description)
      }
    })
  }

  update(data){
    this.serial = data.controller
    if(!data || this.bot.token === data.token) return

    this.chats.clear()
    this.updateBot(data.token)
  }

  async updateBot(token) {
    await this.stopPolling()
    this.bot = new TelegramBot(token, {polling: POLLING_SETTINGS} )
  }
}

module.exports = TelegramChannel
