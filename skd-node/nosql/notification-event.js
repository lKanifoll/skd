const path = require('path')
const EventModel = require(path.join(__dirname, './event'))

class NotificationEventModel extends EventModel {
  static get TYPE() { return 'notification' }

  static get EVENTS_DESCRIPTION()  {
    return [
      { reason: '', type: 'INFO', description: 'Информационное сообщение' },
      { reason: '', type: 'WARN', description: 'Предупреждение' },
      { reason: '', type: 'ALERT', description: 'Тревога' }
    ]
  }

  static get ERROR_CODES() {
    return [
      // HARDWARE
      { code: 1001, source_type: 'HARDWARE', description: 'Поломка OSDP устройства' },
      { code: 1002, source_type: 'HARDWARE', description: 'Вскрытие корпуса контроллера' },
      { code: 1003, source_type: 'HARDWARE', description: 'Вскрытие корпуса модуля доступа' },
      { code: 1004, source_type: 'HARDWARE', description: 'Потеря связи с модулем доступа' },
      { code: 1005, source_type: 'HARDWARE', description: 'Вскрытие корпуса считывателя' },
      { code: 1006, source_type: 'HARDWARE', description: 'Вскрытие корпуса замка' },

      // NETWORK
      { code: 2001, source_type: 'NETWORK', description: 'Потеря связи с другим контроллером в кластере' },
      { code: 2002, source_type: 'NETWORK', description: 'Ошибка ведущего синхронизации' },
      { code: 2003, source_type: 'NETWORK', description: 'Ошибка ведомого синхронизации' },
      { code: 2004, source_type: 'NETWORK', description: 'Синхронизация на стороне ведущего остановлена пользователем' },
      { code: 2005, source_type: 'NETWORK', description: 'Синхронизация на стороне ведомого остановлена пользователем' },

      // SERVICE
      { code: 3001, source_type: 'SERVICE', description: 'Ошибка обновления прошивки контроллера' },
      { code: 3002, source_type: 'SERVICE', description: 'Ошибка обновления прошивки OSDP устройства' },
      { code: 3003, source_type: 'SERVICE', description: 'Сработала автоматизация точек прохода' },
      { code: 3004, source_type: 'SERVICE', description: 'Аварийное выключение при потере питания' },
      { code: 3005, source_type: 'SERVICE', description: 'Изменение режима работы точки прохода' },

      // SECURITY VIOLATION
      { code: 5001, source_type: 'SECURITY', description: 'Удержание двери' },
      { code: 5002, source_type: 'SECURITY', description: 'Взлом двери' },
      { code: 5003, source_type: 'SECURITY', description: 'Попытка подбора токена доступа на точке прохода' },
      { code: 5004, source_type: 'SECURITY', description: 'Попытка доступа под принуждением' },
      { code: 5005, source_type: 'SECURITY', description: 'Несанкционированная попытка смены режима точки прохода' },
      { code: 5006, source_type: 'SECURITY', description: 'Несанкционированная попытка активации автоматизации' },
      { code: 5007, source_type: 'SECURITY', description: 'Пользователь заблокирован в шлюзе' }
    ]
  }

  static get DESCRIPTION_MAP(){
    const dscr = this.ERROR_CODES
    const map = new Map()
    dscr.forEach(item => {
      const { source_type, code, description } = item
      if(!map.has(source_type)){
        map.set(source_type, new Map())
      }
      map.get(source_type).set(code, description)
    })

    return map
  }


  constructor(data) {
    if (data.error_code) { data.error_code = Number.parseInt(data.error_code, 10) }
    super(data)
  }
}

module.exports = NotificationEventModel
