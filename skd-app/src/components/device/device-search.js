'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'

const addrs = []
for (let i = 1; i <127; ++i) { addrs.push(i) }

export default class DeviceSearch {
  constructor() {
    this.search_ = true
    this.useIf1_ = false
    this.useIf2_ = false

    this.if1_ = {
      start_addr: null,
      stop_addr: null
    }

    this.if2_ = {
      start_addr: null,
      stop_addr: null
    }

    this.pollTimer_ = null
    this.selectedRow_ = null
    this.found_ = []
  }

  set error(message) {
    const e = document.getElementById('device_search_status')
    m.render(e, null)
    m.render(e, m('.alert.alert-danger.alert-dismissable.fade.show', { role: 'alert' }, [
      message,
      m('button.close', { type: 'button', 'data-dismiss': 'alert' }, m('i.fa.fa-times'))
    ]))
  }

  clearStatus() {
    m.render(document.getElementById('device_search_status'), null)
  }

  requestSearchStatus() {
    m.request({ method: 'GET', url: '/api/v1/device_search/status' })
      .then(res => {
        this.search_ = res.status === 'STARTED'
        if (this.search_) {
          this.if1_ = res.if1 || { start_addr: null, stop_addr: null }
          this.useIf1_ = !!res.if1
          this.if2_ = res.if2 || { start_addr: null, stop_addr: null }
          this.useIf2_ = !!res.if2
        } else {
          this.onSearchStopped()
        }
      })
      .catch(err => {
        this.error = `Ошибка при зпаросе статуса: ${err.message}`
        this.onSearchStopped()
      })
  }

  oncreate() {
    this.startPolling()
  }

  onremove() {
    this.onSearchStopped()
  }

  startSearch() {
    this.search_ = true
    this.selectedRow_ = null
    this.found_ = []

    const command = {
      command: 'START'
    }

    // Setup interfaces
    if (this.useIf1_) {
      this.if1_.start_addr = this.if1_.start_addr || 1
      this.if1_.stop_addr = this.if1_.stop_addr || 126
      if (this.if1_.start_addr > this.if1_.stop_addr) {
        const tmp = this.if1_.start_addr
        this.if1_.start_addr = this.if1_.stop_addr
        this.if1_.stop_addr = tmp
      }
      command.if1 = this.if1_
    }
    if (this.useIf2_) {
      this.if2_.start_addr = this.if2_.start_addr || 1
      this.if2_.stop_addr = this.if2_.stop_addr || 126
      if (this.if2_.start_addr > this.if2_.stop_addr) {
        const tmp = this.if2_.start_addr
        this.if2_.start_addr = this.if2_.stop_addr
        this.if2_.stop_addr = tmp
      }
      command.if2 = this.if2_
    }

    m.request({ method: 'POST', url: '/api/v1/device_search', data: command })
      .then(() => {
        this.startPolling()
      })
      .catch(err => {
        this.error = `Не удалось выполнить команду начала поиска: ${err.message}`
        this.onSearchStopped()
      })
  }

  startPolling() {
    this.requestSearchStatus()
    this.getSearchResults()

    // Setup poll timer
    this.pollTimer_ = setInterval(() => {
      this.requestSearchStatus()
      this.getSearchResults()
    }, 2000)
  }

  getSearchResults() {
    m.request({ method: 'GET', url: '/api/v1/device_search' })
      .then(devices => {
        this.found_ = devices.map(device => new DeviceModel(device))
      })
      .catch(() => {
        this.error = `Не удалось получить результаты поиска: ${err.message}`
      })
  }

  stopSearch() {
    m.request({ method: 'POST', url: '/api/v1/device_search', data: { command: 'STOP' } })
      .then(() => {
        m.render(document.getElementById('stop_btn'), m('div', [
          m('i.fa.fa-times.mr-2'),
          m('.spinner-grow.spinner-grow-sm', { role: 'status' })
        ]))
      })
      .catch(err => {
        this.error = `Не удалось отправить остановить поиск: ${err.message}`
        this.onSearchStopped()
      })
  }

  onSearchStopped() {
    this.search_ = false
    clearInterval(this.pollTimer_)
    this.pollTimer_ = null
    m.render(document.getElementById('stop_btn'), [
      m('i.fa.fa-times.mr-2'),
      'Остановить поиск'
    ])
  }

  createAddrSelect(iface, prop, label, disabled) {
    return m('select.custom-select', {
      disabled: disabled,
      oninput: m.withAttr('value', value => { iface[prop] = parseInt(value, 10) }),
      value: iface[prop]
    }, [
      m('option', { value: null, selected: iface[prop] === null }, label),
      addrs.map(addr => m('option', { key: addr, value: addr, selected: parseInt(addr, 10) === iface[prop] }, addr))
    ])
  }

  createInterfaceForm(id) {
    const iface = this[`if${id}_`]
    const flag = `useIf${id}_`

    return m('.form-row.align-items.center', [
      m('.col-auto.my-2', [
        m('.custom-control.custom-checkbox.my-1', [
          m('input.custom-control-input', {
            id: id,
            disabled: this.search_,
            type: 'checkbox',
            checked: this[flag],
            onchange: () => { this[flag] = !this[flag] }
          }),
          m('label.custom-control-label', { for: id }, `Интерфейс ${id}`)
        ])
      ]),
      m('.col-auto.my-2', this.createAddrSelect(iface, 'start_addr', 'Начальный адрес', this.search_ || !this[flag])),
      m('.col-auto.my-2', this.createAddrSelect(iface, 'stop_addr', 'Конечный адрес', this.search_ || !this[flag]))
    ])
  }

  createSearchBtn() {
    if (this.search_) {
      return m('button.btn.btn-outline-dark.mr-2.my-2#search_btn', {
        onclick: () => { this.startSearch() },
        disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
      }, [
        m('i.fa.fa-search.mr-2'),
        m('.spinner-grow.spinner-grow-sm')
      ])
    } else {
      return m('button.btn.btn-outline-dark.mr-2.my-2#search_btn', {
        onclick: () => { this.startSearch() },
        disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
      }, m('i.fa.fa-search.mr-2'), 'Начать поиск')
    }
  }

  createDeviceForm(device) {
    return [ m('fieldset', { disabled: this.search_ }, [
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Имя')),
        m('input.form-control', {
          type: 'text',
          placeholder: 'Введите имя',
          value: device.name,
          oninput: m.withAttr('value', value => { device.name = value })
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Адрес')),
        m('input.form-control', {
          type: 'text',
          value: device.address,
          readonly: true
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend.mb-2', m('.input-group-text', 'Производитель')),
        m('input.form-control', {
          type: 'text',
          value: device.vendor,
          readonly: true
        })
      ]),
      device.subdevices.map(subdev => {
        return m('.form-row.align-items-center', [
          m('.col-lg.mr-2.my-1', [
            m('input.form-control', {
              type: 'text',
              id: `${subdev.id}.name`,
              placeholder: 'Введите имя',
              value: subdev.name,
              oninput: m.withAttr('value', value => { subdev.name = value; device.modifyed = true })
            })
          ]),
          m('.col-auto.mr-2.my-1', [
            m('input.form-control', {
              type: 'text',
              id: `${subdev.id}.address`,
              readonly: true,
              value: subdev.address
            }),
          ]),
          m('.col-auto.my-1', m('input.form-control', {
            type: 'text',
            class: 'form-control',
            id: `${subdev.id}.type`,
            readonly: true,
            value: subdev.type
          }))
        ])
      }), // subdevices
    ]),
    m('button.btn.btn-outline-dark.float-right.my-2', {
      onclick: event => { this.selectedRow_ = null; event.stopPropagation() }
    }, 'Скрыть')]
  }

  view() {
    return m('device_search', [

      m('.row', [
        // Search params
        m('.col-sm-4.mb-4', [
          m('#device_search_status'),

          m('.card', [
            m('.card-header', m('h4', 'Параметры поиска')),
            // Interfaces parameters
            m('ul.list-group.list-group-flush', [
              m('li.list-group-item', this.createInterfaceForm(1)),
              m('li.list-group-item', this.createInterfaceForm(2))
            ]),
            m('.card-footer', [
              this.createSearchBtn(),
              m('button.btn.btn-outline-danger.my-2#stop_btn', {
                onclick: () => { this.stopSearch() },
                disabled: !this.search_
              }, m('i.fa.fa-times.mr-2'), 'Остановить поиск')
            ])
          ]) // card

        ]), // col

        // Search results

        m('.col-sm-8', [
          m('table.table.table-bordered.table-hover', [
            m('thead', [
              m('tr', { onclick: () => { this.selectedRow_ = null } }, [
                m('th', { scope: 'col' }, '#'),
                m('th', { scope: 'col' }, 'Адрес'),
                m('th', { scope: 'col' }, 'Производитель'),
                m('th', { scope: 'col' }, 'Устройства')
              ])
            ]),
            m('tbody', [
              this.found_.map((device, idx) => {
                if (this.selectedRow_ === idx) {
                  return m('tr', [
                    m('td', { colspan: 4 }, [
                      m('.card.shadow', m('.card-body', this.createDeviceForm(device)))
                    ])
                  ])
                } else {
                  return m(`tr`, {
                    onclick: () => { this.selectedRow_ = idx }
                  }, [
                    m('th', { scope: 'row' }, idx + 1),
                    m('td', device.address),
                    m('td', device.vendor),
                    m('td', device.subdevices.length)
                  ])
                }
              })
            ])
          ])
        ]) // col

      ]) // row
    ])
  }
}
