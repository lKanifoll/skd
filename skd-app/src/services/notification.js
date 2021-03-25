import m from 'mithril'
import genUuid from 'uuid/v1'

const REMOVE_DELAY = 5000
const MAX_MESSAGES_NUM = 5

class ToastsService {
  constructor() {
    this.messages_ = []
    this.timerId_ = ''
  }

  get messages() {
    return this.messages_
  }

  get MAX_MESSAGES_NUM() {
    return MAX_MESSAGES_NUM
  }

  _formMsg(params) {
    return {
      id: genUuid(),
      header: params.header,
      body: params.body,
      timerId: '',
      style: '',
      isAutoRemove: true,
    }
  }

  _addMsg(msg) {
    const messages = this.messages_

    if (messages.length >= MAX_MESSAGES_NUM) {
      messages.some(message => {
        if (message.isAutoRemove) {
          this.onClose(message.id)
          return true
        }
        return false
      })
    }

    messages.push(msg)
    this.addRemoveTimer(msg)
    m.redraw()
  }

  addMessage(params) {
    const msg = this._formMsg(params)
    msg.style = 'dark'
    this._addMsg(msg)
  }

  addSuccess(params) {
    const msg = this._formMsg(params)
    msg.style = 'success'
    this._addMsg(msg)
  }

  addInfo(params) {
    const msg = this._formMsg(params)
    msg.style = 'info'
    this._addMsg(msg)
  }

  addWarning(params) {
    const msg = this._formMsg(params)
    msg.style = 'warning'
    this._addMsg(msg)
  }

  addError(params) {
    const msg = this._formMsg(params)
    msg.style = 'danger'
    this._addMsg(msg)
  }

  addPrimary(params) {
    const msg = this._formMsg(params)
    msg.style = 'primary'
    this._addMsg(msg)
  }

  onClose(msgId) {
    this.messages_.some((message, i) => {
      if (message.id === msgId) {
        this.messages_.splice(i, 1)
        m.redraw()
        return true
      }
      return false
    })
  }

  addRemoveTimer(msg) {
    msg.timerId = setTimeout(() => {
      this.onClose(msg.id)
    }, REMOVE_DELAY)
  }

  clearRemoveTimer(msgId) {
    this.messages_.some(message => {
      if (message.id === msgId) {
        clearTimeout(message.timerId)
        return true
      }
      return false
    })
  }

  runTest() {
    setTimeout(() => { this.addMessage({ header: 'Йа сообщенице!', body: 'Превед человекам с земли!' }) }, 1000)
    setTimeout(() => { this.addSuccess({ header: 'Йа успех!', body: 'Йа успешный успех!!1' }) }, 2000)
    setTimeout(() => { this.addInfo({ header: 'Йа инфо!', body: '11010000 10010000 11010000 10110111 00001010 11010000 10010101 11010001 10000001 11010000 10111100 11010001 10001010 00001010 11010000 10010001 11010000 10010011 00001010 00100001 00100001 00100001 00100001' }) }, 4000)
    setTimeout(() => { this.addWarning({ header: 'Йа предупреждаю!', body: 'Последнее китайское!' }) }, 6000)
    setTimeout(() => { this.addPrimary({ header: 'Йа приоритетный!', body: '()' }) }, 9000)
    setTimeout(() => { this.addError({ header: 'Йа ошибко!', body: 'Ошибко: 666. Убейся ап стену!' }) }, 11000)
  }
}

const notification = new ToastsService()

export default notification
