import m from 'mithril'
import genUuid from 'uuid/v1'
import jquery from 'jquery'
import { Duration } from 'luxon'

export default class DurationInput {
  constructor() {
    this.duration_ = Duration.fromObject({ hours: 1 })
    this.minDuration_ = Duration.fromObject({ minutes: 0 })
    this.invalid_ = false
    this.onChange_ = () => {}
    this.uuid_ = genUuid()
  }

  oninit(vnode) {
    this.minDuration_ = vnode.attrs.minDuration || Duration.fromObject({ minutes: 0 })
    this.duration_ = vnode.attrs.duration || Duration.fromObject({ hours: 1 })
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  oncreate() {
    const keyListener = this.inputKeyboard.bind(this)
    jquery(`#dd_${this.uuid_}`).on('show.bs.dropdown', () => {
      document.addEventListener('keydown', keyListener)
    })

    jquery(`#dd_${this.uuid_}`).on('hide.bs.dropdown', () => {
      document.removeEventListener('keydown', keyListener)
    })
  }

  inputKeyboard(e) {
    let current_durration = this.duration_.toFormat('h:mm').replace(':', '')

    if (new RegExp(/\d+/).test(e.key)) {
      current_durration = `${current_durration}${e.key}`
      if (current_durration[0] === '0') current_durration = current_durration.replace('0', '')
    }

    if (e.key === 'Backspace') {
      current_durration = current_durration.slice(0, current_durration.length - 1)
    }

    if (current_durration.length < 3) {
      current_durration = '000'.slice(0, 3 - current_durration.length) + current_durration
    }

    this.duration_ = Duration.fromObject({ hours: current_durration.slice(0, current_durration.length - 2), minutes: current_durration.slice(-2) })
    this.onChange_(this.duration_)
    m.redraw()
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
    this.duration_ = this.checkChange(this.duration_.minus(param))
    this.onChange_(this.duration_)
  }

  checkChange(changeDuration) {
    const validTime = changeDuration || Duration.fromObject({ minutes: 0 })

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
        value: this.duration_.toFormat('h:mm'),
        style: 'width: 100%'
      }),
      m('.dropdown-menu.p-2', {
        onclick: event => event.stopPropagation()
      }, [
        m('table.table.table-sm.table-borderless', { class: this.invalid_ ? 'is-invalid' : '' }, [
          m('tbody', [

            // Hours
            m('tr', { onwheel: event => { event.preventDefault(); if (event.deltaY < 0) { this.onInc('hours') } else { this.onDec('hours') } } }, [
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
            m('tr', { onwheel: event => { event.preventDefault(); if (event.deltaY < 0) { this.onInc('minutes') } else { this.onDec('minutes') } } }, [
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
