// import m from 'mithril'
// import jquery from 'jquery'
//
// export default class AccessPointCloneDialog {
//   constructor() {
//     this.point_ = null
//     this.controllers_ = []
//     this.controller_ = ''
//     this.name_ = ''
//   }
//
//   oninit(vnode) {
//     this.point_ = vnode.attrs.point
//     this.controllers_ = vnode.attrs.controllers
//     this.controller_ = this.controllers_.length ? this.controllers_[0] : ''
//     this.name_ = `Сделана на основе ${this.point_.name}`
//   }
//
//   oncreate() {
//     jquery(`#${this.point_.uuid}_clone_dialog`).modal('show')
//   }
//
//   view(vnode) {
//     this.point_ = vnode.attrs.point
//     this.controllers_ = vnode.attrs.controllers
//
//     return m('.modal', { tabindex: '-1', role: 'dialog', id: `${this.point_.uuid}_clone_dialog` }, [
//       m('.modal-dialog', { role: 'document' }, [
//         m('.modal-content', [
//           m('.modal-header', [
//             m('h5.modal-title', `Сделать новую точку на основе "${this.point_.name}"`),
//             m('button.close', { type: 'button', 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
//           ]),
//           m('.modal-body', [
//
//             // Set name to new point
//             m('.input-group.mb-1', [
//               m('.input-group-prepend', m('span.input-group-text', 'Имя')),
//               m('input.form-control', {
//                 type: 'text',
//                 value: this.name_,
//                 oninput: m.withAttr('value', value => { this.name_ = value })
//               })
//             ]),
//
//             // Select controller to get devices from
//             m('.input-group', [
//               m('.input-group-prepend', m('span.input-group-text', 'Контроллер')),
//               m('select.custom-select', {
//                 value: this.controller_,
//                 onchange: m.withAttr('value', value => { this.controller_ = value })
//               }, this.controllers_.map(ctl => m('option', { key: ctl, value: ctl, selected: ctl === this.controller_ }, ctl)))
//             ]),
//           ]), // body
//           m('.modal-footer', [
//             m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal' }, 'Отмена'),
//             m('button.btn.btn-outline-primary', {
//               type: 'button',
//               onclick: event => {
//                 jquery(`#${this.point_.uuid}_clone_dialog`).modal('hide')
//                 vnode.attrs.on_submit_cb(this.name_, this.controller_)
//                 event.stopPropagation()
//               }
//             }, 'Создать')
//           ])
//         ]) // content
//       ]) // dialog
//     ])
//   }
// }
