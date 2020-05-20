'use strict'
import m from 'mithril'

export default class ZonesSelect {
  constructor(vnode) {
    this.selected_ = []
    this.items_ = []
    this.label_ = ''
    this.select_ = ''

    
		this.onSelectItem_ = () => {}

    this.oninit(vnode)
  }

  oninit(vnode) {
    this.items_ = vnode.attrs.items || []
    this.selected_ = vnode.attrs.selected_items || []
    this.label_ = vnode.attrs.label || ''

    if (!this.select_ || !this.items_.length) {
      this.select_ = this.items_.length ? this.items_[0] : ''
    }
    this.onSelectItem_ = vnode.attrs.on_select_input || (() => {})
  }

  oncreate(vnode) {
    this.oninit(vnode)
  }

  onupdate(vnode) {
    if (this.items_ !== vnode.attrs.items || this.selected_ !== vnode.attrs.selected_items || this.label_ !== vnode.attrs.label) {
      m.redraw()
    }

    this.oninit(vnode)

    if (!this.items_.find(item => item === this.select_)) {
      this.select_ = this.items_.length ? this.items_[0] : ''
    }
  }

  onAddSelected() {
    this.selected_.push(this.select_)
    const idx = this.items_.findIndex(item => item === this.select_)
    this.items_.splice(idx, 1)
    this.select_ = this.items_.length ? this.items_[0] : ''
    this.onSelectItem_()
  }
  
  onRemoveSelected(idx) {
    const [item] = this.selected_.splice(idx, 1)
    this.items_.unshift(item)
    this.select_ = item
    this.onSelectItem_()
  }

  view() {
    return m('', [
      m('ul.list-group.list-group-flush.mb-2', [
        m('li.list-group-item.d-flex.align-items-center', [
          m('span.mr-4', this.label_),
          m('.form-inline.flex-grow-1', [
            this.selected_.map((select, idx) => {
              return m('h5.mx-1.my-1', m('.badge.badge-primary.badge-pill.font-weight-normal.px-3', select, m('i.fas.fa-times.ml-2', { onclick: this.onRemoveSelected.bind(this, idx) })))
            })
          ]),
          m('button.btn.btn-outline-danger.btn-sm', { type:  'button', onclick: () => { this.items_.push(...this.selected_); this.selected_.length = 0 } }, m('i.far.fa-trash-alt'))
        ])
      ]),

      m('.input-group', { style: this.items_.length ? '' : 'display: none' }, [
        m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'button', onclick: this.onAddSelected.bind(this) }, m('i.fas.fa-plus'))),
        m('select.custom-select', {
          value: this.select_,
          onchange: m.withAttr('value', value => this.select_ = value)
        }, [
          this.items_.map(item => m('option', { key: item, value: item, selected: this.select_ === item }, item))
        ])
      ])

    ]) //
  }
}
