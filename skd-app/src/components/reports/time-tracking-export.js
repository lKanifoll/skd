'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import TtExportConfigModel from '../../models/tt-export-config'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AuthService from '../../services/auth'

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
    this.newConfig_ = new TtExportConfigModel()

    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.timeTracker_ = {
        timeInterval: {},
        staff: []
    }
    this.timeReport = []
    
    this.status_ = new Status()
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
      .then(() =>{
          this.noSelectTerras_ = this.terras_.filter(terra => !this.newConfig_.inner_zones.find(item => item === terra) && !this.newConfig_.outer_zones.find(item => item === terra))
      })  
      .catch(this.onError.bind(this))
      console.log(this.props_)
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных'
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_export' }) }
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
  
  getReport(index) {
    console.log('===start getReport===')
    let data_ = {
        from : this.from_.ts,
        to : this.to_.ts,
        format : 'JSON'
    }
    new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/tt_export/'+this.configs_[index].data_.uuid,
        data: data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: (xhr) => {console.log(xhr.responseText.split('\n')); return xhr.responseText.split('\n').map(str => {if (str) return JSON.parse(str)})}
      })
      .then(result => {
          // console.log(this.from_);
          // console.log(DateTime.fromFormat(this.from_.year + "-" + this.from_.month + "-" + this.from_.day, "yyyy-M-dd"));
          result.pop();
          result = result.reverse();
          result.forEach(event => this.buildTreeReport(event));
          console.log(this.timeTracker_);
        })
      .catch(err => reject(err))
    })
  }

  buildTreeReport(event) {
    // console.log('===start buildTreeReport===')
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
        console.log(newStaff)
        this.timeTracker_.staff.push(newStaff)
    }
    // console.log('===end buildTreeReport===')
  }

  createConfigCard(config, index) {
    // const terras = this.terras_.slice(0).filter(terra => !config.inner_zones.find(item => item === terra) && !config.outer_zones.find(item => item === terra))
    // const isNew = config.uuid === this.newConfig_.uuid

    return m('form.card.shadow', [
      m('.card-header.d-flex.align-items-center',[
        m('h4.flex-grow-1', PERIODS.find(period => period.id === config.period).name),
        index === false ? [
          m('button.btn.btn-outline-success', { id: config.uuid + '_create_btn', type: 'submit', onclick: this.onCreateNew.bind(this) }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { id: config.uuid + '_save_btn', type: 'submit', onclick: this.onSave.bind(this, config) }, m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', { id: config.uuid + '_delete_btn', type: 'button', onclick: this.onDelete.bind(this, config) }, m('i.fas.fa-trash-alt'))
        ]
      ]),
      m('.card-body', [
        // Export config
        m('.form-inline.mb-2', [
          m('select.custom-select.mr-2.mb-1', {
            value: config.period,
            onchange: m.withAttr('value', value => config.period = value)
          }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: config.period === period.id }, period.name))),

          m('select.custom-select.mr-2.mb-1', {
            value: config.format,
            onchange: m.withAttr('value', value => config.format = value)
          }, [
            m('option', { selected: config.format === 'CSV', value: 'CSV' }, 'Формат CSV'),
            m('option', { selected: config.format === 'JSON', value: 'JSON' }, 'Формат JSON')
          ]),

          config.format === 'CSV' ?
            // Delimeter
            m('select.custom-select.mr-2.mb-1', {
              value: config.delimeter_,
              oninput: m.withAttr('value', value => config.delimeter = value)
            }, [
              m('option', { value: ';', selected: config.delimeter === ';' }, 'Разделитель ";"'),
              m('option', { value: ',', selected: config.delimeter === ',' }, 'Разделитель ","'),
              m('option', { value: '\t', selected: config.delimeter === '\t' }, 'Разделитель табуляция'),
            ]) : null,
        ]),

        m('h5.card-title', 'Определение входа/выхода'),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.outer_zones, label: 'Внешние зоны' })),
        // // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.inner_zones, label: 'Внутренние зоны' })),

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m('.mb-4', m(StaffFilter, {
          // props: this.props_.map(prop => prop.clone()),
          props: this.propsClone_,
          dirs: this.dirs_,
          filter: index !== false ? this.configs_[index].staff_filter : this.newConfig_.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => this.configs_[index].staff_filter = filter
        })),

        m('.input-group.flex-grow-1.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Ссылка API')),
          m('input.form-control', { value: window.location.protocol + '//' + window.location.host + '/api/v1/tt_export/' + config.uuid, readonly: true })
        ]),

        m('.row',
        m('.col-12',
        index !== false ? [
              m('hr'),
              m('.form-group.row', [
                m('.col-md-4', [
                    // Date from
                    m('.input-group', [
                      m('.input-group-prepend', m('span.input-group-text', 'с')),
                      m(DateTimeInput, { date_time: this.from_, on_change: dt => {
                          this.from_ = dt
                          sessionStorage.setItem('report_from', this.from_.toMillis())
                      } })
                    ])
                ]),
                m('.col-md-4', [
                    m('.input-group', [
                        m('.input-group-prepend', m('span.input-group-text', 'по')),
                        m(DateTimeInput, { date_time: this.to_, on_change: dt => {
                            this.to_ = dt
                            sessionStorage.setItem('report_to', this.to_.toMillis())
                        } })
                    ])
                ]),
                m('.col-md-4', [,
                    m('button.btn.btn-outline-primary.mr-2', {onclick: e => { e.preventDefault(); this.onDaily() } }, 'за день'),
                    m('button.btn.btn-outline-primary.mr-2', {onclick: e => { e.preventDefault(); this.onWeekly() } }, 'за неделю'),
                    m('button.btn.btn-outline-primary.mr-2', {onclick: e => { e.preventDefault(); this.onMonthly() } }, 'за месяц'),
                ])
            ]), //.row time
              m('button.btn.btn-primary', {onclick: this.getReport.bind(this, index)}, 'Сохранить и посмотреть')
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
      let d
      // console.log(startDay)
      let firstDate = DateTime.fromMillis(startDay)
      let curDate = DateTime.fromMillis(startDay)

      for (let i = 1; i <= 7; i++) {
          d = curDate.weekday
          if (curDate && curDate.ts <= this.to_.ts && d === i && firstDate.month == curDate.month) {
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
          if (d == 6) {
              day.sunday = true
          }
          arrWeekDays.push(this.dayInfo(day))
      }
      return {
          lastDay : curDate.ts,
          element : m('.week-block', arrWeekDays)
      }
  }
  
  monthBlock(curStart) {
      // let mainDate = 1585688400000
      let settingDate = DateTime.fromMillis(curStart)
      let mainDate = DateTime.fromFormat(settingDate.year + "." + settingDate.month + "." + settingDate.day, "yyyy.M.d")
      let lastDate = DateTime.fromFormat(settingDate.year + "." + settingDate.month + "." + settingDate.day, "yyyy.M.d")
      let arrWeeks = []
      let resultWeek
      let weekday = true

      let warningStop = 0

      while (mainDate.day <= lastDate.daysInMonth && mainDate.ts <= this.to_.ts && mainDate.month === lastDate.month && warningStop < 100) {
          if (warningStop > 1) {
              weekday = false
          }
          // console.log(mainDate.ts)
          // console.log(mainDate.day)
          resultWeek = this.weekBlock(mainDate.ts, weekday, mainDate.daysInMonth)
          arrWeeks.push(resultWeek.element)
          mainDate = DateTime.fromMillis(resultWeek.lastDay)
          // curDay -= 86400000
          
          warningStop += 1
      }
      
      if (arrWeeks.length == 1 || arrWeeks.length == 3 || arrWeeks.length == 5) {
          resultWeek = this.weekBlock(null, false, mainDate.daysInMonth)
          arrWeeks.push(resultWeek.element)
      }
      
      return {
          lastDay: mainDate,
          element: arrWeeks
      }
  }

  staffBlockConstruct() {
    let mainDate, resultMonth
    let months = [], staff_list = []

    // console.log('===start build month===')
    // console.log(this.timeTracker_.staff)
    for (let numStaff = 0; numStaff < this.timeTracker_.staff.length; numStaff++) {
        mainDate = this.from_.ts
        
        // console.log(mainDate)
        this.timeReport = this.timeTracker_.staff[numStaff].timeReport
        
        // console.log(this.timeReport)
        
        while (mainDate < this.to_.ts) {
            // console.log('===start while===')
            console.log(mainDate)
            if (mainDate) {
              resultMonth = this.monthBlock(mainDate)
              months.push(m('.month',[
                m('.month-grid', resultMonth.element),
                m('.statistic-col', DateTime.fromMillis(mainDate).monthLong)
              ]))
              mainDate = resultMonth.lastDay
            }
            console.log(mainDate)
            // console.log('===end while===')
        }
        // console.log(months)
        staff_list.push(m('.tt-report-table', [
            m('.staff-col', this.timeTracker_.staff[numStaff].name),
            m('.calendar-grid', months),
        ]))
        months = []
        resultMonth = {}
    }
    // console.log('===end build month===')
    
    
    return staff_list
  }
  
  view() {
    console.log('===start view===')
    return m('tt_export', [
      m('#time_tracking_export_status'),
      m('.row', [
          m('.col-auto', [
              m('a.btn.btn-secondary.carousel-control-prev', {
                      href: '#slider-config',
                      role: 'button',
                      'data-slide': 'prev',
                      // onclick: this.slideConfigPrev()
                  }, [
                  m('.carousel-control-prev-icon', {'aria-hidden': true})
              ])
          ]),
          m('.col', [
              m('#slider-config.carousel.slider', {'data-ride': 'false'},[
                m('.carousel-inner', [
                  this.configs_.map((config, index) => m('.carousel-item', { key: config.uuid }, this.createConfigCard(config, index))),
                  m('.carousel-item.active', this.createConfigCard(this.newConfig_, false))
                  ])
              ])
          ]),
          m('.col-auto', [,
              m('a.btn.btn-secondary.carousel-control-next', {
                  href: '#slider-config',
                  role: 'button',
                  'data-slide': 'next'
              }, [
                  m('.carousel-control-next-icon', {'aria-hidden': true})
              ])
          ])
      ]),
      this.staffBlockConstruct()
      // m('.row', [
      //   this.configs_.map(config => m('.col-lg-6.mb-4', { key: config.uuid }, this.createConfigCard(config))),
      //   m('.col-lg-6', this.createConfigCard(this.newConfig_))
      // ])
    ]) // tt_export
  }
}
