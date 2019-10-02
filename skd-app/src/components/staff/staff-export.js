import m from 'mithril'
import StaffPropertiesModel from '../../models/staff-property'
import Status from '../status'
import { DateTime } from 'luxon'
import StaffModel from '../../models/staff'

export default class StaffExport {
  constructor() {
    this.props_ = []
    this.status_ = new Status()
    this.usedProps_ = []
    this.selectedProp_ = null
    this.format_ = 'JSON'
    this.delimeter_ = ';'
    this.writeHeader_ = false

    this.exporting_ = false
    this.progress_ = 0
  }

  oncreate() {
    m.mount(document.getElementById('staff_export_status'), this.status_)

    StaffPropertiesModel.loadAll()
      .then(props => {
        this.props_ = props
        if (props.length) { this.selectedProp_ = props[0] }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/staff/export' }) }
        this.status_.eror = `Не удалось загрузить данные: ${err.message}`
      })
  }

  onAddProp() {
    this.usedProps_.push(this.selectedProp_)
    this.props_ = this.props_.filter(prop => prop.name !== this.selectedProp_.name)
    if (!this.props_.length) { return this.selectedProp_ = null }
    this.selectedProp_ = this.props_[0]
  }

  loadPage(page) {
    return StaffModel.loadPage(page)
  }

  async generateJSON() {
    let page = 0
    const staff = []
    let next = []
    this.progress_ = 1
    const pages = Math.ceil(await StaffModel.count()/StaffModel.PAGE_SIZE)
    do {
      next = await StaffModel.loadPage(++page)
      Array.prototype.push.apply(staff, next.map(item => item.json()))
      this.progress_ = Math.ceil(page*100/pages) - 1 || 1
      m.redraw()
    } while(next.length)

    return JSON.stringify(staff)
  }

  genHeader() {
    const header = ['uuid']
    this.props_.forEach(prop => header.push(prop.name))
    return header
  }

  async generateCSV() {
    let rows = ['\uFEFF']
    const header = this.genHeader()

    if (this.writeHeader_) {
      let str = header[0]
      for (let i = 1; i < header.length; ++i) {
        str += `${this.delimeter_}${header[i]}`
      }
      str += this.delimeter_ + 'cards\n'
      rows.push(str)
    }

    this.progress_ = 1
    let page = 0
    let next = []
    const pages = Math.ceil(await StaffModel.count()/StaffModel.PAGE_SIZE)
    do {
      next = await StaffModel.loadPage(++page)
      Array.prototype.push.apply(rows, next.map(employee => {
        let ret = employee.getProperty(header[0])
        for (let i = 1; i < header.length; ++i) {
          let value = employee.getProperty(header[i])
          if (value === undefined) { value = '' }
          ret += `${this.delimeter_}${value}`
        }
        ret += this.delimeter_ + '"' + employee.cards.join(',') + '"'
        return ret + '\n'
      }))
      this.progress_ = Math.ceil(page*100/pages) - 1 || 1
      m.redraw()
    } while(next.length)

    return rows
  }

  async onExport() {
    this.exporting_ = true
    try {
      let file
      if (this.format_ === 'JSON') {
        file = new Blob([await this.generateJSON()])
      } else {
        const rows = await this.generateCSV()
        file = new Blob(rows, { endings: 'native', type: 'binary' })
      }

      const url = window.URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      const ext = this.format_ === 'JSON' ? '.json' : '.csv'
      link.download = 'staff_export_' + DateTime.local().toFormat('dd.MM.yyyy__HH:mm') + ext
      document.body.append(link)
      link.click()
      setImmediate(() => {
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
      })
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/staff/export' }) }
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }

    this.exporting_ = false
  }

  view() {
    return m('staff_export', [
      m('#staff_export_status'),

      m('nav.navbar.navbar-light.bg-light.mb-2', [
        m('form.form-inline', {
          onsubmit: event => { event.preventDefault(); this.onExport() },
        }, [
          m('select.custom-select', {
            value: this.format_,
            oninput: m.withAttr('value', value => this.format_ = value),
            disabled: this.exporting_
          }, [
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV')
          ]),

          this.format_ === 'CSV' ?
          [
            // Choose delitmeter
            m('select.custom-select.mx-2', {
              value: this.delimeter_,
              oninput: m.withAttr('value', value => this.delimeter_ = value)
            }, [
              m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
              m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
              m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
            ]),

            // Write header?
            m('.custom-control.custom-checkbox', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.writeHeader_,
                disabled: this.exporting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.writeHeader_ = !this.writeHeader_ },
                disabled: this.exporting_
              }, 'Записывать заголовок')
            ])
          ] : null,

          m('button.btn.btn-outline-dark.ml-2', { type: 'submit', disabled: this.exporting_ }, m('i.fa.fa-download'))
        ]) // form
      ]),

      // Progress bar
      this.progress_ ?
        m('.progress', [
          m('.progress-bar.progress-bar-striped', {
            role: 'progressbar',
            style: `width: ${this.progress_}%`,
            class: this.progress_ >= 100 ? 'bg-success' : ''
          })
        ]) : null

      // // Properties
      // m('ul.list-group.list-group-flush', [
      //   this.usedProps_.map(prop => {
      //     return m('li.list-group-item', { key: prop.name }, prop.display_name)
      //   })
      // ]),
      //
      // this.props_.length ?
      //   m('.input-group', [
      //     m('.input-group-prepend', m('button.btn.btn-outline-success', {
      //       type: 'button',
      //       onclick: () => this.onAddProp()
      //     }, m('i.fa.fa-plus'))),
      //
      //     m('select.custom-select', {
      //       value: this.selectedProp_ ? this.selectedProp_.name : '',
      //       oninput: m.withAttr('value', value => {
      //         this.selectedProp_ = this.props_.find(prop => prop.name === value)
      //       })
      //     }, [
      //       this.props_.map(prop => {
      //         return m('option', {
      //           key: prop.name,
      //           value: prop.name,
      //           selected: this.selectedProp_.name === prop.name
      //         }, prop.display_name)
      //       })
      //     ]),
      //   ]) : null,

      // Export
      // m('button.btn-outline-dark.btn-block', { type: 'button', onclick:  }, )

    ]) // staff_export
  }
}
