import m from 'mithril'
import genUuid from 'uuid/v1'
import jquery from 'jquery'
import { Duration } from 'luxon'
import Localized from '../../models/localiztion'

export default class DurationInput {
  constructor() {
    this.localized_ = new Localized()
    this.keyboardDuration_ = ''
    this.duration_ = Duration.fromObject({ hours: 1 })
    this.minDuration_ = Duration.fromObject({ minutes: 0 })
    this.invalid_ = false
    this.onChange_ = () => {}
    this.uuid_ = genUuid()
    this.err_msg = ''
  }

  oninit(vnode) {
    this.minDuration_ = vnode.attrs.minDuration || Duration.fromObject({ minutes: 0 })
    this.duration_ = vnode.attrs.duration || Duration.fromObject({ hours: 1 })
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  oncreate() {
    const keyListener = this.inputKeyboard.bind(this)
    jquery(`#dd_${this.uuid_}`).on('show.bs.dropdown', () => {
      this.keyboardDuration_ = this.duration_.toFormat('h:mm')
      document.addEventListener('keydown', keyListener)
    })

    jquery(`#dd_${this.uuid_}`).on('hide.bs.dropdown', () => {
      document.removeEventListener('keydown', keyListener)
      this.keyboardDuration_ = this.duration_.toFormat('h:mm')
      m.redraw()
    })
  }

  inputKeyboard(e) {
    this.keyboardDuration_ = this.keyboardDuration_.replace(':', '')
    this.err_msg = ''
    if (new RegExp(/\d+/).test(e.key) && this.keyboardDuration_.length < 17) {
      this.keyboardDuration_ = `${this.keyboardDuration_}${e.key}`
      if (this.keyboardDuration_[0] === '0') this.keyboardDuration_ = this.keyboardDuration_.replace('0', '')
    }

    if (e.key === 'Backspace') {
      this.keyboardDuration_ = this.keyboardDuration_.slice(0, this.keyboardDuration_.length - 1)
    }

    if (this.keyboardDuration_.length < 3) {
      this.keyboardDuration_ = '000'.slice(0, 3 - this.keyboardDuration_.length) + this.keyboardDuration_
    }
    this.keyboardDuration_ = `${this.keyboardDuration_.slice(0, this.keyboardDuration_.length - 2)}:${this.keyboardDuration_.slice(-2)}`

    const resultTime = Duration.fromObject({ hours: Number.parseInt(this.keyboardDuration_.slice(0, this.keyboardDuration_.length - 2), 10), minutes: Number.parseInt(this.keyboardDuration_.slice(-2), 10) })
    this.checkChange(resultTime)
    this.onChange_(resultTime)
    m.redraw()
    if (e.key === 'Enter') {
      jquery(`#dd_${this.uuid_}`).dropdown('hide')
      this.keyboardDuration_ = this.duration_.toFormat('h:mm')
    }
  }

  onInc(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.duration_.plus(param)
    this.onChange_(this.duration_)
    this.keyboardDuration_ = this.duration_.toFormat('h:mm')
  }

  onDec(unit) {
    const param = {}
    param[unit] = 1
    this.duration_ = this.checkChange(this.duration_.minus(param))
    this.onChange_(this.duration_)
    this.keyboardDuration_ = this.duration_.toFormat('h:mm')
  }

  checkChange(changeDuration) {
    const validTime = changeDuration || Duration.fromObject({ minutes: 0 })

    if (validTime >= this.minDuration_) {
      this.invalid_ = false
      return changeDuration
    }

    if (validTime >= this.minDuration_) {
      this.invalid_ = false
      return changeDuration
    }

    this.invalid_ = true
    return this.duration_
  }

  view(vnode) {
    this.oninit(vnode)

    return m(`#dd_${this.uuid_}.dropdown.flex-grow-1`, [
      m('input.form-control', {
        type: 'text',
        'data-toggle': 'dropdown',
        readonly: true,
        value: this.keyboardDuration_ || this.duration_.toFormat('h:mm'),
        style: 'width: 100%'
      }),
      m('.dropdown-menu.p-2', {
        onclick: event => event.stopPropagation()
      }, [
        m('table.table.table-sm.table-borderless', { class: this.invalid_ ? 'is-invalid' : '' }, [
          m('tbody', [

            // Hours
            m('tr.hours_tr', { onwheel: event => { event.preventDefault(); if (event.deltaY < 0) { this.onInc('hours') } else { this.onDec('hours') } } }, [
              m('td.align-middle.text-left', this.localized_.datePickerHours),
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
            m('tr.minutes_tr', { onwheel: event => { event.preventDefault(); if (event.deltaY < 0) { this.onInc('minutes') } else { this.onDec('minutes') } } }, [
              m('td.align-middle.text-left', this.localized_.datePickerMinuts),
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
        this.invalid_ ? m('.invalid-feedback.text-center', m.trust(`${this.localized_.datePickerMinValueBegin}<br> <b>${this.minDuration_.as('minutes')}</b> ${this.localized_.datePickerMinValueEnd}`)) : null
      ]) // dropdown-menu
    ]) // dropdown
  }
}
