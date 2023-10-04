import m from 'mithril'

export default class Form {
  updateVars(vnode) {
    const options = vnode.attrs.formOptions
    this.title = (options && options.title) ? options.title : ''
    this.submitButtonText = (options && options.submitButtonText) ? options.submitButtonText : ''
    this.fields = (options && options.fields) ? options.fields : []
    this.formData = (options && options.formData) ? options.formData : {}
    this.loading = options && options.loading
    this.error = options && options.error
    this.isFieldsSelectable = options && options.isFieldsSelectable

    this.onsubmit = vnode.attrs.onsubmit
  }

  oninit(vnode) {
    this.updateVars(vnode)
  }

  view(vnode) {
    this.updateVars(vnode)

    return m('form.card.shadow', { onsubmit: e => { e.preventDefault(); this.onsubmit() } }, [
      m('.card-header', m('h4', this.title)),
      m('.card-body', [
        (this.error) ? m('.text-center.text-danger', this.error) : null,
        (this.loading)
          ? m('.text-center', m('.spinner-grow.text-success.m-5'))
          : this.fields.map(f => (
            m('',
              [m(f.controlClass, { field: f, fieldObject: this.formData, isSelectable: this.isFieldsSelectable }),
                f.checked && f?.second?.control && (
                  m('', m('.input-group', [
                    m('.input-group-prepend', [
                      m('span.input-group-text', 'Действие'),
                    ]),
                    m('select.custom-select', {
                      onchange: e => {
                        f.second.value = e.target.value === 'Добавить'
                      }
                    }, [
                      f.second.options.map(option => m('option', {
                        value: option,
                        selected: true
                      }, option))
                    ])
                  ]),
                  f.second.control.createTimeControl(f.second.controlData))),
              ]))),
        m('button.btn.btn-outline-success.btn-block', {
          type: 'submit',
          disabled: this.loading
        }, this.submitButtonText),
        this.dialog
      ])
    ])
  }
}
