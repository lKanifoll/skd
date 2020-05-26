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
        this.noSelectTerras_ = []
        this.configs_ = []
        this.newConfig_ = new TtReportConfigModel()

        this.from_ = DateTime.local().startOf('day')
        this.to_ = DateTime.local().endOf('day')
        this.timeTracker_ = {
            timeInterval: {start: 1585688400000, finish: 1589954400153},
            staff: [
                // {
                //     uuid: '',
                //     name: '',
                //     timeReport: []
                // }
            ]
        }
        this.timeReport = []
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
        .then(() =>{
            this.noSelectTerras_ = this.terras_.filter(terra => !this.newConfig_.inner_zones.find(item => item === terra) && !this.newConfig_.outer_zones.find(item => item === terra))
        })  
        .catch(this.onError.bind(this))
        
        
        const from = sessionStorage.getItem('report_from')
        if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
        const to = sessionStorage.getItem('report_to')
        if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }

    }

    onError(err, dsc) {
      dsc = dsc || 'Ошибка при загрузке данных'
      if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_report' }) }
      this.status_.error = `${dsc}: ${err.message}`
    }

    oncreate() {
        if (!AuthService.token) { return m.route.set('/login', { redirect: '/reports/tt_report' }) }
    }

    // onUpdate() {
    //     if (this.btnApply) {

    //     }
    // }
    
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
        extract: (xhr) => {console.log(xhr.responseText.split('\n')); return xhr.responseText.split('\n').map(str => {if (str) return JSON.parse(str)})}
      })
      .then(result => {
          console.log(this.from_);
          console.log(DateTime.fromFormat(this.from_.year + "-" + this.from_.month + "-" + this.from_.day, "yyyy-M-dd"));
          result.pop();
          result = result.reverse();
          result.forEach(event => this.buildTreeReport(event));
        })
      .catch(err => reject(err))
    })
  }

  formatDate(date_string) {
      console.log(date_string)
      console.log(DateTime.fromFormat(date_string, "dd.MM.yyyy HH:mm:ss").ts)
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
        console.log(newStaff)
        this.timeTracker_.staff.push(newStaff)
    }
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
                        m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.outer_zones, label: 'Внешние зоны', on_select_input: ()=>{
                          this.noSelectTerras_ = this.terras_.filter(terra => !config.inner_zones.find(item => item === terra) && !config.outer_zones.find(item => item === terra))
                        } })
                        // this.EnterAreaDropdownFilter()
                    ]),
                    m('.col-md mb-3', [
                        m(ZonesSelect, { items: this.noSelectTerras_, selected_items: config.inner_zones, label: 'Внутрение зоны', on_select_input: ()=>{
                          this.noSelectTerras_ = this.terras_.filter(terra => !config.inner_zones.find(item => item === terra) && !config.outer_zones.find(item => item === terra))
                        } })
                        // this.ExitAreaDropdownFilter()
                    ])
                ]), //.row point
                m('.form-group.row',
                    // m('.col', m(StaffFilter, {
                    //     props: this.props_.map(prop => prop.clone()),
                    //     dirs: this.dirs_,
                    //     filter: config.staff_filter,
                    //     on_error: this.onError.bind(this),
                    //     on_change: filter => config.staff_filter = filter
                    // }))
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

        console.log('===start build month===')
        console.log(this.timeTracker_.staff)
        for (let numStaff = 0; numStaff < this.timeTracker_.staff.length; numStaff++) {
            mainDate = this.from_.ts
            
            console.log(mainDate)
            this.timeReport = this.timeTracker_.staff[numStaff].timeReport
            
            console.log(this.timeReport)
            
            while (mainDate < this.to_.ts) {
                console.log('===start while===')
                console.log(this.timeReport)
                resultMonth = this.monthBlock(mainDate)
                months.push(m('.month',[
                    m('.month-grid', resultMonth.element),
                    m('.statistic-col', DateTime.fromMillis(mainDate).monthLong)
                ]))
                mainDate = resultMonth.lastDay
                console.log('===end while===')
            }
            console.log(months)
            staff_list.push(m('.tt-report-table', [
                m('.staff-col', this.timeTracker_.staff[numStaff].name),
                m('.calendar-grid', months),
            ]))
            months = []
            resultMonth = {}
        }
        console.log('===end build month===')
        
        
        return staff_list
    }
    // https://172.16.29.57:5000/api/v1/tt_export/0df07440-9143-11ea-aecf-fbf125615c3c
    
    view() {
        // console.log(this.from_.ts)
        // console.log(this.to_.ts)
        // this.timeReport = this.timeTracker.timeReport.slice()
        
        return m('tt_report', [
            m('.card', [
                m('.card-header'),
                m('.card-body',[
                    m('.row', [
                        m('.col-auto', [
                            m('a.btn.btn-secondary.carousel-control-prev', {
                                    href: '#slider-config',
                                    role: 'button',
                                    'data-slide': 'prev'
                                }, [
                                m('.carousel-control-prev-icon', {'aria-hidden': true})
                            ])
                        ]),
                        m('.col', [
                            m('#slider-config.carousel.slider', {'data-ride': 'carousel'},[
                                m('.carousel-inner', [
                                    m('.carousel-item.active', '1111111111111111111111111111111111111111111111111111111111111111111 1111111111111111111111111111111111111111111 1111111111111111111111111111111111111111111111111111111111111111111 1111111111111111111111111111111111111111111'),
                                    m('.carousel-item', '2'),
                                    m('.carousel-item', '3'),
                                    m('.carousel-item', '4'),
                                    m('.carousel-item', '5'),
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
                    ])
                ])
            ]),
            this.createConfigCard(this.newConfig_),
            this.staffBlockConstruct()
        ])
    }
}