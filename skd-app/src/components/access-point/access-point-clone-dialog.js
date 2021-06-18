import m from 'mithril'
import jquery from 'jquery'

export default class AccessPointCloneDialog {
  constructor() {
    this.point_ = null
    this.controllers_ = []
  }

  oninit(vnode) {
    this.point_ = vnode.attrs.point
    this.controllers_ = vnode.attrs.controllers
  }

  oncreate() {
    jquery(`#${this.point_.uuid}_clone_dialog`).modal('show')
  }

  view(vnode) {
    this.oninit(vnode)

    let name = `Сделана на основе ${this.point_.name}`
    let controller = this.controllers_.length ? this.controllers_[0] : ''

    return m('.modal', { tabindex: '-1', role: 'dialog', id: `${this.point_.uuid}_clone_dialog` }, [
      m('.modal-dialog', { role: 'document' }, [
        m('.modal-content', [
          m('.modal-header', [
            m('h5.modal-title', `Сделать новую точку на основе "${this.point_.name}"`),
            m('button.close', { type: 'button', 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
          ]),
          m('.modal-body', [

            // Set name to new point
            m('.input-group.mb-1', [
              m('.input-group-prepend', m('span.input-group-text', 'Имя')),
              m('input.form-control', {
                type: 'text',
                value: name,
                oninput: m.withAttr('value', value => { name = value })
              })
            ]),

            // Select controller to get devices from
            m('.input-group', [
              m('.input-group-prepend', m('span.input-group-text', 'Контроллер')),
              m('select.custom-select', {
                value: controller,
                onchange: m.withAttr('value', value => { controller = value })
              }, this.controllers_.map(ctl => m('option', { key: ctl, value: ctl, selected: ctl === controller }, ctl)))
            ]),
          ]), // body
          m('.modal-footer', [
            m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal' }, 'Отмена'),
            m('button.btn.btn-outline-primary', {
              type: 'button',
              onclick: event => {
                jquery(`#${this.point_.uuid}_clone_dialog`).modal('hide')
                vnode.attrs.on_submit_cb(name, controller)
                // this.cloneModel(name, controller)
                event.stopPropagation()
              }
            }, 'Создать')
          ])
        ]) // content
      ]) // dialog
    ])
  }
}
