import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import DeviceModel from '../../models/device'
import Status from '../status'
import Util from '../../utils/util'
import AuthService from '../../services/auth'

const ADDRS = []
for (let i = 0; i < 126; ++i) { ADDRS.push(i) }

const bauds = [9600, 19200, 38400, 57600, 115200]

export default class DeviceSearch {
  constructor() {
    this.search_ = true
    this.useIf1_ = true
    this.useIf2_ = true
    this.startBaud1_ = bauds[bauds.length - 1]
    this.stopBaud1_ = bauds[bauds.length - 1]
    this.startBaud2_ = bauds[bauds.length - 1]
    this.stopBaud2_ = bauds[bauds.length - 1]

    this.if1_ = {
      baudrates: bauds.slice(0),
      start_addr: null,
      stop_addr: null
    }

    this.if2_ = {
      baudrates: bauds.slice(0),
      start_addr: null,
      stop_addr: null
    }

    this.pollTimer_ = null
    this.selectedRow_ = null
    this.found_ = []
    this.devices_ = []
    this.controller_ = ''

    this.status_ = new Status()
    this.progress_search_ = 0

    this.onClick_ = event => {
      if (this.selectedRow_ !== null && event.target.closest('[device_table]') === null) {
        this.selectedRow_ = null
        m.redraw()
      }
    }
  }

  requestSearchStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/device_search/status',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.search_ = res.status === 'STARTED'
        if (this.search_) {
          this.if1_ = res.if1 || { progress: 0, start_addr: null, stop_addr: null }
          this.useIf1_ = !!res.if1
          this.if2_ = res.if2 || { progress: 0, start_addr: null, stop_addr: null }
          this.useIf2_ = !!res.if2
        } else {
          this.onSearchStopped()
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Ошибка при запросе статуса: ${err.message}`
        this.onSearchStopped()
      })
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
    this.onSearchStopped()
  }

  oncreate() {
    m.mount(document.getElementById('device_search_status'), this.status_)
    document.body.addEventListener('click', this.onClick_)

    // Get controller info
    m.request({
      method: 'GET',
      url: '/api/v1/info',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(info => {
        this.controller_ = info.serial
        return DeviceModel.loadByController(this.controller_)
      })
      .then(devices => {
        this.devices_ = devices
        this.startPolling()

        return m.request({
          method: 'GET',
          url: '/api/v1/osdp/config',
          headers: { Authorization: `Bearer ${AuthService.token}` },
          extract: Util.extractor
        })
      }).then(config => {
        this.startBaud1_ = config['baudrate-line1'] || bauds[bauds.length - 1]
        this.stopBaud1_ = config['baudrate-line1'] || bauds[bauds.length - 1]
        this.startBaud2_ = config['baudrate-line2'] || bauds[bauds.length - 1]
        this.stopBaud2_ = config['baudrate-line2'] || bauds[bauds.length - 1]
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось получить список добавленных устройств: ${err.message}`
      })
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
      this.if1_.start_addr = this.if1_.start_addr || 0
      this.if1_.stop_addr = (!!this.if1_.stop_addr || this.if1_.stop_addr === 0) ? this.if1_.stop_addr : 32

      if (this.if1_.start_addr > this.if1_.stop_addr) {
        const tmp = this.if1_.start_addr
        this.if1_.start_addr = this.if1_.stop_addr
        this.if1_.stop_addr = tmp
      }
      command.if1 = this.if1_

      // this.if1_.baudrates.length = 0
      this.if1_.baudrates = []
      if (this.startBaud1_ > this.stopBaud1_) {
        const tmp = this.startBaud1_
        this.startBaud1_ = this.stopBaud1_
        this.stopBaud1_ = tmp
      }
      for (const baud of bauds) {
        if (baud >= this.startBaud1_ && baud <= this.stopBaud1_) {
          this.if1_.baudrates.push(baud)
        }
      }
    }
    if (this.useIf2_) {
      this.if2_.start_addr = this.if2_.start_addr || 0
      this.if2_.stop_addr = (!!this.if2_.stop_addr || this.if2_.stop_addr === 0) ? this.if2_.stop_addr : 32
      if (this.if2_.start_addr > this.if2_.stop_addr) {
        const tmp = this.if2_.start_addr
        this.if2_.start_addr = this.if2_.stop_addr
        this.if2_.stop_addr = tmp
      }
      command.if2 = this.if2_

      // this.if2_.baudrates.length = 0
      this.if2_.baudrates = []
      if (this.startBaud2_ > this.stopBaud2_) {
        const tmp = this.startBaud2_
        this.startBaud2_ = this.stopBaud2_
        this.stopBaud2_ = tmp
      }
      for (const baud of bauds) {
        if (baud >= this.startBaud2_ && baud <= this.stopBaud2_) {
          this.if2_.baudrates.push(baud)
        }
      }
    }

    m.request({
      method: 'POST',
      url: '/api/v1/device_search',
      data: command,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.startPolling()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось выполнить команду начала поиска: ${err.message}`
        this.onSearchStopped()
      })
  }

  createVirtual() {
    m.request({
      method: 'POST',
      url: '/api/v1/device_search/virtual',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.getSearchResults()
        this.onSearchStopped()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось добавить виртуальный контроллер: ${err.message}`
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
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(devices => {
        this.found_ = devices.map(device => {
          const model = new DeviceModel(device)
          model.name = model.name || `${this.controller_}: ${device.model_name} ${device.address}`
          model.subdevices.forEach(sub => { sub.name = sub.name || `${sub.type_name} ${sub.address}` })
          return model
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось получить результаты поиска: ${err.message}`
      })
  }

  stopSearch() {
    m.request({
      method: 'POST',
      url: '/api/v1/device_search',
      data: { command: 'STOP' },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        m.render(document.getElementById('stop_btn'), m('div', [
          m('i.fa.fa-times.mr-2'),
          m('.spinner-grow.spinner-grow-sm', { role: 'status' })
        ]))
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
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
      device.name = `${this.controller_}: ${device.model_name} ${device.address}`
    }
    device.subdevices.forEach(sub => {
      if (!sub.name) {
        sub.name = `${sub.type} ${sub.address}`
      }
    })

    const uuid = genUuid()
    const subs = device.subdevices.map(item => ({ address: item.address, name: item.name }))
    m.request({
      method: 'POST',
      url: '/api/v1/device_search/save',
      data: {
        address: device.address,
        uuid,
        name: device.name,
        subdevices: subs,
        baudrate: device.baudrate,
        newAddress: device.newAddress || ''
      },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => DeviceModel.load(uuid))
      .then(dev => {
        this.devices_.push(dev)
        this.getSearchResults()
        this.selectedRow_ = null
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось добавить устройство "${device.name}": ${err.message}`
      })
  }

  onDeleteDevice(device) {
    device.delete()
      .then(() => {
        this.devices_ = this.devices_.filter(item => item.uuid !== device.uuid)
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/device_search' }); return }
        this.status_.error = `Не удалось удалить устройство "${device.address}": ${err.message}`
      })
  }

  createAddrSelect(iface, prop, label, disabled) {
    return m('select.custom-select', {
      disabled,
      onchange: event => { iface[prop] = event.target.value ? Number.parseInt(event.target.value, 10) : null },
      value: iface[prop] || iface[prop] === 0 ? iface[prop] : ''
    }, [
      m('option', { value: '', selected: iface[prop] === null }, label),
      ADDRS.map(addr => m('option', { key: `option_${addr}`, value: addr, selected: Number.parseInt(addr, 10) === iface[prop] }, addr))
    ])
  }

  createBaudRateSelect(id) {
    return [
      // Start
      m('.col-md-6.col-xl-auto.my-2', m('select.custom-select.mr-2', {
        value: this[`startBaud${id}_`],
        oninput: event => { this[`startBaud${id}_`] = Number.parseInt(event.target.value, 10) }
      }, bauds.map(baud => m('option', { value: baud, selected: this[`startBaud${id}_`] === baud }, `С ${baud}`)))),
      // Stop
      m('.col-md-6.col-xl-auto.my-2', m('select.custom-select', {
        value: this[`stopBaud${id}_`],
        oninput: event => { this[`stopBaud${id}_`] = Number.parseInt(event.target.value, 10) }
      }, bauds.map(baud => m('option', { value: baud, selected: this[`stopBaud${id}_`] === baud }, `По ${baud}`))))
    ]
  }

  createInterfaceForm(id) {
    const iface = this[`if${id}_`]
    const flag = `useIf${id}_`

    return m('.form-row.align-items.center', [
      m('.col-md-4.col-xl-auto.my-2', [
        m('.custom-control.custom-checkbox.my-1', [
          m('input.custom-control-input', {
            id,
            disabled: this.search_,
            type: 'checkbox',
            checked: this[flag],
            onchange: () => { this[flag] = !this[flag] }
          }),
          m('label.custom-control-label', { for: id }, `Интерфейс ${id}`)
        ])
      ]),
      m('.col-md-4.col-xl-auto.my-2', this.createAddrSelect(iface, 'start_addr', 'Начальный адрес', this.search_ || !this[flag])),
      m('.col-md-4.col-xl-auto.my-2', this.createAddrSelect(iface, 'stop_addr', 'Конечный адрес', this.search_ || !this[flag])),
      this.createBaudRateSelect(id),
      this.createProgressBar(iface.progress)
    ])
  }

  createProgressBar(pgrogress_val) {
    return m('.col-xl', this.search_
      ? m('.progress.mt-xl-3', [
        m('.progress-bar.process.bg-success', { role: 'progressbar', style: `width: ${pgrogress_val}%` })
      ])
      : null)
  }

  createSearchBtn() {
    if (this.search_) {
      return m('button.btn.btn-outline-primary.mr-2.my-2#search_btn', {
        onclick: () => { this.startSearch() },
        disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
      }, [
        m('i.fa.fa-search.mr-2'),
        m('.spinner-grow.spinner-grow-sm')
      ])
    }

    return m('button.btn.btn-outline-primary.mr-2.my-2#search_btn', {
      onclick: () => { this.startSearch() },
      disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
    }, m('i.fa.fa-search.mr-2'), 'Начать поиск')
  }

  createVirtualSearchBtn() {
    if (this.search_) {
      return m('button.btn.btn-outline-info.mr-2.my-2', {
        onclick: () => { this.createVirtual() },
        disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
      }, [
        m('i.fa.fa-wrench.mr-2'),
        m('.spinner-grow.spinner-grow-sm')
      ])
    }

    return m('button.btn.btn-outline-info.mr-2.my-2', {
      onclick: () => { this.createVirtual() },
      disabled: this.search_ || (!this.useIf1_ && !this.useIf2_)
    }, m('i.fa.fa-wrench.mr-2'), 'Создать виртуальный модуль доступа')
  }

  createDeviceForm(device, added) {
    return [m('fieldset', [
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Описание')),
        m('input.form-control', {
          type: 'text',
          placeholder: 'Введите описание',
          value: device.name,
          disabled: this.search_ || !!added,
          oninput: m.withAttr('value', value => { device.name = value })
        })
      ]),
      // m('.input-group', [
      //   m('.input-group-prepend.mb-1', m('.input-group-text', 'Адрес')),
      //   m('input.form-control', {
      //     type: 'text',
      //     value: device.address,
      //     readonly: true
      //   })
      // ]),
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Линия')),
        m('input.form-control', {
          type: 'text',
          value: device.address === '/0' ? device.address : device.address.match(/\/\d+/)[0], // get line value
          readonly: true
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Адрес')),
        m('input.form-control', {
          type: 'number',
          // eslint-disable-next-line no-nested-ternary
          value: device.newAddress ? device.newAddress.match(/\d+$/)[0] : device.address === '/0' ? '' : device.address.match(/\d+$/)[0],
          min: 1,
          max: 125,
          readonly: device.address === '/0' || this.devices_.find(item => item.address === device.address) || device.data_.dynamic_addr !== '1',
          oninput: m.withAttr('value', value => {
            if (!value || value < 1 || value > 125) {
              value = 1
            }
            device.newAddress = device.address === '/0' ? device.address : `${device.address.match(/\/\d+/)[0]}/${value}`
          })
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend.mb-1', m('.input-group-text', 'Модель')),
        m('input.form-control', {
          type: 'text',
          value: device.vendor,
          readonly: true
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend.mb-2', m('.input-group-text', 'Скорость')),
        m('select.custom-select', {
          value: device.baudrate,
          onchange: m.withAttr('value', value => {
            const old = device.baudrate
            device.baudrate = Number.parseInt(value, 10)
            if (added) {
              device.save()
                .catch(err => { this.status_.error = `Не удалось изменить скорость устройства ${device.name}: ${err.message}`; device.baudrate = old })
            }
          })
        }, bauds.map(baud => m('option', { key: baud, value: baud, selected: device.baudrate === baud }, baud)))
      ]),
      m('.card-title.my-2.font-weight-bold', 'Периферия'),
      device.subdevices.map(subdev => m('.form-row.align-items-center', { key: `form_${subdev.addr}` }, [
        m('.col-lg.mr-2.my-1', [
          m('input.form-control', {
            type: 'text',
            id: `${subdev.id}.name`,
            placeholder: 'Введите имя',
            value: subdev.name,
            readonly: true,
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
      ])), // subdevices
    ]),
    m('button.btn.btn-outline-dark.float-right.my-2', {
      type: 'button',
      onclick: event => { this.selectedRow_ = null; event.stopPropagation() }
    }, m('i.far.fa-window-minimize')),
    added
      ? m('button.btn.btn-outline-danger.float-right.my-2.mr-2#del_btn', {
        type: 'button',
        disabled: this.search_,
        onclick: () => { this.onDeleteDevice(added) }
      }, m('i.fas.fa-trash-alt'))
      : m('button.btn.btn-outline-success.float-right.my-2.mr-2#add_btn', {
        type: 'button',
        disabled: this.search_,
        onclick: () => { this.onAddDevice(device) }
      }, m('i.fa.fa-plus'))]
  }

  view() {
    return m('.row', m('.col-xl-11', {
      onclick: event => {
        if (this.selectedRow_ !== null && event.target.closest('#search_results') === null) {
          this.selectedRow_ = null
        }
      }
    }, [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'Параметры поиска')
      ]),

      m('.dropdown-divider.pb-2'),

      m('.mb-4', [
        m('.pb-2', [
          m('.mb-2', this.createInterfaceForm(1)),
          m('.mb-2', this.createInterfaceForm(2))
        ]),

        m('.dropdown-divider.mt-0.mb-4'),

        m('', [
          this.createSearchBtn(),
          m('button.btn.btn-outline-danger.my-2.mr-2#stop_btn', {
            onclick: () => { this.stopSearch() },
            disabled: !this.search_
          }, m('i.fa.fa-times.mr-2'), 'Остановить поиск'),
          this.createVirtualSearchBtn()
        ])
      ]), // search params

      m('.d-flex.flex-column.flex-md-row.pb-2.mb-2', [
        m('span.h1.flex-grow-1', 'Результаты последнего поиска')
      ]),

      m('#device_search_status'),

      m('.overflow-auto-x', m('', { style: 'min-width: 720px;' }, [
        m('table.table.table-device-search#search_results', { device_table: true }, [
          m('thead', [
            m('tr', { onclick: () => { this.selectedRow_ = null } }, [
              m('th', '#'),
              m('th', 'Адрес'),
              m('th', 'Модель'),
              m('th', 'Периферия'),
              m('th', 'Скорость'),
              m('th', 'Добавить')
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
                return m('tr', { key: `device_search_item_${idx}` }, [
                  m('td', {
                    colspan: 6,
                    class: addedClass
                  }, [
                    m('.card.shadow', m('.card-body', this.createDeviceForm(device, added)))
                  ])
                ])
              }
              return m('tr', {
                key: `device_search_item_${idx}`,
                class: addedClass,
                style: 'cursor: pointer',
                onclick: event => { this.selectedRow_ = idx; event.stopPropagation() }
              }, [
                m('th.align-middle', idx + 1),
                m('td.align-middle', device.address),
                m('td.align-middle', device.vendor),
                m('td.align-middle', device.subdevices.length),
                m('td.align-middle', device.baudrate),
                added
                  ? m('td.align-middle', addedDsc)
                  : m('td.align-middle.text-center', m('button.btn.btn-outline-success.btn-sm', {
                    disabled: added,
                    onclick: e => { e.stopPropagation(); this.onAddDevice(device) }
                  }, m('i.fa.fa-plus')))
              ])
            })
          ]) // tbody
        ]) // table
      ]))
    ]))
  }
}
