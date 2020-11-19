'use strict'
import m from 'mithril'
import { Duration } from 'luxon'

export default class DurationInput {
  constructor() {
    this.duration_ = Duration.fromObject({ hours: 1 })
    this.minDuration_ = Duration.fromObject({ minutes: 10 })
    this.invalid_ = false
    this.onChange_ = () => {}
  }

  oninit(vnode) {
    this.minDuration_ = vnode.attrs.minDuration || Duration.fromObject({ minutes: 10 })
    this.duration_ = vnode.attrs.duration || Duration.fromObject({ hours: 1 })
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  onInc(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.checkChange(this.duration_.plus(param), true)
    this.onChange_(this.duration_)
  }

  onDec(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.checkChange(this.duration_.minus(param), false)
    this.onChange_(this.duration_)
  }

  checkChange(changeDuration, skipMark) {
    let validTime = changeDuration || Duration.fromObject({ minutes: 0 })

    console.log(skipMark)
    if (validTime >= this.minDuration_) {
      this.invalid_ = false
      return changeDuration
    } else {
      this.invalid_ = true
      return skipMark ? changeDuration : this.duration_
    }
  }
  
  view(vnode) {
    this.oninit(vnode)

    return m('.dropdown.flex-grow-1', [
      m('input.form-control', {
        type: 'text',
        'data-toggle': 'dropdown',
        readonly: true,
        value: this.duration_.toFormat('h:mm'),
        style: 'width: 100%'
      }),
      m('.dropdown-menu.p-2', { onclick: event => event.stopPropagation() }, [
        m('table.table.table-sm.table-borderless', {class: this.invalid_ ? 'is-invalid' : '', }, [
          m('tbody', [

            // Hours
            m('tr', {onwheel: event => { event.preventDefault(); event.deltaY < 0 ? this.onInc('hours') : this.onDec('hours') } }, [
              m('td.align-middle.text-left', 'Часов'),
              m('td.align-middle.text-center', [
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onDec('hours'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.duration_.toFormat('h:m').split(':')[0]),
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onInc('hours'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]), // Hours

            // Minutes
            m('tr', {onwheel: event => { event.preventDefault(); event.deltaY < 0 ? this.onInc('minutes') : this.onDec('minutes') } }, [
              m('td.align-middle.text-left', 'Минут'),
              m('td.align-middle.text-center', [
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onDec('minutes'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.duration_.toFormat('h:m').split(':')[1]),
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onInc('minutes'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]), // Hours
            
          ]) // tbody
        ]), // table
        m('.invalid-feedback.text-center', m.trust(`допустимо не меньше<br> <b>${this.minDuration_.as('minutes')}</b> минут`))
      ]) // dropdown-menu
    ]) // dropdown
  }
}
