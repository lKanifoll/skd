import m from 'mithril'
import genUuid from 'uuid/v1'

const REMOVE_DELAY = 7000
const MAX_MESSAGES_NUM = 5

/**
 * Сервис нотификации. Для вывода всплывающего сообщения импортируйте notification и вызовите один из методов, начинающихся со слова add,
 * например addMessage({ header: 'Important message', body: 'Important message body'}). Message, success, info отличаются только стилями,
 * соответсвуют названием стилей в Bootstrap (кроме error, это стиль danger и Message, это стиль dark).
 *
 * Методы вывода сообщений принимают объект с параметрами header, body, isAutoRemove
 * В header и body можно передавать массив митриловских компонент, иконки. Для сообщений об успехе, предупреждении и ошибке есть значение по умолчанию.
 * isAutoRemove - булево значение скрывать ли сообщение автоматически.
 *
 * Автоматически сообщения скрываются через 7 секунд
 * Если сообщений больше 5, то старые сообщения с isAutoRemove = true скрываются
 *
 * Если навести на сообщение курсор, то оно не скроется
 *
 * @class ToastsMessages
 * @alias ToastsMessages
 */
class ToastsService {
  constructor() {
    this.messages_ = []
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
      header: params.header || '',
      body: params.body || '',
      timerId: '',
      style: '',
      isAutoRemove: typeof params.isAutoRemove === 'boolean' ? params.isAutoRemove : true,
    }
  }

  _addMsg(msg) {
    const messages = this.messages_

    if (messages.length >= MAX_MESSAGES_NUM) {
      messages.some(message => {
        if (message.isAutoRemove) {
          this.closeMessage(message.id)
          return true
        }
        return false
      })
    }

    messages.push(msg)
    if (msg.isAutoRemove) { this.addRemoveTimer(msg) }
    m.redraw()
  }

  /** Вывести сообщение с черной рамкой и черным шрифтом основного текста
   * @type {object}
   */
  addMessage(params) {
    const msg = this._formMsg(params)
    msg.style = 'dark'
    this._addMsg(msg)
    return msg.id
  }

  /** Вывести сообщение с зеленой рамкой и зеленым шрифтом основного текста
   * @type {object}
   */
  addSuccess(params) {
    const msg = this._formMsg(params)
    if (!msg.header) { msg.header = 'Успех!' }
    msg.style = 'success'
    this._addMsg(msg)
    return msg.id
  }

  /** Вывести сообщение с бирюзовой рамкой и бирюзовым шрифтом основного текста
   * @type {object}
   */
  addInfo(params) {
    const msg = this._formMsg(params)
    msg.style = 'info'
    this._addMsg(msg)
    return msg.id
  }

  /** Вывести сообщение с желтой рамкой и желтым шрифтом основного текста
   * @type {object}
   */
  addWarning(params) {
    const msg = this._formMsg(params)
    if (!msg.header) { msg.header = 'Предупреждение!' }
    msg.style = 'warning'
    this._addMsg(msg)
    return msg.id
  }

  /** Вывести сообщение с красной рамкой и красным шрифтом основного текста
   * @type {object}
   */
  addError(params) {
    const msg = this._formMsg(params)
    if (!msg.header) { msg.header = 'Ошибка!' }
    msg.style = 'danger'
    this._addMsg(msg)
    return msg.id
  }

  /** Вывести сообщение с синий рамкой и синим шрифтом основного текста
   * @type {object}
   */
  addPrimary(params) {
    const msg = this._formMsg(params)
    msg.style = 'primary'
    this._addMsg(msg)
    return msg.id
  }

  closeMessage(msgId) {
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
      this.closeMessage(msg.id)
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

  clearAll() {
    this.messages_ = []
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
