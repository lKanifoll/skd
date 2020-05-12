'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import DropdownInputSearch from '../dropdown-input-search'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AuthService from '../../services/auth'
import TtReportConfigModel from '../../models/tt-report-config'
// ===???===
import Util from '../../util'

export default class TtReport {
    constructor() {
        this.btnApply = false
        this.props_ = []
        this.dirs_ = []
        this.terras_ = []
        this.configs_ = []
        this.newConfig_ = new TtReportConfigModel()

        this.from_ = DateTime.local().startOf('day')
        this.to_ = DateTime.local().endOf('day')
        this.timeTracker =
            {  
                staff: '',
                timeInterval: {start: 1585688400000, finish: 1589954400153},
                timeReport: [
                    {start: 1585720800000, finish: 1585749600000},
                    {start: 1585808200000, finish: 1585836000000},
                    {start: 1585893600000, finish: 1585922400000},
                    {start: null, finish: null},
                    {start: null, finish: null},
                    {start: 1586154800000, finish: 1586183600000},
                    {start: 1586238200000, finish: 1586271000000},
                    {start: 1586325600000, finish: 1586344400000},
                    {start: 1586411000000, finish: 1586440800000},
                    {start: 1586498400000, finish: 1586527200000},
                    {start: null, finish: null},
                    {start: null, finish: null},
                    {start: 1586757600000, finish: 1586786400000},
                    {start: 1586844000000, finish: 1586872800000},
                    {start: 1586931400000, finish: 1586959200000},
                    {start: 1587016800000, finish: 1587047600000},
                    {start: 1587103200000, finish: 1587132000000},
                    {start: null, finish: null},
                    {start: null, finish: null},
                    {start: 1587362400000, finish: 1587391200000},
                    {start: 1587448800000, finish: 1587477600000},
                    {start: 1587535200000, finish: 1587564000000},
                    {start: 1587621600000, finish: 1587650400000},
                    {start: 1587708000000, finish: 1587736800000},
                    {start: null, finish: null},
                    {start: null, finish: null},
                    {start: 1587967200000, finish: 1587996000000},
                    {start: 1588053600000, finish: 1588082400000},
                    {start: 1588140000000, finish: 1588168800000},
                    {start: 1588226400000, finish: 1588255200000},
                ]
            }
        this.timeReport = this.timeTracker.timeReport
    }
    // 28800000
    // 86400000
    oninit() {
        StaffPropertyModel.loadAll()
          .then(props => {
            this.props_ = props.filter(prop => prop.type === 'directory_entry')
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
            return TtReportConfigModel.loadAll()
          })
          .then(configs => {
            this.configs_ = configs
            console.log(this.configs_)
          })
          .catch(this.onError.bind(this))
        
        
        const from = sessionStorage.getItem('report_from')
        if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
        const to = sessionStorage.getItem('report_to')
        if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }
    }

    onError(err, dsc) {
      dsc = dsc || 'Ошибка при загрузке данных'
      if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_export' }) }
      this.status_.error = `${dsc}: ${err.message}`
    }

    oncreate() {
        if (!AuthService.token) { return m.route.set('/login', { redirect: '/reports' }) }
    }

    onUpdate() {
        if (this.btnApply) {

        }
    }
    
    countEvents() {
        // AccessEventModel.count(this.from_.toJSDate(), this.to_.toJSDate())
        //   .then(count => { this.eventsCount_ = count })
        //   .catch(this.onError.bind(this))
      }
    
    onDaily() {
        this.from_ = DateTime.local().startOf('day')
        this.to_ = DateTime.local().endOf('day')
        this.countEvents()
    }

    onWeekly() {
        this.from_ = DateTime.local().startOf('week')
        this.to_ = DateTime.local().endOf('day')
        this.countEvents()
    }

    onMonthly() {
        this.from_ = DateTime.local().startOf('month')
        this.to_ = DateTime.local().endOf('day')
        this.countEvents()
    }

  getReport() {
    console.log('===start getReport===')
    let data_ = {
        from : this.from_.ts,
        to : this.to_.ts,
        format : 'JSON'
    }
    new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/tt_export/'+this.configs_[0].data_.uuid,
        data: data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
    //   .then(() => resolve())
      .then(() => {
          resolve(() => {
            console.log('1')
          })
      })
      .catch(err => reject(err))
    })
  }
    
  EnterAreaDropdownFilter(prop) {
    return m(DropdownInputSearch, {
    //   val_cell: prop.val_cell || '',
      title_cell: 'title',
      optionsList: [
          'За забором',
          'Двор',
          'Холл 1й этаж',
          'Холл 2й этаж',
      ],
      current_value: [],
      search_value: [],
      func_mode_: 'searchInput, multiselect',
      input_label_: 'Зона входа',
      on_input_cb: value => {
        this[prop.search_value] = value
        if(prop.funcSearch && this[prop.search_value]) {
          this[prop.funcSearch]()
        }
      },
      on_input_cb_2: value => {
        this[prop.filterName] = value
      },
      accept_new_values: true
    })
  }
    
  ExitAreaDropdownFilter(prop) {
    return m(DropdownInputSearch, {
    //   val_cell: prop.val_cell || '',
      title_cell: 'title',
      optionsList: [
          'За забором',
          'Двор',
          'Холл 1й этаж',
          'Холл 2й этаж',
          'Парковка',
      ],
      current_value: [],
      search_value: [],
      func_mode_: 'searchInput, multiselect',
      input_label_: 'Зона входа',
      on_input_cb: value => {
        this[prop.search_value] = value
        if(prop.funcSearch && this[prop.search_value]) {
          this[prop.funcSearch]()
        }
      },
      on_input_cb_2: value => {
        this[prop.filterName] = value
      },
      accept_new_values: true
    })
  }


    createConfigCard(config) {
        const terras = this.terras_.slice(0).filter(terra => !config.inner_zones.find(item => item === terra) && !config.outer_zones.find(item => item === terra))

        return m('.card.shadow.mb-3', [
            m('.card-header', m('h4','Настройка отчета')),
            m('.card-body', [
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
                        m('button.btn.btn-primary.mr-2', {onclick: e => { e.preventDefault(); this.onDaily() } }, 'за день'),
                        m('button.btn.btn-primary.mr-2', {onclick: e => { e.preventDefault(); this.onWeekly() } }, 'за неделю'),
                        m('button.btn.btn-primary.mr-2', {onclick: e => { e.preventDefault(); this.onMonthly() } }, 'за месяц'),
                    ])
                ]), //.row time
                m('.row', m('.col', m('h5.card-title', 'Определение входа/выхода'))),
                m('.form-group.row', [
                    m('.col-md mb-3', [
                        m(ZonesSelect, { items: terras, selected_items: config.outer_zones, label: 'Внешние зоны' })
                        // this.EnterAreaDropdownFilter()
                    ]),
                    m('.col-md mb-3', [
                        m(ZonesSelect, { items: terras, selected_items: config.inner_zones, label: 'Внутрение зоны' })
                        // this.ExitAreaDropdownFilter()
                    ])
                ]), //.row point
                m('.form-group.row', m('.col', m(StaffFilter, {
                    props: this.props_.map(prop => prop.clone()),
                    dirs: this.dirs_,
                    filter: config.staff_filter,
                    on_error: this.onError.bind(this),
                    on_change: filter => config.staff_filter = filter
                  }))
                ),
                m('.form-group.row', [
                    m('.col-md', [
                        // m('.input-group', [
                        //     m('.input-group-prepend', m('button.btn.btn-outline-success', m('span.fas.fa-plus'))),
                        //     m('select.custom-select', [
                        //         m('option', 'Отдел'),
                        //         m('option', 'Сотрудник')
                        //     ]),
                        //     m('select.custom-select')
                        // ])
                    ])
                ]), //.row staff
                m('.form-group.row', [
                    m('.col-md', 
                        m('button.btn.btn-primary', {type: 'button', onclick: e => { e.preventDefault(); this.getReport()}}, 'Применить')
                    )
                ])
            ])
        ])
    }

    defDayWeek(date) {
        return new Date(date).getDay() === 0 ? 6 : new Date(date).getDay() - 1
    }

    dayWeek(day) {
        switch (day) {
            case 0: day = 'понедельник'
                break;
            case 1: day = 'вторник'
                break;
            case 2: day = 'среда'
                break;
            case 3: day = 'четверг'
                break;
            case 4: day = 'пятница'
                break;
            case 5: day = 'суббота'
                break;
            case 6: day = 'воскресенье'
                break;
        }
        return m('.weekDay', day)
    }

    dayInfo(prop) {
        let block
        let data = {}
        let interval = {}

        // console.log('==='+prop.dayNum+'===')
        // if (this.timeReport.length > 0) {
        //     console.log('==>'+new Date(this.timeReport[0].start).getDate()+'<==')
        // }
        if (this.timeReport.length > 0 && (this.timeReport[0].start == null || this.timeReport[0].finish == null)) {
            this.timeReport.shift()
        }
        if (this.timeReport.length > 0 && prop.dayNum == new Date(this.timeReport[0].start).getDate()) {
            
            data.timeStart = new Date(this.timeReport[0].start)
            data.timeFinish = new Date(this.timeReport[0].finish)
            interval = {}
            interval.hh = Math.floor((data.timeFinish - data.timeStart) / 3600000)
            interval.mm = Math.ceil((data.timeFinish - data.timeStart) % 3600000 / 60000)
            this.timeReport.shift()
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
                            m('span.hh', data.timeStart.getHours()),
                            m('span.mm', data.timeStart.getMinutes() < 10 ? '0'+data.timeStart.getMinutes() : data.timeStart.getMinutes())
                        ] : ''
                    ),
                    m('span', interval.mm != undefined ? '-' :  m.trust('&nbsp;')),
                    m('span',
                        data.timeFinish != undefined ? [
                            m('span.hh', data.timeFinish.getHours()),
                            m('span.mm', data.timeFinish.getMinutes() < 10 ? '0'+data.timeFinish.getMinutes() : data.timeFinish.getMinutes())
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
        let curDay = startDay
        let curMounth = curDay !== null ? new Date(curDay).getMonth() : null

        for (let i = 0; i <= 6; i++) {
            d = this.defDayWeek(curDay)
            if (curDay !==null && curDay <= this.to_.ts && d === i && curMounth == new Date(curDay).getMonth()) {
                day = {
                    month : new Date(curDay).getMonth(),
                    dayNum : new Date(curDay).getDate(),
                }
                // arrWeekDays.push(this.dayInfo(day))
                curDay += 86400000
            } else {
                d = i
                day = {
                    // month : new Date(curDay).getMonth()
                }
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
            lastDay : curDay,
            element : m('.week-block', arrWeekDays)
        }
    }
    
    monthBlock(curStart) {
        // let mainDate = 1585688400000
        let mainDate = curStart
        let arrWeeks = []
        let resultWeek

        let y = new Date(mainDate).getFullYear()
        let m = new Date(mainDate).getMonth() + 1
        let firstDay = new Date(mainDate).getDate()
        let weekday = true
        let lastDay = new Date(y, m, 0)

        let warningStop = 0

        
        // while (new Date(mainDate).getDate() <= lastDay.getDate() && mainDate <= this.timeTracker.timeInterval.finish && new Date(mainDate).getMonth() === lastDay.getMonth() && warningStop < 100) {
        while (new Date(mainDate).getDate() <= lastDay.getDate() && mainDate <= this.to_.ts && new Date(mainDate).getMonth() === lastDay.getMonth() && warningStop < 100) {
            if (warningStop > 1) {
                weekday = false
            }
            resultWeek = this.weekBlock(mainDate, weekday, lastDay.getDate())
            arrWeeks.push(resultWeek.element)
            mainDate = resultWeek.lastDay
            // curDay -= 86400000
            
            warningStop += 1
        }
        
        // if (arrWeeks.length < 6) {
        //     for (let i=0; i<(6 - arrWeeks.length); i++) {
        //         resultWeek = this.weekBlock(null, false, lastDay.getDate())
        //         arrWeeks.push(resultWeek.element)
        //     }
        // }
        
        return {
            lastDay: mainDate,
            element: arrWeeks
        }
    }

    staffBlocConstruct() {
        // let mainDate = this.timeTracker.timeInterval.start
        let mainDate = this.from_.ts
        let resultMonth
        let months = []

        let alarm = 10

        // console.log('===test===')
        
        // while (mainDate < this.timeTracker.timeInterval.finish && alarm > 0) {
        while (mainDate < this.to_.ts && alarm > 0) {
            resultMonth = this.monthBlock(mainDate)
            months.push(m('.month',[
                m('.month-grid', resultMonth.element),
                m('.statistic-col', 'Апрель')
            ]))
            mainDate = resultMonth.lastDay
            
            alarm--
        }
        
        return m('.tt-report-table', [
            m('.staff-col', 'Семенов Архип Петрович'),
            m('.calendar-grid', months),
        ])
    }
    // https://172.16.29.57:5000/api/v1/tt_export/0df07440-9143-11ea-aecf-fbf125615c3c

    testFunc() {
        let data = {}

        return new Promise((resolve, reject) => {
            m.request({
                method: 'POST',
                url: '/api/v1/tt_export/' + '0df07440-9143-11ea-aecf-fbf125615c3c',
                data: data_,
                headers: { 'Authorization': `Bearer ${AuthService.token}` },
                extract: Util.extractor
            })
            .then(() => resolve())
            .catch(err => reject(err))
            })
    }
    
    view() {
        // console.log(this.from_.ts)
        // console.log(this.to_.ts)
        this.timeReport = this.timeTracker.timeReport.slice()
        
        return m('tt_report', [
            this.createConfigCard(this.newConfig_),
            this.staffBlocConstruct()
        ])
    }
}