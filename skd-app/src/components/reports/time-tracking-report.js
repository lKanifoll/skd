'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import TtExportConfigModel from '../../models/tt-report-config'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AuthService from '../../services/auth'
import jquery from 'jquery'

const PERIODS = [{ id: 'prev_day', name: 'За вчера' }, { id: 'day', name: 'За сегодня' },
                 { id: 'prev_week', name: 'За прошлую неделю' }, { id: 'week', name: 'За текущую неделю' },
                 { id: 'prev_month', name: 'За прошлый месяц' }, { id: 'month', name: 'За текущий месяц' }]

export default class TtExport {
  constructor() {
    this.props_ = []
    this.propsClone_ = []
    this.dirs_ = []
    this.terras_ = []
    this.noSelectTerras_ = []
    this.configs_ = []
    this.configs_test_ = []
    this.newConfig_ = new TtExportConfigModel()

    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.work_start_time_ = DateTime.local().set({ hour: 9, minute: 0 })
    this.work_end_time_ = DateTime.local().set({ hour: 18, minute: 0 })
    this.showFrom_ = DateTime.local().startOf('day')
    this.showTo_ = DateTime.local().endOf('day')
    this.timeTracker_ = {
        timeInterval: {},
        staff: []
    }
    this.timeReport = []
    this.disciplineTimeReport_ = [
        // {
            // date: ''
            // staff: [
                //      {name:'', time_entrance: '', time_exit: ''}
            // ]
        // }
    ]
    this.staffList_
    
    this.status_ = new Status()

    this.switchReport_ = 1
  }
  
  oninit() {
    StaffPropertyModel.loadAll()
    .then(props => {
        this.props_ = props.filter(prop => prop.type === 'directory_entry')
        this.propsClone_ = this.props_.map(prop => prop.clone())
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        points.forEach(point => point.tags.forEach(tag => {
          if (!this.terras_.find(terra => terra === tag)) { this.terras_.push(tag) }
        }))
        this.outerTerra_ = this.terras_.length ? this.terras_[0] : ''
        return TtExportConfigModel.loadAll()
      })
      .then(configs => {
        this.configs_ = configs
      })
      .then(() => {
        this.configs_.forEach((config, index) => {
            let start_time = config.work_start_time.split(':')
            let end_time = config.work_end_time.split(':')
            config.start_time = {hour: start_time[0], minute: start_time[1]}
            config.end_time = {hour: end_time[0], minute: end_time[1]}
            this.getTimePeriod(config.period ,index)
        })
        console.log(this.configs_)
      })
      .then(() =>{
          this.noSelectTerras_ = this.terras_.filter(terra => !this.newConfig_.inner_zones.find(item => item === terra) && !this.newConfig_.outer_zones.find(item => item === terra))
      })  
      .catch(this.onError.bind(this))

      jquery('#slider-config').carousel({ride : false})
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных'
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_report' }) }
    this.status_.error = `${dsc}: ${err.message}`
  }

  oncreate() {
    m.mount(document.getElementById('time_tracking_export_status'), this.status_)
  }

  onremove() {
    m.mount(document.getElementById('time_tracking_export_status'), null)
  }

  onCreateNew() {
    this.newConfig_.create()
      .then(() => {
        this.configs_.push(this.newConfig_)
        this.newConfig_ = new TtExportConfigModel()
      })
      .catch(this.onError.bind(this))
  }

  onSave(config) {
    m.render(document.getElementById(config.uuid + '_save_btn'), m('.spinner-grow.spinner-grow-sm'))

    config.save()
      .then(() => {
        const element = document.getElementById(config.uuid + '_save_btn')
        if (element) { m.render(element, m('i.far.fa-save')) }
      })
      .catch(err => {
        const element = document.getElementById(config.uuid + '_save_btn')
        if (element) { m.render(element, m('i.far.fa-save')) }
        this.onError(err, 'Ошибка при сохранении конфигурации')
      })
  }

  onDelete(config) {
    m.render(document.getElementById(config.uuid + '_delete_btn'), m('.spinner-grow.spinner-grow-sm'))

    config.delete()
      .then(() => this.configs_ = this.configs_.filter(item => item.uuid !== config.uuid))
      .catch(err => {
        const element = document.getElementById(config.uuid + '_delete_btn')
        if (element) { m.render(element, m('i.fas.fa-trash-alt')) }
        this.onError(err, 'Ошибка при удалении конфигурации')
      })
  }
  getTimePeriod(period, iConfig) {
    console.log(period)
    switch (period) {
        case 'prev_day':
            this.onYester(iConfig)
            break;
        case 'day':
            this.onDaily(iConfig)
            break;
        case 'prev_week':
            this.onLastWeek(iConfig)
            break;
        case 'week':
            this.onWeekly(iConfig)
            break;
        case 'prev_month':
            this.onLastMonth(iConfig)
            break;
        case 'month':
            this.onMonthly(iConfig)
            break;
    }
  }
  onChangePeriod(period, iConfig) {
    switch (period) {
        case 'prev_day':
            this.onYester(iConfig)
            break;
        case 'day':
            this.onDaily(iConfig)
            break;
        case 'prev_week':
            this.onLastWeek(iConfig)
            break;
        case 'week':
            this.onWeekly(iConfig)
            break;
        case 'prev_month':
            this.onLastMonth(iConfig)
            break;
        case 'month':
            this.onMonthly(iConfig)
            break;
    }
  }

  onDaily(iConfig) {
      this.configs_[iConfig].from = DateTime.local().startOf('day')
      this.configs_[iConfig].to = DateTime.local().endOf('day')
  }
  onYester(iConfig) {
      this.configs_[iConfig].from = DateTime.local().startOf('day').minus({day: 1})
      this.configs_[iConfig].to = DateTime.local().endOf('day').minus({day: 1})
  }

  onWeekly(iConfig) {
    this.configs_[iConfig].from = DateTime.local().startOf('day').minus({days: 7})
    this.configs_[iConfig].to = DateTime.local().endOf('day')
  }
  onLastWeek(iConfig) {
    this.configs_[iConfig].from = DateTime.local().startOf('day').minus({days: 14})
    this.configs_[iConfig].to = DateTime.local().endOf('day').minus({days: 7})
  }
  onMonthly(iConfig) {
      this.configs_[iConfig].from = DateTime.local().startOf('day').minus({month: 1})
      this.configs_[iConfig].to = DateTime.local().endOf('day')
  }
  onLastMonth(iConfig) {
      this.configs_[iConfig].from = DateTime.local().startOf('day').minus({month: 2})
      this.configs_[iConfig].to = DateTime.local().endOf('day').minus({month: 1})
  }

  milisecondsToTime(miliseconds) {
      let hours, minutes, seconds = Math.round(miliseconds / 1000)
      hours = Math.floor(seconds / 3600)
      minutes = Math.floor((seconds % 3600) / 60)
      return {hours: hours, minutes: minutes}
  }
  
  getReport(config, index) {
      console.log(config)
    this.showFrom_ = this.from_
    this.showTo_ = this.to_
    
    config.save()
    .then(() => {
      let data_ = {
          from : this.from_.ts,
          to : this.to_.ts,
          work_start_time: config.work_start_time,
          work_end_time: config.work_end_time,
          format : 'JSON'
      }
      new Promise((resolve, reject) => {
        m.request({
          method: 'GET',
          url: '/api/v1/tt_report/'+this.configs_[index].data_.uuid,
          data: data_,
          headers: { 'Authorization': `Bearer ${AuthService.token}` },
          extract: (xhr) => {return xhr.responseText.split('\n').map(str => {if (str) return JSON.parse(str)})}
        })
        .then(result => {
            result.pop();
            result = result.reverse();
            console.log(result)
            result.forEach(event => this.buildTreeReport(event));
            console.log(this.timeTracker_)
          })
        .catch(err => reject(err))
      })
    })
  }

  buildTreeReport(event) {
    let index = this.timeTracker_.staff.findIndex(staff => (staff.uuid && staff.uuid === event.User_UUID))
    let newStaff = {}
    
    if (index !== -1) {
        let day_index, ts = DateTime.fromFormat(event.Date_Time, "dd.MM.yyyy HH:mm:ss")
        day_index = this.timeTracker_.staff[index].timeReport.findIndex(tr => {
            if (tr.entrance) {
                let curDay = DateTime.fromMillis(tr.entrance)
                return (curDay.day == ts.day && curDay.month == ts.month)
            }
            return false
        })
        if (event.Zone_control === 'ENTRANCE') {
            if (day_index == -1) {
                this.timeTracker_.staff[index].timeReport.push({entrance: ts.ts})
            } else {
                if (this.timeTracker_.staff[index].timeReport[day_index].entrance > ts.ts) {
                    this.timeTracker_.staff[index].timeReport[day_index].entrance = ts.ts
                }
            }
        }
        if (event.Zone_control === 'EXIT') {
            if (day_index == -1) {
                this.timeTracker_.staff[index].timeReport.push({exit: ts.ts})
            } else {
                if (this.timeTracker_.staff[index].timeReport[day_index].entrance < ts.ts) {
                    this.timeTracker_.staff[index].timeReport[day_index].exit = ts.ts
                } else {
                    if (day_index > 0) {
                        this.timeTracker_.staff[index].timeReport[day_index].exit = ts.ts
                    } else {
                        this.timeTracker_.staff[index].timeReport.unshift({exit: ts.ts})
                    }
                }
            }
        }
    } else {
        newStaff.uuid = event.User_UUID
        newStaff.name = event.User_full_name
        newStaff.timeReport = []
        let time_report = {}
        if (event.Zone_control === 'ENTRANCE') {
            time_report.entrance = DateTime.fromFormat(event.Date_Time, "dd.MM.yyyy HH:mm:ss").ts
        }
        if (event.Zone_control === 'EXIT') {
            time_report.exit = DateTime.fromFormat(event.Date_Time, "dd.MM.yyyy HH:mm:ss").ts
        }
        newStaff.timeReport.push(time_report)
        this.timeTracker_.staff.push(newStaff)
    }
  }

  buildDisciplinReport(event) {
    let eventDate = DateTime.fromFormat(event.Date_Time, "dd.MM.yyyy HH:mm:ss")
    let newStaff = {}
    let index = this.disciplineTimeReport_.findIndex(day => {
        if (day.date) {
            let day_date = DateTime.fromMillis(day.date)
            return (day_date.startOf('day') === eventDate.startOf('day'))
        }
    })
    if (index == -1) {
        newStaff.uuid = event.User_UUID
        newStaff.name = event.User_full_name
        if (event.Zone_control === 'ENTRANCE') {
            newStaff.time_entrance = eventDate.ts
        }
        if (event.Zone_control === 'EXIT') {
            newStaff.exit = eventDate.ts
        }

        this.disciplineTimeReport_.push({
            date: eventDate.startOf('day').ts,
            staff: [newStaff]
        })
    } else {

    }
    this.disciplineTimeReport_ = [
        // {
            // date: ''
            // staff: [
                //      {name:'', time_entrance: '', time_exit: ''}
            // ]
        // }
    ]
    
  }

  createConfigCard(config, index) {
    // const terras = this.terras_.slice(0).filter(terra => !config.inner_zones.find(item => item === terra) && !config.outer_zones.find(item => item === terra))
    // const isNew = config.uuid === this.newConfig_.uuid

    return m('form.card.shadow', [
      m('.card-header.d-flex.align-items-center',[
        m('h4.flex-grow-1', config.name || 'Новый отчёт'),
        index === false ? [
          m('button.btn.btn-outline-success', { id: config.uuid + '_create_btn', type: 'submit', onclick: this.onCreateNew.bind(this) }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { id: config.uuid + '_save_btn', type: 'submit', onclick: this.onSave.bind(this, config) }, m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', { id: config.uuid + '_delete_btn', type: 'button', onclick: this.onDelete.bind(this, config) }, m('i.fas.fa-trash-alt'))
        ]
      ]),
      m('.card-body', [
        m('.from-group.row', [
            m('.col-md', [
                // Name
                m('.input-group.mb-2', [
                  m('.input-group-prepend', m('span.input-group-text', 'Имя')),
                  m('input.form-control', {
                    type: 'text',
                    value: config.name,
                    oninput: m.withAttr('value', value => config.name = value)
                  }, '')
                ]),
            ]),
        ]),


        m('h5.card-title', 'Определение входа/выхода'),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.outer_zones, label: 'Внешние зоны' })),
        // // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.inner_zones, label: 'Внутренние зоны' })),

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m('.mb-4', m(StaffFilter, {
          props: this.props_.map(prop => prop.clone()),
          // props: this.propsClone_,
          dirs: this.dirs_,
          filter: index !== false ? this.configs_[index].staff_filter : this.newConfig_.staff_filter,
          on_error: this.onError.bind(this),
          // on_change: filter => config.staff_filter = filter
        })),
        m('.row', 
        index !== false ? m('.col-12', 
                m('.switch-field.w-100', [
                    m('.switch', [
                        m('input#radio-ttReport', {type : 'radio', checked: this.switchReport_ === 1}),
                        m('label',{for: 'radio-ttReport', onclick : () => {this.switchReport_ = 1}}, 'Отчет зонального контроля')
                    ]),
                    m('.switch', [
                        m('input#radio-disciplineReport', {type : 'radio', checked: this.switchReport_ === 2}),
                        m('label',{for: 'radio-disciplineReport', onclick : () => {this.switchReport_ = 2}}, 'Дисциплинарный отчет')
                    ])
                ])
            ) : ''
        ),
        m('.row',
        m('.col-12',
        index !== false ? [
              m('hr'),
              m('.form-group.row', [
                m('.col-md-3', 'Период отчета'),
                m('.col-md-3', [
                    // Date from
                    m('.input-group', [
                      m('.input-group-prepend', m('span.input-group-text', 'с')),
                      m(DateTimeInput, { date_time: config.from ? config.from : this.from_, input_mode: 'onlyDate', on_change: dt => {
                          this.from_ = dt
                          sessionStorage.setItem('report_from', this.from_.toMillis())
                      } })
                    ])
                ]),
                m('.col-md-3', [
                    m('.input-group', [
                        m('.input-group-prepend', m('span.input-group-text', 'по')),
                        m(DateTimeInput, { date_time: config.to ? config.to : this.to_, input_mode: 'onlyDate', on_change: dt => {
                            this.to_ = dt
                            sessionStorage.setItem('report_to', this.to_.toMillis())
                        } })
                    ])
                ]),
                m('.col-md-3', [
                    // Export config
                    m('.form-inline.mb-2', [
                      m('select.custom-select.w-100.mr-2.mb-1', {
                        value: config.period,
                        onchange: m.withAttr('value', value => {config.period = value; this.onChangePeriod(value, index)})
                      }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: config.period === period.id }, period.name))),
                    ]),
                ]),
            ]),
            this.switchReport_ == 2 ? m('.form-group.row', [
                m('.col-md-3', 'Начало и окончание рабочего дня'),
                m('.col-md-3', [
                    // startWork
                    m('.input-group', [
                      m('.input-group-prepend', m('span.input-group-text', 'с')),
                    //   m(DateTimeInput, { mode: 'time', date_time: this.work_start_time_, on_change: dt => {
                      m(DateTimeInput, { mode: 'time', date_time: DateTime.local().set({ hour: config.start_time.hour, minute: config.start_time.minute }),
                        on_change: dt => {
                            config.start_time = {hour: dt.hour, minute: dt.minute}
                            config.work_start_time = dt.hour + ':' + dt.minute}
                        }),
                    ])
                ]),
                m('.col-md-3', [
                    // endWork
                    m('.input-group', [
                      m('.input-group-prepend', m('span.input-group-text', 'по')),
                      m(DateTimeInput, { mode: 'time',  date_time: DateTime.local().set({hour: config.end_time.hour, minute: config.end_time.minute}),
                        on_change: dt => {
                            config.end_time = {hour: dt.hour, minute: dt.minute}
                            config.work_end_time = dt.hour + ':' + dt.minute} 
                        })
                    ])
                ]),
            ]) : '', //.row time
            m('.form-group.row',
                m('.col-12', [
                    this.switchReport_ != 2 ? m('button.btn.btn-primary', {onclick: () => {this.getReport(config, index)}}, 'Построить зональный отчет'
                        ) :  m('button.btn.btn-primary', {onclick: () => {this.getReport(config, index)}}, 'Построить дисциплинарный отчет')
                ])
            )
            ] : ''
          )
        )

      ]) // card-body
    ]) // form
  }

  defDayWeek(date) {
      return new Date(date).getDay() === 0 ? 6 : new Date(date).getDay() - 1
  }

  dayWeek(day) {
      switch (day) {
          case 1: day = 'понедельник'
              break;
          case 2: day = 'вторник'
              break;
          case 3: day = 'среда'
              break;
          case 4: day = 'четверг'
              break;
          case 5: day = 'пятница'
              break;
          case 6: day = 'суббота'
              break;
          case 7: day = 'воскресенье'
              break;
      }
      return m('.weekDay', day)
  }

  dayInfo(prop) {
      let block, index
      let nDay = prop.ts ? DateTime.fromMillis(prop.ts) : null
      let data = {}
      let interval = {}
      
      if (nDay !== null && this.timeReport.length > 0) {
          index = this.timeReport.findIndex(events => {
              let entrance, exit
              if (events.entrance) entrance = DateTime.fromMillis(events.entrance)
              if (events.exit) exit = DateTime.fromMillis(events.exit)
              if ((entrance && entrance.day == nDay.day && entrance.month == nDay.month) || (exit && exit.day == nDay.day && exit.month == nDay.month)) return true
              return false
          })
          
          if (index >= 0) {
              data.timeStart = this.timeReport[index].entrance ? this.timeReport[index].entrance : this.timeReport[index].exit
              data.timeFinish = this.timeReport[index].exit ? this.timeReport[index].exit : this.timeReport[index].entrance
              data.timeStart = DateTime.fromMillis(data.timeStart)
              data.timeFinish = DateTime.fromMillis(data.timeFinish)
              interval = {}
              interval.hh = Math.floor((data.timeFinish.ts - data.timeStart.ts) / 3600000)
              interval.mm = Math.ceil((data.timeFinish.ts - data.timeStart.ts) % 3600000 / 60000)
          }
      }
      if (prop.dayNum) {

          block = m('.day-info', {class: prop.sunday ? 'sunday': ''}, [
              prop.dayWeek ? prop.dayWeek : null,
              m('.day-info-center', [
                  m('span.day-num', (prop.dayNum)),
                  m('span.result-time', [
                      m('span.hh', interval.hh != undefined ? interval.hh > 0 ? interval.hh : '0' : ''),
                      m('span.mm', interval.mm != undefined ? interval.mm > 10 ? interval.mm : '0'+interval.mm : '')
                  ]),
              ]),
              m('.day-info-bottom', [
                  m('span', 
                      data.timeStart != undefined ? [
                          m('span.hh', data.timeStart.hour),
                          m('span.mm', data.timeStart.minute < 10 ? '0'+data.timeStart.minute : data.timeStart.minute)
                      ] : ''
                  ),
                  m('span', interval.mm != undefined ? '-' :  m.trust('&nbsp;')),
                  m('span',
                      data.timeFinish != undefined ? [
                          m('span.hh', data.timeFinish.hour),
                          m('span.mm', data.timeFinish.minute < 10 ? '0'+data.timeFinish.minute : data.timeFinish.minute)
                      ] : ''
                  )
              ])
          ])
      } else {
          block = m('.day-info.empty', {class: prop.sunday ? 'sunday': ''}, [
              prop.dayWeek ? prop.dayWeek : null,
          ])
      }
      return block
  }

  weekBlock(startDay, weekday) {
      let arrWeekDays = []
      let day = {}
      let d, firstDate, curDate
      
      if (!!startDay) {
        firstDate = DateTime.fromMillis(startDay)
        curDate = DateTime.fromMillis(startDay)
      }

      for (let i = 1; i <= 7; i++) {
        d = curDate ? curDate.weekday : i
        if (curDate && curDate.ts <= this.showTo_.ts && d === i && firstDate.month == curDate.month) {
            day = {
                ts : curDate.ts,
                month : curDate.month,
                dayNum : curDate.day,
            }
            curDate = curDate.plus({days: 1})
        } else {
            d = i
            day = {}
        }
        if (weekday) {
            day.dayWeek = this.dayWeek(d)
        }
        if (d == 7) {
            day.sunday = true
        }
        arrWeekDays.push(this.dayInfo(day))
      }
      return {
          lastDay : curDate ? curDate.ts : null,
          element : m('.week-block', arrWeekDays)
      }
  }
  
  monthBlock(curStart) {
      let mainDate = DateTime.fromMillis(curStart)
      let lastDate = DateTime.fromMillis(curStart)
      let arrWeeks = []
      let resultWeek
      let weekday = true

      let warningStop = 0

      while (mainDate.day <= lastDate.daysInMonth && mainDate.ts <= this.showTo_.ts && mainDate.month === lastDate.month && warningStop < 100) {
          if (warningStop > 1) {
              weekday = false
          }
          resultWeek = this.weekBlock(mainDate.ts, weekday, mainDate.daysInMonth)
          arrWeeks.push(resultWeek.element)
          mainDate = resultWeek.lastDay ? DateTime.fromMillis(resultWeek.lastDay) : mainDate
          
          warningStop += 1
      }
      
      if (arrWeeks.length == 1 || arrWeeks.length == 3 || arrWeeks.length == 5) {
          resultWeek = this.weekBlock(null, false, mainDate.daysInMonth)
          arrWeeks.push(resultWeek.element)
      }
      
      return {
          lastDay: mainDate.ts,
          element: arrWeeks
      }
  }

  disciplinReportTable() {
    let mRows = [], mRow
    let mainDate
    
    mRows = [
        m('.row', [
            m('.col.cell', 'Дата'),
            m('.col.cell.px100', 'Приход / Уход'),
            m('.col.cell', 'Сотрудник'),
            m('.col.cell', 'Подразделение'),
            m('.col.cell', 'Опаздание'),
            m('.col.cell', 'Уход раньше'),
            m('.col.cell', 'Отсутсвие'),
            m('.col.cell', 'Переработка'),
        ])
    ]
    let tempTimeStart, tempTimeEnd
    for (let numStaff = 0; numStaff < this.timeTracker_.staff.length; numStaff++) {
        let omission = 0, sumTime = 0, afterStart = 0, beforeEnd = 0

        mainDate = this.showFrom_.startOf('day')
        tempTimeStart = this.showFrom_.startOf('day').set({hour: this.work_start_time_.hour, minute: this.work_start_time_.minute})
        tempTimeEnd = this.showFrom_.startOf('day').set({hour: this.work_end_time_.hour, minute: this.work_end_time_.minute})
        this.timeReport = this.timeTracker_.staff[numStaff].timeReport
        
        while (this.showTo_.diff(mainDate, 'days').toObject().days >= 0 && sumTime < 40) {
            sumTime++
            let index = this.timeReport.findIndex(events => {
                let entrance, exit
                if (events.entrance) entrance = DateTime.fromMillis(events.entrance)
                if (events.exit) exit = DateTime.fromMillis(events.exit)
                if ((entrance && entrance.day == mainDate.day && entrance.month == mainDate.month) || (exit && exit.day == mainDate.day && exit.month == mainDate.month)) return true
                return false
            })
            if (index >= 0) {
                let locReport = this.timeReport[index]
                let locEntrance, locExit
                if (locReport.entrance === undefined && locReport.exit >= this.showFrom_.ts && locReport.exit <= this.showTo_.ts) {
                    console.log(locReport.exit)
                    locReport.entrance = locReport.exit
                }
                if (locReport.exit === undefined && locReport.entrance >= this.showFrom_.ts && locReport.entrance <= this.showTo_.ts) {
                    locReport.exit = locReport.entrance
                }
                locEntrance = DateTime.fromMillis(locReport.entrance)
                locExit = DateTime.fromMillis(locReport.exit)
                afterStart = (locEntrance.ts > tempTimeStart.ts) ? (afterStart + locEntrance.ts - tempTimeStart.ts) : afterStart
                beforeEnd = (locExit.ts < tempTimeEnd.ts) ? (beforeEnd + (tempTimeEnd.ts - locExit.ts)) : beforeEnd
            } else {
                omission++
            }
            
            mainDate = mainDate.plus({days: 1})
            tempTimeStart = tempTimeStart.plus({days: 1})
            tempTimeEnd = tempTimeEnd.plus({days: 1})
        }
        afterStart = this.milisecondsToTime(afterStart)
        beforeEnd = this.milisecondsToTime(beforeEnd)
        mRow = m('.row', [
            m('.col.cell', this.showFrom_.day+' - '+this.showTo_.day),
            m('.col.cell'),
            m('.col.cell', this.timeTracker_.staff[numStaff].name),
            m('.col.cell'),
            m('.col.cell', afterStart.hours + 'ч. ' + afterStart.minutes + 'м.'),
            m('.col.cell', beforeEnd.hours + 'ч. ' + beforeEnd.minutes + 'м.'),
            m('.col.cell', omission),
            m('.col.cell'),
        ])

        mRows.push(mRow)

    }

      return mRows
  }

  staffBlockConstruct() {
    let mainDate, resultMonth
    let months = [], staff_list = []
    let warningStop = 0
    for (let numStaff = 0; numStaff < this.timeTracker_.staff.length; numStaff++) {
        mainDate = this.showFrom_.ts
        this.timeReport = this.timeTracker_.staff[numStaff].timeReport
        
        while (mainDate < this.showTo_.ts) {
            if (mainDate) {
              resultMonth = this.monthBlock(mainDate)
              months.push(m('.month',[
                m('.month-grid', resultMonth.element),
                m('.statistic-col', DateTime.fromMillis(mainDate).monthLong)
              ]))
              mainDate = resultMonth.lastDay
            }
          warningStop += 1
        }
        staff_list.push(m('.tt-report-table', [
            m('.staff-col', this.timeTracker_.staff[numStaff].name),
            m('.calendar-grid', months),
        ]))
        months = []
        resultMonth = {}
    }
    
    
    return staff_list
  }
  
  view() {
    return m('tt_report', [
      m('#time_tracking_export_status'),
      m('.row.mb-3', [
          m('.col-auto', [
              m('a.btn.btn-outline-secondary.btn-carousel.d-flex', {
                      href: '#slider-config',
                      role: 'button',
                      'data-slide': 'prev',
                      onclick: () => {}
                  }, [
                  m('.carousel-control-prev-icon.align-self-center', {'aria-hidden': true})
              ])
          ]),
          m('.col', [
              m('#slider-config.carousel.slider[data-interval="false"]', {
                  'data-interval': false,
                  'data-ride': false
                },[
                    m('.carousel-inner', [
                    this.configs_.map((config, index) => m('.carousel-item', { key: config.uuid }, this.createConfigCard(config, index))),
                    m('.carousel-item.active', this.createConfigCard(this.newConfig_, false))
                    ])
              ])
          ]),
          m('.col-auto', [,
              m('a.btn.btn-outline-secondary.btn-carousel.d-flex', {
                  href: '#slider-config',
                  role: 'button',
                  'data-slide': 'next'
              }, [
                  m('.carousel-control-next-icon.align-self-center', {'aria-hidden': true})
              ])
          ])
      ]),
      this.switchReport_ == 2 ? m('.table-grid', this.disciplinReportTable()) : this.staffBlockConstruct(),
      
      // m('.row', [
      //   this.configs_.map(config => m('.col-lg-6.mb-4', { key: config.uuid }, this.createConfigCard(config))),
      //   m('.col-lg-6', this.createConfigCard(this.newConfig_))
      // ])
    ]) // tt_report
  }
}
