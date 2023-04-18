import m from 'mithril'

export default class ZonesSelect {
  constructor(vnode) {
    this.selected_ = []
    this.items_ = []
    this.label_ = ''
    this.select_ = null
    this.validate_ = false
    this.isValid_ = true
    this.oninit(vnode)
  }

  oninit(vnode) {
    this.items_ = vnode.attrs.items || []
    this.selected_ = vnode.attrs.selected_items || []
    this.label_ = vnode.attrs.label || ''

    this.select_ = this.items_.length ? 0 : null
    this.validate_ = !!vnode.attrs.validate
    if (this.validate_) {
      this.isValid_ = this.selected_.length > 0
    } else {
      this.isValid_ = true
    }
  }

  onupdate(vnode) {
    if (this.items_ !== vnode.attrs.items || this.selected_ !== vnode.attrs.selected_items || this.label_ !== vnode.attrs.label || this.validate_ !== vnode.attrs.validate) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  onAddSelected() {
    if (this.select_ === null) { return }
    this.selected_.push(this.items_[this.select_])
    this.items_.splice(this.select_, 1)
    this.select_ = this.items_.length ? 0 : null
    this.isValid_ = true
  }

  onRemoveSelected(idx) {
    const [item] = this.selected_.splice(idx, 1)
    this.items_.unshift(item)
    this.select_ = 0
    if (this.validate_) {
      this.isValid_ = this.selected_.length > 0
    }
  }

  view() {
    if (this.select_ && this.items_.length < this.select_) { this.select_ = this.items_.length ? 0 : null }
    if (!this.select_ && this.items_.length) { this.select_ = 0 }

    return m('', [
      m('ul.list-group.list-group-flush.mb-2', [
        m('li.list-group-item.d-flex.align-items-center', [
          m('span.mr-4', this.label_),
          m('.form-inline.flex-grow-1', [
            this.selected_.map((select, idx) => m('h5.mx-1.my-1', m('.badge.badge-primary.badge-pill.font-weight-normal.px-3', select, m('i.fas.fa-times.ml-2', { onclick: this.onRemoveSelected.bind(this, idx) }))))
          ]),
          this.selected_.length !== 0 ? m('button.btn.btn-outline-danger.btn-sm', {
            type: 'button',
            onclick: () => {
              this.items_.push(...this.selected_)
              this.selected_.length = 0
              if (this.validate_) {
                this.isValid_ = false
              }
            }
          }, m('i.far.fa-trash-alt')) : null
        ])
      ]),

      m('.input-group', { style: this.items_.length ? '' : 'display: none' }, [
        m('.input-group-prepend', m('button.btn', { type: 'button', onclick: this.onAddSelected.bind(this), class: this.isValid_ ? 'btn-outline-success' : 'btn-outline-danger', }, m('i.fas.fa-plus'))),
        m('select.custom-select', {
          disabled: this.items_.length === 0 || this.select_ === null,
          class: this.isValid_ ? '' : 'is-invalid',
          value: this.select_ === null ? '' : this.items_[this.select_],
          onchange: event => { this.select_ = this.items_.length ? this.items_.indexOf(event.target.value) : null },
          required: true
        }, [
          this.items_.map((item, idx) => m('option', { key: item, value: item, selected: this.select_ === idx }, item))
        ])
      ]),
      // this.isValid_ ? null : m('.invalid-feedback', { style: 'display: block;' }, 'Выберите хотя бы одну зону')
    ])
  }
}
