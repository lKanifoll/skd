import m from 'mithril'
import StaffPropertiesModel from '../../models/staff-property'
import Status from '../status'

export default class StaffExport {
  constructor() {
    this.props_ = []
    this.status_ = new Status()
    this.usedProps_ = []
    this.selectedProp_ = null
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

  view() {
    return m('staff_export', [
      m('#staff_export_status'),

      // Properties
      m('ul.list-group.list-group-flush', [
        this.usedProps_.map(prop => {
          return m('li.list-group-item', { key: prop.name }, prop.display_name)
        })
      ]),

      this.props_.length ?
        m('.input-group', [
          m('.input-group-prepend', m('button.btn.btn-outline-success', {
            type: 'button',
            onclick: () => this.onAddProp()
          }, m('i.fa.fa-plus'))),

          m('select.custom-select', {
            value: this.selectedProp_ ? this.selectedProp_.name : '',
            oninput: m.withAttr('value', value => {
              this.selectedProp_ = this.props_.find(prop => prop.name === value)
            })
          }, [
            this.props_.map(prop => {
              return m('option', {
                key: prop.name,
                value: prop.name,
                selected: this.selectedProp_.name === prop.name
              }, prop.display_name)
            })
          ]),
        ]) : null,

      // Export
      // m('button.btn-outline-dark.btn-block', { type: 'button', onclick:  }, )

    ]) // staff_export
  }
}
