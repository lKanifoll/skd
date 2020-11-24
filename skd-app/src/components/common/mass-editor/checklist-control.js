import m from 'mithril'
import genUuid from 'uuid/v1'
import FormControl from './form-control'

export default class ChecklistControl extends FormControl {
  processCheckbox(elem, onchange) {
    if (elem.checked) {
      if (!(this.obj[this.field.name].includes(elem.value))) {
        this.obj[this.field.name].push(elem.value)
      }
    } else {
      const index = this.obj[this.field.name].indexOf(elem.value)
      if (index > -1) {
        this.obj[this.field.name].splice(index, 1)
      }
    }

    if (onchange) { onchange() }
  }

  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable
    this.field = vnode.attrs.field
    this.obj = vnode.attrs.fieldObject
    this.onchange = vnode.attrs.onchange

    const allDisabled = vnode.attrs.disabled
    const enabled = this.field && this.field.title

    if (enabled) { this.field.options.values.forEach(val => { val.uid = genUuid() }) }

    return (enabled)
      ? m('.checklist.mb-2', [
        m('.card', [
          m('.card-header', [
            (this.isSelectable)
              ? m('input.mr-2', {
                type: 'checkbox',
                checked: this.field.checked,
                onchange: e => { this.field.checked = e.target.checked }
              })
              : null,
            m('span', this.field.title)
          ]),
          m('.card-body', [
            this.field.options.values.map((val) => m('.checklist-item', [
              m('.checkbox-wrapper', m('input', {
                type: 'checkbox',
                disabled: allDisabled,
                id: val.uid,
                value: val.name,
                checked: this.obj[this.field.name].includes(val.name),
                onchange: e => { if (!allDisabled) this.processCheckbox(e.target, this.onchange) }
              })),
              // TODO а нельзя сделать проще через label.custom-control-label и аттрибут for?
              m('.text-wrapper', {
                onclick: () => {
                  const cb = document.getElementById(val.uid)
                  if (!allDisabled) {
                    cb.checked = !cb.checked
                    this.processCheckbox(cb, this.onchange)
                  }
                }
              }, val.description)
            ]))
          ])
        ])
      ])
      : null
  }
}
