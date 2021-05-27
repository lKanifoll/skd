import m from 'mithril'
import FormControl from './form-control'

export default class TextControl extends FormControl {
  view(vnode) {
    this.isError = this.field.options && this.field.options.pattern && !this.field.options.pattern.test(this.obj[this.field.name])
    this.isWarning = this.field.options && this.field.options.isWarning ? this.field.options.isWarning : false
    this.errorText = (this.field.options && this.field.options.errorText) ? this.field.options.errorText : ''
    this.warningText = (this.field.options && this.field.options.warningText) ? this.field.options.warningText : ''
    this.isSelectable = vnode.attrs.isSelectable

    return m('.mb-1', [
      m('.input-group', {
        class: (this.obj[this.field.name] && this.isError) || ((!this.obj[this.field.name] || !this.field.checked) && this.isWarning) ? 'is-invalid' : ''
      }, [
        m('.input-group-prepend', [
          (this.isSelectable)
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
        m(`input.form-control${(this.obj[this.field.name] && this.isError) || ((!this.obj[this.field.name] || !this.field.checked) && this.isWarning) ? '.is-invalid' : ''}`, {
          type: 'text',
          disabled: this.isSelectable && !this.field.checked,
          value: this.obj[this.field.name] ? this.obj[this.field.name] : '',
          oninput: e => { this.obj[this.field.name] = e.target.value }
        }),
      ]),
      (this.obj[this.field.name] && this.isError) || ((!this.obj[this.field.name] || !this.field.checked) && this.isWarning)
        ? m('.invalid-feedback.text-right', this.obj[this.field.name] && this.field.checked ? this.errorText : this.warningText)
        : null,
    ])
  }
}
