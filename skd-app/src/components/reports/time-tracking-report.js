'use strict'
import m from 'mithril'

export default class TtReport {
    constructor() {

    }

    filterBlockConstruct() {
        return m('.card.shadow.mb-3', [
            m('.card-header', m('h4','Настройка отчета')),
            m('.card-body', [
                m('.form-group.row', [
                    m('.col-md-4', [
                        m('.input-group', [
                            m('.input-group-prepend', m('span.input-group-text', 'с')),
                            m('input.form-control')
                        ])
                    ]),
                    m('.col-md-4', [
                        m('.input-group', [
                            m('.input-group-prepend', m('span.input-group-text', 'по')),
                            m('input.form-control')
                        ])
                    ])
                ]), //.row time
                m('.form-group.row', [
                    m('.col-md mb-3', [
                        m('label', 'Enter point'),
                        m('.input-group', [
                            m('.input-group-prepend', m('button.btn.btn-outline-success', m('span.fas.fa-plus'))),
                            m('select.custom-select')
                        ])
                    ]),
                    m('.col-md mb-3', [
                        m('label', 'Exit point'),
                        m('.input-group', [
                            m('.input-group-prepend', m('button.btn.btn-outline-success', m('span.fas.fa-plus'))),
                            m('select.custom-select')
                        ])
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