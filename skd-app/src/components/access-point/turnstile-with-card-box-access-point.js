'use strict'
import m from 'mithril'
import TurnstileAccessPoint from './turnstile-access-point'

export default class TurnstileWithCardBoxAccessPoint extends TurnstileAccessPoint {
  constructor(vnode) {
    super(vnode)
    this.cardHolderType_ = 'забора'
  }

  onReaderInput(side, event) {
    super.onReaderInput(side, event)
    const value = event.target.value
    if (value && this.point_.side_b_card_box_reader === value) { this.point_.side_b_card_box_reader = '' }
  }

  onLockInupt(side, event) {
    super.onLockInupt(side, event)
    const value = event.target.value
    if (value && this.point_.side_b_card_box_lock === value) { this.point_.side_b_card_box_lock = '' }
  }

  onOpenSensorInput(side, event) {
    super.onOpenSensorInput(side, event)

    if (value && this.point_.side_b_card_box_sensor === value) { this.point_.side_b_card_box_sensor = '' }
  }

  onCardBoxReaderInput(event) {
    const value = event.target.value
    event.target.classList.remove('is-invalid')

    this.point_.side_b_card_box_reader = value
    this.setControllerFromDevice(value)
    if (value) {
      if (this.point_.side_a_reader === value) { this.point_.side_a_reader = '' }
      else if (this.point_.side_b_reader === value) { this.point_.side_b_reader = '' }
    }
  }

  onCardBoxLockInput(event) {
    const value = event.target.value
    event.target.classList.remove('is-invalid')

    this.point_.side_b_card_box_lock = value
    this.setControllerFromDevice(value)
    if (value) {
      if (this.point_.side_a_lock === value) { this.point_.side_a_lock = '' }
      else if (this.point_.side_b_lock === value) { this.point_.side_b_lock = '' }
    }
  }

  createInputs() {
    return m('', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),
      m('.mt-1', this.createRemoteButtonSelect()),
      m('h6.card-title.mt-3', 'Сторона А'),

      this.createTerra('side_a'),
      this.createReader('side_a'),
      this.createLock('side_a'),
      this.createOpenSensor('side_a'),

      this.createApb('side_a'),

      m('h6.card-title.mt-3', 'Сторона B'),

      this.createTerra('side_b'),
      this.createReader('side_b'),
      this.createLock('side_b'),
      this.createOpenSensor('side_b'),
      this.createApb('side_b'),

      // Card box
      m('.card-title.mt-2', m('span.text-muted', 'Картоприёмник')),

      // Type
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Тип')),
        m('select.custom-select', {
          value: this.cardHolderType_,
          oninput: m.withAttr('value', value => this.cardHolderType_ = value)
        }, [
          m('option', { value: 'забора', selected: this.cardHolderType_ === 'забора' }, 'с забором карты'),
          m('option', { value: 'возврата', selected: this.cardHolderType_ === 'возврата' }, 'с возвратом карты')
        ])
      ]),

      // Reader
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_b_card_box_reader',
          class: this.point_.side_b_card_box_reader && this.readers_.find(reader => reader.id === this.point_.side_b_card_box_reader) === undefined ? 'is-invalid' : '',
          value: this.point_.side_b_card_box_reader,
          oninput: event => this.onCardBoxReaderInput(event)
        }, [
          m('option', { selected: this.point_.side_b_card_box_reader === '',  value: '' }, ''),
          this.readers_.map(reader => {
            if (this.controller_ && reader.controller !== this.controller_) { return null }
            return m('option', {
              selected: this.point_.side_b_card_box_reader === reader.id,
              value: reader.id
            }, reader.description)
          })
        ])
      ]),

      // Relay
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Реле ' + this.cardHolderType_)),
        m('select.custom-select', [

        ])
      ]),

      // Sensor
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', 'Датчик ' + this.cardHolderType_ + ' карты')),
        m('select.custom-select')
      ]),

      // Card holder
    ])
  }
}
