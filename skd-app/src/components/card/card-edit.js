'use strict'
import m from 'mithril'
import StaffModel from '../../models/staff'
import EditForm from '../common/edit-form'
import StatusForm from '../common/status-form'
import Field from '../../models/field'
import CardModel from '../../models/card'
import asyncCatch from '../../helpers/async-catch.js'
import TextControl from '../common/text-control'
import SelectControl from '../common/select-control'
import ExpireControl from '../common/expire-control'
import UrlControl from '../common/url-control'
import ChecklistControl from '../common/checklist-control'

export default class CardEdit extends StatusForm {
  constructor() {
    super()
    this.card = null
    this.state = null
    this.extPrivileges = null

    this.formOptions = {
      title: '',
      fields: [
        new Field('privilege', 'Уровень привилегий', TextControl, { pattern: /^\d+$/, errorText: 'Введите целое число' }),
        new Field('type', 'Тип карты', SelectControl, { values: ['Многоразовая', 'Разовая'] }),
        new Field('expire', 'Время действия', ExpireControl),
        new Field('comment', 'Описание', TextControl)
      ],
      formData: {
        code: '1',
        privilege: 1,
        type: 0,
        expire: '',
        comment: '',
        ext_privileges: []
      },
      loading: true,
      error: null,
      isFieldsSelectable: false,
      submitButtonText: null,

      saveOptions: {
        onsave: null
      },

      deleteOptions: {
        question: '',
        ondelete: null
      }
    }
  }

  updateFormDataByCard(formData, card) {
    formData.privilege = card.privilege_
    formData.type = +card.disposable_
    formData.expire = card.expire_
    formData.comment = card.comment_
    formData.ext_privileges = card.extPrivilages_
  }

  fillCardByFormData(card, formData) {
    for (let f of this.formOptions.fields) {
      switch (f.name) {
        case 'privilege':
          card.privilege = +formData.privilege
          break
        case 'type':
          card.disposable = !!+formData.type
          break
        case 'expire':
          card.expire = +formData.expire
          break
        case 'comment':
          card.comment = formData.comment
          break
        case 'ext_privileges':
          card.ext_privileges = formData.ext_privileges
          break
        default:
      }
    }

    return card
  }

  async onSave() {
    try {
      this.saving_ = true
      this.status.clear()
      this.fillCardByFormData(this.card, this.formOptions.formData)
      await this.card.save()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/card/' + this.card.code }) }
      this.status.error = `Не удалось сохранить данные карты: ${err.message}`
    }

    this.saving_ = false
    m.redraw()
  }

  onDelete() {
    this.status.clear()
    this.deleting_ = true
    this.card.delete()
      .then(m.route.set('/cards'))
      .catch(err => {
        this.deleting_ = false
        if (err.status === 401) { return m.route.set('/login', { redirect: '/card/' + this.card.code }) }
        this.status.error = `Не удалось удалить карту: ${err.message}`
      })
  }

  async oncreate() {
    m.mount(document.getElementById('card_edit_status'), this.status)

    const code = m.route.param('code')
    this.formOptions.title = `#${code}`;

    ({result: this.extPrivileges} = await asyncCatch(CardModel.getExtPrivileges, this.status));

    ({result: this.card} = await asyncCatch(CardModel.load, this.status, code))

    let employee = null

    if (this.card.user_uuid)
      ({result: employee} = await asyncCatch(StaffModel.load, this.status, this.card.user_uuid))

    this.formOptions.fields.push(new Field('user_uid', 'Пользователь', UrlControl, {
      url: (employee)?`/employee/${employee.uuid}`:'',
      text: (employee)?employee.full_name:'не привязана'
    }))

    this.formOptions.fields.push(new Field('ext_privileges', 'Доп.привилегии', ChecklistControl, {
      values: this.extPrivileges
    }))

    this.formOptions.saveOptions.onsave = () => this.onSave()

    this.formOptions.deleteOptions.question = `Вы действительно хотите удалить карту #${this.card.code}?`
    this.formOptions.deleteOptions.ondelete = () => this.onDelete()

    this.updateFormDataByCard(this.formOptions.formData, this.card)
    this.stopFormLoading()
  }

  view() {
    let afterOptions = { }

    if (this.state === 'successfull_deletion') afterOptions = {
      style: 'opacity:0',
      class: 'op-1-3'
    }

    return m('#card_edit', [
      m('#card_edit_status'),
      m('.row', afterOptions, [
        m('.col-12.col-lg-6', [
          m(EditForm, { formOptions: this.formOptions })
        ])
      ])
    ])
  }
}
