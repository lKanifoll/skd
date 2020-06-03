'use strict'
import m from 'mithril';
import genUuid from 'uuid/v1';
import StaffModel from '../../models/staff';
import Form from '../common/form';
import StatusForm from '../common/status-form';
import Field from '../../models/field';
import CardModel from '../../models/card'
import asyncCatch from '../../helpers/async-catch.js';

export default class CardEdit extends StatusForm {
  constructor() {
    super();
    this.card = null;
    this.state = null;
    this.extPrivileges = null;

    this.formOptions = {
      title: '',
      fields: [
        new Field('privilege', 'Уровень привилегий', 'text', { pattern: /^\d+$/, errorText: 'Введите целое число' }),
        new Field('type', 'Тип карты', 'select', { values: ['Многоразовая', 'Разовая'] }),
        new Field('expire', 'Время действия', 'expire'),
        new Field('comment', 'Описание', 'text')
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
        enabled: true,
        onsave: null
      },

      deleteOptions: {
        enabled: true,
        question: '',
        ondelete: null
      }
    };
  }

  updateFormDataByCard(formData, card) {
    formData.privilege = card.privilege_;
    formData.type = +card.disposable_;
    formData.expire = card.expire_;
    formData.comment = card.comment_;
    formData.ext_privileges = card.extPrivilages_;
  }

  getCardDataByFormData(card, formData) {
    let cardData = {
      code: card.code_,
      user_uuid: card.userUuid_,
      privilege: card.privilege_,
      disposable: card.disposable_,
      expire: card.expire_,
      comment: card.comment_,
      ext_privileges: card.extPrivilages_
    };

    for (let f of this.formOptions.fields) {
      switch (f.name) {
        case 'privilege':
          cardData.privilege = +formData.privilege;
          break;
        case 'type':
          cardData.disposable = !!+formData.type;
          break;
        case 'expire':
          cardData.expire = +formData.expire;
          break;
        case 'comment':
          cardData.comment = formData.comment;
          break;
        case 'ext_privileges':
          cardData.ext_privileges = formData.ext_privileges;
          break;
        default:
      }
    }

    return cardData;
  }

  async saveCard(code, formData, status) {
    let res = { 
      card: null, 
      error: null
    };
    try {
      ({result: res.card} = await asyncCatch(CardModel.load, status, code));
      const cardData = this.getCardDataByFormData(res.card, formData);
      await CardModel.update(code, cardData);
    } catch (err) {
      res.error = err;
    }
    return res;
  }

  async onSave() {
    this.status.clear();
    this.state = 'saving';
    let {error: err} = await this.saveCard(this.card.code_, this.formOptions.formData, this.status);
    this.state = (err != null) ? 'saving_error' : 'successfull_saving';
    m.redraw();
  }

  async onDelete() {
    this.status.clear();
    this.state = 'deletion';
    let {error: err} = await asyncCatch(() => this.card.delete(), this.status);
    this.state = (err != null) ? 'deletion_error' : 'successfull_deletion';
    m.redraw();
  }

  async oncreate() {
    m.mount(document.getElementById('card_edit_status'), this.status);

    const code = m.route.param('code')
    this.formOptions.title = `#${code}`;

    ({result: this.extPrivileges} = await asyncCatch(CardModel.getExtPrivileges, this.status));

    ({result: this.card} = await asyncCatch(CardModel.load, this.status, code));

    let employee = null;
    
    if (this.card.user_uuid)
      ({result: employee} = await asyncCatch(StaffModel.load, this.status, this.card.user_uuid));

    this.formOptions.fields.push(new Field('user_uid', 'Пользователь', 'url', { 
      url: (employee)?`/employee/${employee.uuid}`:'', 
      text: (employee)?employee.full_name:'не привязана'
    }));

    this.formOptions.fields.push(new Field('ext_privileges', 'Доп.привилегии', 'checklist', {
      values: this.extPrivileges.map(ep => {
        ep.uid = genUuid();
        return ep;
      })
    }));

    this.formOptions.saveOptions.onsave = () => this.onSave();

    this.formOptions.deleteOptions.question = `Вы действительно хотите удалить карту #${this.card.code_}?`;
    this.formOptions.deleteOptions.ondelete = () => this.onDelete();

    this.updateFormDataByCard(this.formOptions.formData, this.card);
    this.stopFormLoading();
  }

  view() {
    let afterOptions = { };

    if (this.state === 'successfull_deletion') afterOptions = {
      style: 'opacity:0', 
      class: 'op-1-3'
    };

    return m('#card_edit', [
      m('#card_edit_status'),
      m('.row', afterOptions, [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: ()=>{}
          })
        ])
      ])
    ]);
  }
}
