/**
 * Common component Log
 * @module components/common/log/log
 * @see Log
 */

import genUuid from 'uuid/v1'
import LogMessage from './log-message'

// TODO может сделать центрирование экрана на ошибку если isExceptionPaused = true

/**
 * Состояние компонента Log. Передается во view лога как параметр.
 *
 * @class Log
 * @alias Log
 * */
class Log {
  /**
   * @property {function} [pauseFunc=null] - функция паузы. Если не задана, недоступна пауза при исключениях (warning или error).
   * @property {boolean} [isExceptionPaused=false] - останавливать ли процесс на исключениях. Доступно если передана функция pauseFunc.
   * @property {string[]} [exceptionList=['warning', 'error']] - список типов сообщений, принимаемых за исключения.
   * */
  constructor(vnode) {
    this.id_ = genUuid()
    // массив строк. каждая строка является объектом, имеющим свойство messages (список сообщений). Если сообщение одно, то messages тоже массив, но с длиной 1
    this.log_ = []
    this.pauseFunc_ = vnode.pauseFunc || null
    this.isExceptionPaused_ = vnode.isExceptionPaused || false
    // this.isProcessActive_ = vnode.isProcessActive || null
    this.exceptionList_ = vnode.exceptionList || ['warning', 'error']
    this.showExceptionCheckbox_ = vnode.showExceptionCheckbox || false
    this.statistic = {
      error: 0,
      warning: 0,
      info: 0,
      success: 0
    }
  }

  set isExceptionPaused(val) { this.isExceptionPaused_ = !!val }

  set logList(val) { this.log_ = val }

  get isExceptionPaused() { return this.isExceptionPaused_ }

  get logList() { return this.log_ }

  /** Добавить информационное сообщение.
   * @param {string} text - текст сообщения.
   * @param {string} [group=undefined] - имя группы сообщения. Необязательный. Если подряд идут сообщения одной группы, то они объединяются в одну строку с выпадающим списком.
   * @param {object} [options=undefined] - необязательный объект опций. Сейчас есть только одна опция - onclick с параметрами event, rowNum(порядковый номер строки), msgNum(порядковый номер сообщения)
   */
  addMessage(...args) {
    const msg = new LogMessage(args, 'info', '')
    this.statistic.info++
    this.addMessage_(msg)
  }

  /** Добавить сообщение об успехе.
   * @param {string} text - текст сообщения.
   * @param {string} group - имя группы сообщения. Если подряд идут сообщения одной группы, то они объединяются в одну строку с выпадающим списком.
   * @param {object} [options=undefined] - необязательный объект опций. Сейчас есть только одна опция - onclick с параметрами event, rowNum(порядковый номер строки), msgNum(порядковый номер сообщения)
   */
  addSuccess(...args) {
    const msg = new LogMessage(args, 'success', '.text-success')
    this.statistic.success++
    this.addMessage_(msg)
  }

  /** Добавить сообщение об ошибке.
   * @param {string} text - текст сообщения.
   * @param {string} group - имя группы сообщения. Если подряд идут сообщения одной группы, то они объединяются в одну строку с выпадающим списком.
   * @param {object} [options=undefined] - необязательный объект опций. Сейчас есть только одна опция - onclick с параметрами event, rowNum(порядковый номер строки), msgNum(порядковый номер сообщения) */
  addError(...args) {
    const msg = new LogMessage(args, 'error', '.text-danger')
    this.statistic.error++
    this.addMessage_(msg)
  }

  /** Добавить сообщение с предупреждением.
   * @param {string} text - текст сообщения.
   * @param {string} group - имя группы сообщения. Если подряд идут сообщения одной группы, то они объединяются в одну строку с выпадающим списком.
   * @param {object} [options=undefined] - необязательный объект опций. Сейчас есть только одна опция - onclick с параметрами event, rowNum(порядковый номер строки), msgNum(порядковый номер сообщения) */
  addWarning(...args) {
    const msg = new LogMessage(args, 'warning', '.text-warning')
    this.statistic.warning++
    this.addMessage_(msg)
  }

  /** Заменить сообщение в логе. Для изменения нужно указать номер строки и номер сообщения в ней. Эти номера можно получить из onclick (второй и третий аргумент соответственно)
   * @param {number} rowNum - порядковый номер строки (начиная с нуля).
   * @param {number} msgNum - порядковый номер сообщения (начиная с нуля).
   * @param {string} text - новый текст сообщения.
   * @param {string} group - новая имя группы сообщения.
   * @param {string} type - новый тип сообщения ('info', 'success', 'error', 'warning').
   * @param {string} styleClass - новый класс стиля сообщения (вообще можно любой, но обычно используются '', '.text-success', '.text-danger', '.text-warning').
   * @param {object} [options=undefined] - необязательный объект опций. Сейчас есть только одна опция - onclick с параметрами event, rowNum(порядковый номер строки), msgNum(порядковый номер сообщения) */
  replaceMessage(rowNum, msgNum, text, group, type, styleClass, options) {
    const row = this.log_[rowNum]

    row.messages[msgNum] = new LogMessage([text, group, options], type, styleClass)

    if (row.messages.every(msg => msg.type === type)) {
      row.type = type
      row.styleClass = styleClass
      row.group = group
    }
  }

  /** посчитать успешное событие без добавления новой строки в log. */
  countingSuccess() {
    this.statistic.success++
  }

  /** Очистить лог. */
  clear() {
    this.log_ = []
    Object.keys(this.statistic).forEach(key => {
      this.statistic[key] = 0
    })
  }

  pause() {
    (this.pauseFunc_)()
  }

  addMessage_(msg) {
    this.checkException_(msg)

    const log = this.log_
    const lastRow = log.length ? log[log.length - 1] : null

    if (msg.group && lastRow?.group === msg.group) {
      lastRow.messages.push(msg)
    } else {
      log.push(this.newRow_(msg))
    }
  }

  newRow_(msg) {
    return {
      group: msg.group,
      type: msg.type,
      styleClass: msg.styleClass,
      messages: [msg]
    }
  }

  checkException_(msg) {
    if (this.isExceptionPaused_ && this.exceptionList_.some(exc => exc === msg.type)) {
      this.pause()
    }
  }
}

export default Log
