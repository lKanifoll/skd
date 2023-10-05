import m from 'mithril'
// import validator from 'validator'
import Status from '../status'
import NotificationChannelModel from '../../models/notification-channel'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
// import DeviceModel from '../../models/device'
// import AccessPoints from '../../models/access-point-v2/access-point'
// import CustomDialog from '../common/custom-dialog'

export default class SkdNotification {
  constructor() {
    this.notifications_ = []
    this.isChannelSettings = true
    this.controllers = []
    this.status_ = new Status()
    this.newNotificationChanel = new NotificationChannelModel()
    this.channels = []
    this.loading_ = false
    this.selfSerial = ''

    this.deleteDialog_ = {
      header: 'Вы действительно хотите удалить оповещение?',
      body: null
    }
  }

  oncreate() {
    m.mount(document.getElementById('skd_notifications_status'), this.status_)
  }

  async oninit() {
    const members = await m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    this.controllers = members.vpn_members.map(({ serial }) => serial)
    this.selfSerial = members.self
    this.newNotificationChanel.controller = this.selfSerial
    this.channels = await NotificationChannelModel.loadAll()
  }

  onremove() {
    m.mount(document.getElementById('skd_notifications_status'), null)
  }

  // validate(notification) {
  //   if (notification.error_code && (notification.error_code < 4001 || notification.error_code > 4999)) {
  //     return false
  //   }

  //   if (!notification.state_description) {
  //     return false
  //   }

  //   return true
  // }

  createChannelForm(channel) {
    const isNew = channel.id === this.newNotificationChanel.id
    return m('form.card.mb-4.card-profile-point', {
      onsubmit: async (event) => {
        event.preventDefault()
        if (isNew) {
          channel.create()
          this.channels.push(this.newNotificationChanel)
          this.newNotificationChanel = new NotificationChannelModel()
          this.newNotificationChanel.controller = this.selfSerial
        } else {
          channel.save()
        }
      }
    }, [
      m('.card-header.d-flex.justify-content-end', [
        isNew
          ? m('button.btn.btn-outline-success', { type: 'submit' }, channel.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-plus'))
          : m('', [
            m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', {
              type: 'button',
              onclick: () => {
                channel.delete()
                this.channels = this.channels.filter(item => channel.id !== item.id)
              }
            }, channel.deleting ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
          ])
      ]),
      m('.card-body', [

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Наименование')),
          m('input.form-control', {
            type: 'text',
            placeholder: 'Наименование',
            value: channel.name,
            onchange: m.withAttr('value', value => { channel.name = value })
          }),
          // m('.invalid-feedback', 'Код ошибки должен быть числом в пределах от 4001 до 4999'),
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Контроллер')),
          m('select.custom-select', {
            value: channel.controller,
            onchange: m.withAttr('value', value => { channel.controller = value })
          }, this.controllers.map((serial) => m('option', { value: serial }, serial)))
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Канал оповещения')),
          m('select.custom-select', {
            value: channel.type,
            onchange: m.withAttr('value', value => { channel.type = value })
          }, [
            m('option', { value: 'TELEGRAM' }, 'Telegram'),
            m('option', { value: 'SMS' }, 'sms'),
            m('option', { value: 'EMAIL' }, 'Email')

          ])
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя Бота')),
          m('input.form-control', {
            type: 'text',
            placeholder: 'Имя Бота',
            value: channel.botName,
            readonly: true
          }),
          // m('.invalid-feedback', 'Код ошибки должен быть числом в пределах от 4001 до 4999'),
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Токен Бота')),
          m('input.form-control', {
            type: 'text',
            placeholder: 'Токен Бота',
            value: channel.token,
            onchange: m.withAttr('value', value => { channel.token = value })
          }),
          // m('.invalid-feedback', 'Код ошибки должен быть числом в пределах от 4001 до 4999'),
        ]),

        // this.createDevicesList(notification),

      ]) // card-body
    ]) // form
  }

  view() {
    return m('', [
      m('#skd_notifications_status'),
      m('.row-xl-3.d-flex.mb-4', [
        m('.border.p-3', 'Настройка каналов'),
        m('.border.p-3.ml-3', 'Настройка событий'),
      ]),

      this.isChannelSettings
        ? m('.row', [m('.col-xl-6', this.createChannelForm(this.newNotificationChanel)),
          this.channels.map((channel) => m('.col-xl-6', this.createChannelForm(channel)))
        ]) : null
    ])
  }
}
