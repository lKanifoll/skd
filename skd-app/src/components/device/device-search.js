'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import Status from '../status'
import genUuid from 'uuid/v1'
import Util from '../../util'
import AuthService from '../../services/auth'

const addrs = []
for (let i = 1; i < 127; ++i) { addrs.push(i) }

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
    this.devices_ = []
    this.controller_ = ''

    this.status_ = new Status()

    this.onClick_ = event => {
      if (this.selectedRow_ !== null && event.target.closest('[device_table]') === null) {
        this.selectedRow_ = null
        m.redraw()
      }
    }
  }

  view() {
    return m('device_search', {
      onclick: event => {
        if (this.selectedRow_ !== null && event.target.closest('#search_results') === null) {
          this.selectedRow_ = null
        }
      }
    }, [
      m('#device_search_status'),

      m('.row.justify-content-center', [
        // Search params
        m('.col-auto.mb-4', [

          m('.card.shadow', [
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
        m('.col-auto', [
          m('.card.shadow', { style: 'min-width: 720px' }, [
            m('.card-header', m('h4', 'Результаты последнего поиска')),
            m('.card-body', [
              m('table.table.table-hover.text-center#search_results', { device_table: true }, [
                m('thead', [
                  m('tr', { onclick: () => { this.selectedRow_ = null } }, [
                    m('th', { scope: 'col' }, '#'),
                    m('th', { scope: 'col' }, 'Адрес'),
                    m('th', { scope: 'col' }, 'Описание'),
                    m('th', { scope: 'col' }, 'Периферия'),
                    m('th', { scope: 'clo' }, 'Добавить')
                  ])
                ]),
                m('tbody', [
                  this.found_.map((device, idx) => {
                    const added = this.devices_.find(item => item.address === device.address)
                    let addedClass = ''
                    let addedDsc = 'Добавлено'
                    if (added) {
                      if (device.isEqual(added)) {
                        addedClass = 'table-success'
                        addedDsc = 'Добавлено'
                        device = added
                      } else {
                        addedClass = 'table-danger'
                        addedDsc = 'Несоответствие'
                      }
                    }
                    if (this.selectedRow_ === idx) {
                      return m('tr', [
                        m('td', {
                          key: `device_search_item_${idx}`,
                          colspan: 5,
                          class: addedClass
                        }, [
                          m('.card.shadow', m('.card-body', this.createDeviceForm(device, added)))
                        ])
                      ])
                    } else {
                      return m(`tr`, {
                        key: `device_search_item_${idx}`,
                        class: addedClass,
                        style: 'cursor: pointer',
                        onclick: event => { this.selectedRow_ = idx; event.stopPropagation() }
                      }, [
                        m('th.align-middle', { scope: 'row' }, idx + 1),
                        m('td.align-middle', device.address),
                        m('td.align-middle', device.vendor),
                        m('td.align-middle', device.subdevices.length),
                        added ?
                        m('td.align-middle', addedDsc)
                        :
                        m('td.align-middle.text-center', m('button.btn.btn-outline-success.btn-sm', {
                          disabled: added || this.search_,
                          onclick: e => { e.stopPropagation(); this.onAddDevice(device) }
                        }, m('i.fa.fa-plus')))
                      ])
                    }
                  })
                ]) // tbody
              ]) // table
            ])
          ]) // card

        ]) // col

      ]) // row
    ])
  }

  requestSearchStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/device_search/status',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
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
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при зпаросе статуса: ${err.message}`
        this.onSearchStopped()
      })
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
  }

  oncreate() {
    m.mount(document.getElementById('device_search_status'), this.status_)
    document.body.addEventListener('click', this.onClick_)

    // Get controller info
    m.request({
      method: 'GET',
      url: '/api/v1/info',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(info => {
        this.controller_ = info.serial
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.devices_ = devices.filter(device => device.controller === this.controller_)
        this.startPolling()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось получить список добавленных устройств: ${err.message}`
      })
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

    m.request({
      method: 'POST',
      url: '/api/v1/device_search',
      data: command,
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.startPolling()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось выполнить команду начала поиска: ${err.message}`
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
    m.request({
      method: 'GET',
      url: '/api/v1/device_search',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(devices => {
        this.found_ = devices.map(device => {
          const model = new DeviceModel(device)
          model.name = model.name || `${this.controller_}: устройство ${device.address}`
          model.subdevices.forEach(sub => sub.name = sub.name || `${sub.type_name} ${sub.address}`)
          return model
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось получить результаты поиска: ${err.message}`
      })
  }

  stopSearch() {
    m.request({
      method: 'POST',
      url: '/api/v1/device_search',
      data: { command: 'STOP' },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        m.render(document.getElementById('stop_btn'), m('div', [
          m('i.fa.fa-times.mr-2'),
          m('.spinner-grow.spinner-grow-sm', { role: 'status' })
        ]))
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось отправить остановить поиск: ${err.message}`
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

  onAddDevice(device) {
    if (!device.name) {
      device.name = `${this.controller_}: Устройство ${device.address}`
    }
    device.subdevices.forEach(sub => {
      if (!sub.name) {
        sub.name = `${sub.type} ${sub.address}`
      }
    })

    const uuid = genUuid()
    const subs = device.subdevices.map(item => { return { address: item.address, name: item.name } })
    m.request({
      method: 'POST',
      url: `/api/v1/device_search/save`,
      data: { address: device.address, uuid: uuid, name: device.name, subdevices: subs },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        return DeviceModel.load(uuid)
      })
      .then(dev => {
        this.devices_.push(dev)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось добавить устройство "${device.name}": ${err.message}`
      })
  }

  onDeleteDevice(device) {
    device.delete()
      .then(() => {
        this.devices_ = this.devices_.filter(item => item.uuid !== device.uuid)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось удалить устройство "${device.address}": ${err.message}`
      })
  }

  createAddrSelect(iface, prop, label, disabled) {
    return m('select.custom-select', {
      disabled: disabled,
      oninput: m.withAttr('value', value => { iface[prop] = parseInt(value, 10) }),
      value: iface[prop]
    }, [
      m('option', { value: null, selected: iface[prop] === null }, label),
      addrs.map(addr => m('option', { key: 'option_' + addr, value: addr, selected: parseInt(addr, 10) === iface[prop] }, addr))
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

  createDeviceForm(device, added) {
    return [ m('fieldset', { disabled: this.search_ || added }, [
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
        m('.input-group-prepend.mb-2', m('.input-group-text', 'Описание')),
        m('input.form-control', {
          type: 'text',
          value: device.vendor,
          readonly: true
        })
      ]),
      m('.card-title.my-2.font-weight-bold', 'Периферия'),
      device.subdevices.map(subdev => {
        return m('.form-row.align-items-center', { key: 'form_' + subdev.addr }, [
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
    }, m('i.fa.fa-compress')),
    added ?
      m('button.btn.btn-outline-danger.float-right.my-2.mr-2#del_btn', {
        type: 'button',
        disabled: this.search_,
        onclick: () => { this.onDeleteDevice(added) }
      }, m('i.fa.fa-trash'))
    :
      m('button.btn.btn-outline-success.float-right.my-2.mr-2#add_btn', {
        type: 'button',
        disabled: this.search_,
        onclick: () => { this.onAddDevice(device) }
      }, m('i.fa.fa-plus'))]
  }
}
