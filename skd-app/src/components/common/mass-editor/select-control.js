/* eslint-disable indent */
import m from 'mithril'
import FormControl from './form-control'

export default class SelectControl extends FormControl {
  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable

    return m('.input-group.mb-1', [
      m('.input-group-prepend', [
        this.isSelectable
          ? m('.input-group-text', [
            m('input', {
              type: 'checkbox',
              checked: this.field.checked,
              onchange: e => { this.field.checked = e.target.checked }
            })
          ])
          : null,
        m('span.input-group-text', this.field.title)
      ]),
      this.field.options.objects
        ? m('select.custom-select', {
          disabled: this.isSelectable && !this.field.checked,
          onchange: e => { this.obj[this.field.name] = e.target.value }
          }, [
          m('option', { selected: this.obj[this.field.name] === this.field.options.emptyValue }, this.field.options.emptyValue),
          this.field.options.objects.map((o) => m('option', {
            value: o[this.field.options.keyField],
            selected: o[this.field.options.keyField] === (this.obj[this.field.name] ? this.obj[this.field.name] : '')
          }, o[this.field.options.titleField]))
        ])
      : m('select.custom-select', {
        disabled: this.isSelectable && !this.field.checked,
        onchange: e => { this.obj[this.field.name] = +e.target.value }
        },
        this.field.options.values.map((val, i) => m('option', {
          value: i,
          selected: i === (this.obj[this.field.name] ? this.obj[this.field.name] : 0)
        }, val)))
    ])
  }
}
