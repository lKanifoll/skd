const config = require('config')
const genUuid = require('uuid/v1')
const intel = require('intel')
const DateTime = require('luxon').DateTime
const http = require('http')
const redis = require('redis')

const log = intel.getLogger('SERVER.DEMO_GENERATOR')
const db = redis.createClient(config.redis_config)
const hwEventsTopic = '/' + config.serial + config.hardware_events_topic

db.on('error', err => { log.error(`Redis error: ${err}`) })

const names = ["Абрам", "Август", "Адам", "Адриан", "Аким", "Александр", "Алексей", "Альберт", "Ананий", "Анатолий", "Андрей", "Антон", "Антонин", "Аполлон", "Аркадий", "Арсений", "Артемий", "Артур", "Артём", "Афанасий", "Богдан", "Болеслав", "Борис", "Бронислав", "Вадим", "Валентин", "Валериан", "Валерий", "Василий", "Вениамин", "Викентий", "Виктор", "Виль", "Виталий", "Витольд", "Влад", "Владимир", "Владислав", "Владлен", "Всеволод", "Вячеслав", "Гавриил", "Гарри", "Геннадий", "Георгий", "Герасим", "Герман", "Глеб", "Гордей", "Григорий", "Давид", "Дан", "Даниил", "Данила", "Денис", "Дмитрий", "Добрыня", "Донат", "Дарий", "Динар", "Доминик", "Евгений", "Евдоким", "Евсей", "Евстахий", "Егор", "Елисей", "Емельян", "Еремей", "Ефим", "Ефрем", "Ждан", "Жерар", "Жигер", "Закир", "Заур", "Захар", "Зенон", "Зигмунд", "Зиновий", "Зураб", "Зуфар", "Иван", "Игнат", "Игнатий", "Игорь", "Илларион", "Илья", "Иммануил", "Иннокентий", "Иосиф", "Ираклий", "Казбек", "Камиль", "Карен", "Карим", "Карл", "Ким", "Кир", "Кирилл", "Клаус", "Клим", "Конрад", "Константин", "Корнелий", "Кристиан", "Кузьма", "Лаврентий", "Лев", "Ленар", "Леон", "Леонард", "Леонид", "Леопольд", "Лоренс", "Лука", "Лукиллиан", "Лукьян", "Любомир", "Людвиг", "Людовик", "Люций", "Макар", "Максим", "Марат", "Марк", "Матвей", "Милан", "Мирослав", "Михаил", "Назар", "Нестор", "Никита", "Никодим", "Николай", "Огюст", "Олег", "Оливер", "Орест", "Орландо", "Осип", "Оскар", "Остап", "Остин", "Павел", "Платон", "Прохор", "Пётр", "Радислав", "Рафаил", "Роберт", "Родион", "Роман", "Ростислав", "Руслан", "Сава", "Савва", "Святослав", "Семён", "Сергей", "Спартак", "Станислав", "Степан", "Стефан", "Тарас", "Тимофей", "Тимур", "Тит", "Трофим", "Феликс", "Филипп", "Фёдор", "Эдуард", "Эрик", "Юлиан", "Юлий", "Юрий", "Яков", "Ян", "Ярослав", "Яромир"]

const surnames = ["Смирнов", "Иванов", "Кузнецов", "Соколов", "Попов", "Лебедев", "Козлов", "Новиков", "Морозов", "Петров", "Волков", "Соловьёв", "Васильев", "Зайцев", "Павлов", "Семёнов", "Голубев", "Виноградов", "Богданов", "Воробьёв", "Фёдоров", "Михайлов", "Беляев", "Тарасов", "Белов", "Комаров", "Орлов", "Киселёв", "Макаров", "Андреев", "Ковалёв", "Ильин", "Гусев", "Титов", "Кузьмин", "Кудрявцев", "Баранов", "Куликов", "Алексеев", "Степанов", "Яковлев", "Сорокин", "Сергеев", "Романов", "Захаров", "Борисов", "Королёв", "Герасимов", "Пономарёв", "Григорьев", "Лазарев", "Медведев", "Ершов", "Никитин", "Соболев", "Рябов", "Поляков", "Цветков", "Данилов", "Жуков", "Фролов", "Журавлёв", "Николаев", "Крылов", "Максимов", "Сидоров", "Осипов", "Белоусов", "Федотов", "Дорофеев", "Егоров", "Матвеев", "Бобров", "Дмитриев", "Калинин", "Анисимов", "Петухов", "Антонов", "Тимофеев", "Никифоров", "Веселов", "Филиппов", "Марков", "Большаков", "Суханов", "Миронов", "Ширяев", "Александров", "Коновалов", "Шестаков", "Казаков", "Ефимов", "Денисов", "Громов", "Фомин", "Давыдов", "Мельников", "Щербаков", "Блинов", "Колесников", "Карпов", "Афанасьев", "Власов", "Маслов", "Исаков", "Тихонов", "Аксёнов", "Гаврилов", "Родионов", "Котов", "Горбунов", "Кудряшов", "Быков", "Зуев", "Третьяков", "Савельев", "Панов", "Рыбаков", "Суворов", "Абрамов", "Воронов", "Мухин", "Архипов", "Трофимов", "Мартынов", "Емельянов", "Горшков", "Чернов", "Овчинников", "Селезнёв", "Панфилов", "Копылов", "Михеев", "Галкин", "Назаров", "Лобанов", "Лукин", "Беляков", "Потапов", "Некрасов", "Хохлов", "Жданов", "Наумов", "Шилов", "Воронцов", "Ермаков", "Дроздов", "Игнатьев", "Савин", "Логинов", "Сафонов", "Капустин", "Кириллов", "Моисеев", "Елисеев", "Кошелев", "Костин", "Горбачёв", "Орехов", "Ефремов", "Исаев", "Евдокимов", "Калашников", "Кабанов", "Носков", "Юдин", "Кулагин", "Лапин", "Прохоров", "Нестеров", "Харитонов", "Агафонов", "Муравьёв", "Ларионов", "Федосеев", "Зимин", "Пахомов", "Шубин", "Игнатов", "Филатов", "Крюков", "Рогов", "Кулаков", "Терентьев", "Молчанов", "Владимиров", "Артемьев", "Гурьев", "Зиновьев", "Гришин", "Кононов", "Дементьев", "Ситников", "Симонов", "Мишин", "Фадеев", "Комиссаров", "Мамонтов", "Носов", "Гуляев", "Шаров", "Устинов", "Вишняков", "Евсеев", "Лаврентьев", "Брагин", "Константинов", "Корнилов", "Авдеев", "Зыков", "Бирюков", "Шарапов", "Никонов", "Щукин", "Дьячков", "Одинцов", "Сазонов", "Якушев", "Красильников", "Гордеев", "Самойлов", "Князев", "Беспалов", "Уваров", "Шашков", "Бобылёв", "Доронин", "Белозёров", "Рожков", "Самсонов", "Мясников", "Лихачёв", "Буров", "Сысоев", "Фомичёв", "Русаков", "Стрелков", "Гущин", "Тетерин", "Колобов", "Субботин", "Фокин", "Блохин", "Селиверстов", "Пестов", "Кондратьев", "Силин", "Меркушев", "Лыткин", "Туров", "Василенко", "Сыпченко", "Шевченко", "Овчаренко", "Сусаренко", "Борисенко", "Дубченко", "Ткаченко", "Федоренко", "Терещенко", "Яковенко", "Тимошенко", "Коваленко", "Бондаренко", "Пархоменко", "Ерёменко", "Кириленко", "Романенко", "Симоненко", "Савенко", "Иваненко", "Лукашенко", "Петренко", "Павленко", "Иващенко", "Скляренко", "Кравченко", "Кулишенко", "Захарченко", "Пономаренко", "Темченко", "Моисеенко", "Шумейко", "Андрусейко", "Батейко", "Пилипейко", "Семочко", "Толочко", "Марочко", "Сирко", "Забужко", "Бутко", "Цушко", "Кличко", "Сасько", "Андрейко", "Коцюбинский", "Скоропадский", "Саксаганский", "Милославский", "Хованский", "Городецкий", "Острожский", "Выговский", "Вальковский", "Котовский", "Петровский", "Масловский", "Барановский", "Яворивский", "Трублаевский", "Алчевский", "Миклашевский", "Гриневская", "Гребневский", "Шуфрич", "Зварыч", "Андрухович", "Шухевич", "Токар", "Кобзар", "Житар", "Рымар", "Гончар", "Каськив", "Петрив", "Иванив", "Павлив", "Федункив", "Палий", "Передрий", "Погомий", "Плаксий", "Повалий", "Червоний", "Многогрешный", "Мирный", "Правый", "Карпенко-Карый", "Навальный", "Яловой", "Яровой", "Лановой", "Бачей", "Гелетей", "Чухрай", "Бородай", "Тягай", "Щербак", "Хижняк", "Коровяк", "Худобяк", "Чумак", "Спивак", "Грабчак", "Петрик", "Павлик", "Бердник", "Пасичник", "Линник", "Колесник", "Медяник", "Хитрук", "Полищук", "Тарасюк", "Сердюк", "Яценюк", "Коломоец", "Таранец", "Красинец", "Дидовец", "Кравчук", "Корнейчук", "Гайчук", "Горобчук", "Ковальчук", "Притула", "Гамула", "Шумило", "Трясило", "Шамрыло", "Мазайло", "Стегайло", "Предыбайло", "Посидайло", "Несвитайло", "Недбайло", "Шкраба", "Дзюба", "Чикольба", "Желиба", "Кулибаба", "Негода", "Майборода", "Легойда"]

const departments = ["бухгалтерия", "отдел разработки ПО", "горячий цех", "сборочный цех", "охрана"]

const positions = ["бухгалтер", "программист", "сварщик", "охранник", "уборщик", "мастер цеха", "тестировщик", "проектировщик"]

class DemoGenerator {
  constructor(mqttClient, options) {
    this.staffSize_ = options.staff_size || 5
    this.minTimeout_ = options.event_timeout_min || 1000
    this.maxTimeout_ = options.event_timeout_max || 5000

    this.client_ = mqttClient
    this.timer_ = null

    this.devices_ = []
    this.accessPoints_ = []
    this.schedule_ = {}
    this.profile_ = {}
    this.cards_ = []
    this.staff_ = []
  }

  clearData() {
    this.staff_ = []
    this.devices_ = []
    this.accessPoints_ = []
    this.schedule_ = {}
    this.profile_ = {}
    this.cards_ = []
    this.staff_ = []
  }

  async generateData() {
    try {
      await this.realGenerateDemo()
      return Promise.resolve()
    } catch (err) {
      log.error(`Error generating demo: ${err.message}`)
      await this.deleteDevices()
      return Promise.reject(err)
    }
  }

  generateRandomEvent() {
    const card = this.cards_[Math.round(Math.random()*(this.cards_.length - 1))]
    let reader = null
    while (reader === null) {
      const subdev = this.devices_[0].subdevices[Math.round(Math.random()*8)]
      if (subdev.type === 'reader') { reader = subdev }
    }

    const event = {
      timestamp: new Date().getTime(),
      type: 'CARD READ',
      data: card.code,
      device_addr: this.devices_[0].address,
      subdev_addr: reader.address,
      subdev_type: reader.type
    }

    const message = JSON.stringify(event)
    log.debug(`Generated new random event: ${message}`)
    this.client_.publish(hwEventsTopic, message, { qos: 2 })
  }

  startGeneratingEvents() {
    this.timer_ = setInterval(() => {
      try {
        this.generateRandomEvent()
      } catch (err) {
        log.error(`Error generating random event: ${err}`)
      }
    }, (Math.random() * (this.maxTimeout_ - this.minTimeout_) + this.minTimeout_))
  }

  stopGeneratingEvents() {
    clearTimeout(this.timer_)
  }

  async removeGeneratedData() {
    const promises = []

    const data = [
      { path: '/api/v1/staff', objects: this.staff_ },
      { path: '/api/v1/access_profiles', objects: [this.profile_] },
      { path: '/api/v1/schedules', objects: [this.schedule_] },
      { path: '/api/v1/access_points', objects: this.accessPoints_ },
      { path: '/api/v1/devices', objects: this.devices_ }
    ]
    data.forEach(item => {
      item.objects.forEach(obj => {
        promises.push(this.sendData('DELETE', `${item.path}/${obj.uuid}`, ''))
      })
    })

    this.cards_.forEach(card => {
      promises.push(this.sendData('DELETE', `/api/v1/cards/${card.code}`, ''))
    })

    await Promise.all(promises)
    await this.deleteDevices()

    return this.clearData()
  }

  sendData(method, path, data) {
    return new Promise((resolve, reject) => {
      const req = http.request({
        method: method,
        host: config.rest_api.host,
        port: config.rest_api.port,
        path: path,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        }
      })

      req.write(data),
      req.end()
      req.on('response', res => { resolve(res.statusCode) })
      req.on('error', err => { reject(err) })
    })
  }

  saveDevice(device) {
    const multi = db.multi()
    const subdevices = device.subdevices
    delete device.subdevices

    multi.rpush(`devices_all`, device.uuid, err => {
      if (err) { console.error(`Error adding device ${device.uuid} to devices list: ${err}`) }
    })
    multi.set(`device_search:${device.controller}:${device.address}`, device.uuid, err => {
      if (err) { console.error(`Error writing device ${device.name} search key: ${err}`) }
    })
    multi.hmset(`device:${device.uuid}`, device, err => {
      if (err) { console.error(`Error setting device:${device.uuid}: ${err}`) }
    })
    subdevices.forEach(subdev => {
      multi.rpush(`device_subdevs_all:${device.uuid}`, subdev.address, err => {
        if (err) { console.error(`Error adding device ${device.uuid} subdevice ${subdev.address} to subdevs list: ${err}`) }
      })
      multi.hmset(`device_subdev:${device.uuid}:${subdev.address}`, subdev, err => {
        if (err) { console.error(`Error writing device ${device.uuid} subdevice data: ${err}`) }
      })
    })

    device.subdevices = subdevices
    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          console.error(`Error writing device ${device.uuid} to db: ${err}`)
          reject()
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) { reject(); return }
        }

        resolve()
      })
    })
  }

  deleteDevice(device) {
    const multi = db.multi()
    multi.del(`device_search:${device.controller}:${device.address}`, err => {
      if (err) { console.error(`Error deleting device ${device.name} search key: ${err}`) }
    })
    multi.del(`device:${device.uuid}`, err => {
      if (err) { console.error(`Error deleting device:${device.uuid}: ${err}`) }
    })
    device.subdevices.forEach(subdev => {
      multi.del(`device_subdev:${device.uuid}:${subdev.address}`, err => {
        if (err) { console.error(`Error deleting device ${device.uuid} subdevice data: ${err}`) }
      })
    })
    multi.del(`device_subdevs_all:${device.uuid}`, err => {
      if (err) { log.error(`Error deleting device ${device.uuid} subdevices list: ${err}`) }
    })
    multi.lrem(`device_uuid`, 1, device.uuid)

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          console.error(`Error deleting device ${device.uuid} to db: ${err}`)
          reject()
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) { reject(); return }
        }

        resolve()
      })
    })
  }

  saveDevices() {
    const promises = this.devices_.map(device => {
      this.saveDevice(device)
    })

    return Promise.all(promises)
  }

  deleteDevices() {
    const promises = this.devices_.map(device => {
      return this.sendData('DELETE', `/api/v1/devices/${device.uuid}`, '')
    })

    // const promises = this.devices_.map(device => {
    //   this.deleteDevice(device)
    // })
    //
    return Promise.all(promises)
  }

  sendAccessPoints() {
    const promises = this.accessPoints_.map(point => {
      return this.sendData('POST', '/api/v1/access_points', JSON.stringify(point))
    })

    return Promise.all(promises)
  }

  sendSchedule() {
    return this.sendData('POST', '/api/v1/schedules', JSON.stringify(this.schedule_))
  }

  sendAccessProfile() {
    return this.sendData('POST', '/api/v1/access_profiles', JSON.stringify(this.profile_))
  }

  sendCards() {
    const promises = this.cards_.map(card => {
      return this.sendData('POST', '/api/v1/cards', JSON.stringify(card))
    })

    return Promise.all(promises)
  }

  sendStaff() {
    const promises = this.staff_.map(employee => {
      return this.sendData('POST', '/api/v1/staff', JSON.stringify(employee))
    })

    return Promise.all(promises)
  }

  async realGenerateDemo() {
    log.debug(`Generating devices...`)
    const devices = [
      {
        name: 'демо RVI weigand адаптер',
        subdevices: [
          { name: 'демо ридер улица', type: 'reader' },
          { name: 'демо ридер выход на улицу', type: 'reader' },
          { name: 'демо замок главный вход', type: 'lock' },

          { name: 'демо ридер 1этаж', type: 'reader' },
          { name: 'демо ридер лестница 1-этаж', type: 'reader' },
          { name: 'демо замок лестница 1 этаж', type: 'lock' },

          { name: 'демо ридер лестница 2-этаж', type: 'reader' },
          { name: 'демо ридер 2 этаж', type: 'reader' },
          { name: 'демо замок лестница 2 этаж', type: 'lock' },
        ]
      }
    ]
    this.generateDevices(devices)
    await this.saveDevices()
    log.debug('Devices OK')

    log.debug('Generating access points...')
    const aps = [
      { name: 'демо главный вход', side_a: 'улица', side_b: '1 этаж' },
      { name: 'демо лестница', side_a: '1 этаж', side_b: 'лестница' },
      { name: 'демо 2 этаж', side_a: 'лестница', side_b: '2 этаж' },
    ]
    this.generateAccessPoints(aps)

    // Assign devices to access points
    let idx = 0
    this.accessPoints_.forEach(point => {
      const device = this.devices_[0]
      point.side_a_reader = `${device.uuid}:${device.subdevices[idx].address}`
      point.side_b_reader = `${device.uuid}:${device.subdevices[idx+1].address}`
      point.devices = [`${device.uuid}:${device.subdevices[idx+2].address}`]
      idx += 3
    })
    await this.sendAccessPoints()
    log.debug('Access points OK')

    log.debug('Generating schedule...')
    this.generateSchedule('демо рабочая неделя')
    await this.sendSchedule()
    log.debug('Schedule OK')

    log.debug('Generating access profile...')
    this.generateAccessProfile('демо профиль доступа', this.accessPoints_, this.schedule_)
    await this.sendAccessProfile()
    log.debug('Access profile OK')

    log.debug('Generating cards...')
    const cards = []
    for (let i = 0; i < this.staffSize_; ++i) {
      let code
      do {
        code = Math.floor(Math.random() * (9999999 - 1000000) + 1000000)
      } while(cards.find(item => item === code) !== undefined)
      cards.push(code)
    }
    this.generateCards(cards)
    await this.sendCards()
    log.debug('Cards OK')

    log.debug('Generating staff...')
    const staff = []
    for (let i = 0; i < this.staffSize_; ++i) {
      staff.push({
        name: names[Math.floor(Math.random()*names.length)],
        surname: surnames[Math.floor(Math.random()*surnames.length)],
        second_name: surnames[Math.floor(Math.random()*surnames.length)] + 'ич',
        department: departments[Math.floor(Math.random()*departments.length)],
        position: positions[Math.floor(Math.random()*positions.length)],
        has_profile: true,
        card: cards[i]
      })
    }
    this.generateStaff(staff, this.profile_)
    await this.sendStaff()
    log.debug('Staff OK')
  }

  generateDevices(options) {
    this.devices_ = options.map((option, idx) => {
      return {
        uuid: genUuid(),
        name: option.name,
        controller: config.serial,
        address: `0xtest${idx+1}`,
        subdevices: option.subdevices.map((subdev, sidx) => {
          return {
            address: `0x${sidx}`,
            name: subdev.name,
            type: subdev.type,
            access_point: ''
          }
        })
      }
    })
  }

  generateAccessPoints(options) {
    this.accessPoints_ = options.map(option => {
      return {
        uuid: genUuid(),
        name: option.name,
        side_a_reader: '',
        side_b_reader: '',
        side_a_terra: option.side_a,
        side_b_terra: option.side_b,
        devices: []
      }
    })
  }

  generateSchedule(name) {
    this.schedule_ = {
      uuid: genUuid(),
      name: name,
      intervals: [{ from: '9:00', to: '18:00' }],
      calendars: []
    }

    // Generate calendars
    const startYear = DateTime.local().year
    for (let i = startYear; i < startYear + 3; ++i) {
      let date = DateTime.local(i)
      const calendar = {}
      while (date.year === i) {
        if (date.weekday === 6 || date.weekday === 7) {
          calendar[date.toFormat('d.L')] = '0'
        } else {
          calendar[date.toFormat('d.L')] = '1'
        }
        date = date.plus({ days: 1 })
      }
      this.schedule_.calendars.push({ year: i, calendar: calendar })
    }
  }

  generateAccessProfile(name, accessPoints, schedule) {
    this.profile_ = {
      uuid: genUuid(),
      name: name,
      access_points: accessPoints.map(ap => { return { uuid: ap.uuid, schedule_uuid: schedule.uuid } })
    }
  }

  generateCards(codes) {
    this.cards_ = codes.map(code => {
      return {
        code: code,
        privilege: 1,
        user_uuid: '',
        comment: 'демо карта'
      }
    })
  }

  generateStaff(options, accessProfile) {
    this.staff_ = options.map(option => {
      return {
        uuid: genUuid(),
        name: option.name,
        second_name: option.second_name,
        surname: option.surname,
        position: option.position,
        department: option.department,
        access_profile: option.has_profile ? accessProfile.uuid : '',
        access_point: '',
        cards: [option.card]
      }
    })
  }
}

module.exports = DemoGenerator
