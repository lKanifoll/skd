'use strict'
import m from 'mithril'
import DirectoryModel from '../../models/directory'

export default class StaffFilter {
  constructor() {
    this.props_ = []
    this.filterProps_ = []
    this.prop_ = null
    this.onError_ = () => {}
    this.onChange_ = () => {}
    this.filter_ = []
  }

  oninit(vnode) {
    this.filter_ = vnode.attrs.filter || []
    this.props_ = vnode.attrs.props || []
    this.dirs_ = vnode.attrs.dirs || []
    this.onError_ = vnode.attrs.on_error || (() => {})
    this.onChange_ = vnode.attrs.on_change || (() => {})

    if (this.props_.length) { this.prop_ = this.props_[0] }

    this.filterProps_ = []
    this.props_.forEach(prop => {
      prop.directory = this.dirs_.find(dir => prop.value_directory === dir.name) || new DirectoryModel()
      prop.dir_value = prop.directory.values.length ? prop.directory.values[0] : ''

      const propFilter = this.filter_.find(item => item.prop_name === prop.name)
      if (propFilter) {
        this.filterProps_.push(prop)
        prop.dir_values = propFilter.prop_values
      } else { prop.dir_values = [] }
    })
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error || (() => {})
    this.onChange_ = vnode.attrs.on_change || (() => {})

    if (this.dirs_ !== vnode.attrs.dirs || (!this.props_.length && this.props_ !== vnode.attrs.props) ||
        (!vnode.attrs.filter && this.filter_ !== vnode.attrs.filter)) {
        if (this.dirs_ !== vnode.attrs.dirs) {
          console.log('!== vnode.attrs.dirs')
        }
        if (!this.props_.length && this.props_ !== vnode.attrs.props) {
          console.log('!== vnode.attrs.props')
        }
        if (this.filter_ !== vnode.attrs.filter) {
          console.log(this.filter_)
          console.log(vnode.attrs.filter)
          console.log('!== vnode.attrs.filter')
        }
      this.oninit(vnode)
      m.redraw()
    }
  }

  onAddProp() {
    let prop = this.filterProps_.find(prop => prop.name === this.prop_.name)
    if (prop) {
      if (!prop.dir_values.find(value => value === this.prop_.dir_value)) {
        prop.dir_values.push(this.prop_.dir_value)
      }
    } else {
      prop = this.prop_.clone()
      prop.dir_values = [this.prop_.dir_value]
      this.filterProps_.push(prop)
    }

    this.onChange_(this.filterProps_.map(prop => { return { prop_name: prop.name, prop_values: prop.dir_values } }))
  }

  onRemoveFilterPropValue(prop, idx) {
    prop.dir_values.splice(idx, 1)
    if (!prop.dir_values.length) {
      this.filterProps_ = this.filterProps_.filter(item => item.name !== prop.name)
    }
    this.onChange_(this.filterProps_.map(prop => { return { prop_name: prop.name, prop_values: prop.dir_values } }))
  }

  onRemoveProp(idx) {
    this.filterProps_.splice(idx, 1)
    this.onChange_(this.filterProps_.map(prop => { return { prop_name: prop.name, prop_values: prop.dir_values } }))
  }

  view() {
    return m('', [
      m('ul.list-group.list-group-flush.mb-2', [
        this.filterProps_.length ?
          this.filterProps_.map((prop, idx) => m('li.list-group-item.d-flex.align-items-center', { key: idx }, [
            m('span.mr-4', prop.display_name),
            m('.form-inline.flex-grow-1', [
              prop.dir_values.map((value, idx) => m('h5.mx-1.my-1', m('.badge.badge-primary.badge-pill.font-weight-normal.px-3', value, m('i.fas.fa-times.ml-2', { onclick: this.onRemoveFilterPropValue.bind(this, prop, idx) }))))
            ]),
            m('button.btn.btn-sm.btn-outline-danger', { type: 'button', onclick: () => this.onRemoveProp(idx) }, m('i.far.fa-trash-alt'))
          ])) :
        m('li.list-group-item', 'Весь персонал')
      ]),

      m('.input-group', { style: this.props_.length ? '' : 'display: none' }, [
        m('.input-group-prepend', m('button.btn.btn-outline-success', {
          type: 'button',
          onclick: this.onAddProp.bind(this)
        }, m('i.fas.fa-plus'))),
        m('select.custom-select', {
          value: this.prop_ ? this.props_.name : '',
          oninput: m.withAttr('value', value => this.prop_ = value ? this.props_.find(prop => prop.name === value) || null : null)
        }, [
          this.props_.map(prop => m('option', { key: prop.name, value: prop.name, selected: this.prop_ && this.prop_.name === prop.name }, prop.display_name))
        ]),

        this.prop_ ?
          m('select.custom-select', {
            value: this.prop_.value,
            oninput: m.withAttr('value', value => this.prop_.dir_value = value)
          }, [
            this.prop_.directory ?
            this.prop_.directory.values.map(value => m('option', { key: value, value, selected: this.prop_.dir_value === value }, value)) :
            null
          ]) : null,
      ])
    ])
  }
}
