const TelegramBot = require('node-telegram-bot-api')
const BasicChannel = require('./basic')
const intel = require('intel')

const log = intel.getLogger('REST.TELEGRAM_CHANNELS')

const POLLING_SETTINGS = {
  interval: 300,
  autoStart: true
}

const COMMANDS =  [{ command: 'start', description: 'Начать получать сообщения' }]

class TelegramChannel extends BasicChannel {
  constructor(data){
    super(data)
    this.bot = data?.token ? new TelegramBot(data.token, {polling: POLLING_SETTINGS}) : null
    this.chats = new Map()

    if (this.bot) this.subscribeBot()
  }

  static get TYPE (){
    return 'TELEGRAM'
  }

  async getBotName(){
    return this.bot.getMyName()
  }

  async subscribeBot(){
    await this.bot.setMyCommands(COMMANDS)

    this.bot.onText(/\/start/, (msg) => {
      this.bot.sendMessage(msg.chat.id, 'Прослушивание событий началось')
      this.chats.set(msg.chat.id, msg.chat.username)
    })

    this.bot.on('polling_error', (err) => {
      log.error(err.message)
    });
  }

  async stopPolling(){
    this.bot && await this.bot.stopPolling()
  }

  sendMessage(message){
    this.chats.forEach((_, chatId) => {
      this.bot.sendMessage(chatId, message)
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
