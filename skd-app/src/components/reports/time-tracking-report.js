'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import DropdownInputSearch from '../dropdown-input-search'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffFilter from './staff-filter'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'

export default class TtReport {
    constructor() {

    }
    oninit() {
      this.stop_ = false
      const from = m.route.param('from')
      const to = m.route.param('to')
      if (from) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
      if (to) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }
      this.countEvents()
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


    filterBlockConstruct() {
        return m('.card.shadow.mb-3', [
            m('.card-header', m('h4','Настройка отчета')),
            m('.card-body', [
                m('.form-group.row', [
                    m('.col-md-4', [
                        m('.input-group', [
                            m('.input-group-prepend', m('span.input-group-text', 'с')),
                            m(DateTimeInput, { date_time: this.from_, on_change: dt => { this.from_ = dt; this.countEvents() } })
                        ])
                    ]),
                    m('.col-md-4', [
                        m('.input-group', [
                            m('.input-group-prepend', m('span.input-group-text', 'по')),
                            m(DateTimeInput, { date_time: this.to_, on_change: dt => { this.to_ = dt; this.countEvents() } })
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
                        this.EnterAreaDropdownFilter()
                    ]),
                    m('.col-md mb-3', [
                        this.ExitAreaDropdownFilter()
                    ])
                ]), //.row point
                m('.form-group.row', [
                    m('.col-md', [
                        m('.input-group', [
                            m('.input-group-prepend', m('button.btn.btn-outline-success', m('span.fas.fa-plus'))),
                            m('select.custom-select', [
                                m('option', 'Отдел'),
                                m('option', 'Сотрудник')
                            ]),
                            m('select.custom-select')
                        ])
                    ])
                ]) //.row staff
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
        if (prop.dayNum) {
            block = m('.day-info', {class: prop.sunday ? 'sunday': ''}, [
                prop.dayWeek ? prop.dayWeek : null,
                m('.day-info-center', [
                    m('span.day-num', (prop.dayNum)),
                    m('span.result-time', [
                        m('span.hh', '9'),
                        m('span.mm', '00')
                    ]),
                ]),
                m('.day-info-bottom', [
                    m('span', [
                        m('span.hh', '10'),
                        m('span.mm', '01')
                    ]),
                    m('span', '-'),
                    m('span', [
                        m('span.hh', '19'),
                        m('span.mm', '01')
                    ])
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
            if (curDay !==null && d === i && curMounth == new Date(curDay).getMonth()) {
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
    
    monthBlock() {
        let mainDate = 1585688400000
        let arrWeeks = []
        let resultWeek

        let y = new Date(mainDate).getFullYear()
        let m = new Date(mainDate).getMonth() + 1
        let firstDay = new Date(mainDate).getDate()
        let weekday = true;
        let lastDay = new Date(y, m, 0)

        let warningStop = 0

        
        while (new Date(mainDate).getDate() <= lastDay.getDate() && new Date(mainDate).getMonth() === lastDay.getMonth() && warningStop < 100) {
            
            if (warningStop > 1) {
                weekday = false
            }
            resultWeek = this.weekBlock(mainDate, weekday, lastDay.getDate())
            arrWeeks.push(resultWeek.element)
            mainDate = resultWeek.lastDay
            // curDay -= 86400000
            
            warningStop += 1
        }
        
        if (arrWeeks.length < 6) {
            for (let i=0; i<(6 - arrWeeks.length); i++) {
                resultWeek = this.weekBlock(null, false, lastDay.getDate())
                arrWeeks.push(resultWeek.element)
            }
        }
        
        return arrWeeks
    }

    staffBlocConstruct() {
        return m('.tt-report-table', [
            m('.staff-col', 'Семенов Архип Петрович'),
            m('.calendar-grid', this.monthBlock()),
            m('.statistic-col', 'Апрель')
        ])
    }

    view() {
        return m('tt_report', [
            this.filterBlockConstruct(),
            this.staffBlocConstruct()
        ])
    }
}