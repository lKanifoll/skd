'use strict'
import m from 'mithril'
import { Duration } from 'luxon'

export default class DurationInput {
  constructor() {
    this.duration_ = Duration.fromObject({ hours: 1 })
    this.minDuration_ = 5
    this.onChange_ = () => {}
  }

  oninit(vnode) {
    let validTime = 0
    this.minDuration_ = vnode.attrs.minDuration || 5
    if (vnode.attrs.duration) {
      validTime = vnode.attrs.duration.hours / 60 + vnode.attrs.duration.minutes
    } 
    if (validTime >= this.minDuration_) {
      this.duration_ = vnode.attrs.duration
    } else if (validTime > 0 && validTime < this.minDuration_) {
      this.duration_ = Duration.fromObject({ minutes: this.minDuration_ })
    } else {
      this.duration_ = Duration.fromObject({ hours: 1 })
    }
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  onInc(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.duration_.plus(param)
    this.onChange_(this.duration_)
  }

  onDec(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.duration_.minus(param)
    this.onChange_(this.duration_)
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
        m('table.table.table-sm.table-borderless', [
          m('tbody', [

            // Hours
            m('tr', { onwheel: event => { event.preventDefault(); event.deltaY < 0 ? this.onInc('hours') : this.onDec('hours') } }, [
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
            m('tr', { onwheel: event => { event.preventDefault(); event.deltaY < 0 ? this.onInc('minutes') : this.onDec('minutes') } }, [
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
        ]) // table
      ]) // dropdown-menu
    ]) // dropdown
  }
}
