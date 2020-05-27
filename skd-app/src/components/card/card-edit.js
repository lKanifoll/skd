'use strict'
import m from 'mithril';
import genUuid from 'uuid/v1';
import StaffModel from '../../models/staff';
import Status from '../status';
import Form from '../common/form';
import ProgressBarControl from '../common/progress-bar-control';
import Field from '../../models/field';
import CardModel from '../../models/card'

export default class CardEdit {
  constructor() {
    this.card = null;
    this.status = new Status();

    this.formOptions = {
      title: 'Редактирование',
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
      buttonText: 'Сохранить',
      deleteOptions: {
        enabled: true,
        question: '',
        ondelete: null
      }
    };

    this.progressOptions = {
      progress: 0,
      info: null,
      title: 'Сохранение'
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

  startFormLoading() {
    this.formOptions.loading = true;
    m.redraw();
  }

  stopFormLoading() {
    this.formOptions.loading = false;
    m.redraw();
  }

  setError(err) {
    this.status.error = `Ошибка: ${err.message}`;
  }

  setProgress(n) {
    this.progressOptions.progress = n;
    m.redraw();
  }

  async loadEmployee(uid) {
    let res = null;
    try {
      res = await StaffModel.load(uid);
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async loadExtPrivileges() {
    let res = null;
    try {
      res = await CardModel.getExtPrivileges();
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async loadCard(code) {
    let res = null;
    try {
      res = await CardModel.load(code);
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async deleteCard(card) {
    let res = { 
      error: null
    };
    try {
      await card.delete();
    } catch (err) {
      res.error = err;
    }
    return res;
  }

  async saveCard(code, formData) {
    let res = { 
      card: null, 
      error: null
    };
    try {
      const card = await this.loadCard(code);
      res.card = card;
      const cardData = this.getCardDataByFormData(card, formData);
      await CardModel.update(code, cardData);
    } catch (err) {
      res.error = err;
    }
    return res;
  }

  async onDelete() {
    this.progressOptions.title = 'Удаление';
    this.setProgress(0);

    this.progressOptions.info = {
      uid: genUuid(),
      text: `Удаление карты с кодом ${this.card.code_}...`,
      isError: false
    };
    this.setProgress(50);

    let delResult = await this.deleteCard(this.card);

    this.progressOptions.info = {
      uid: genUuid(),
      text: (delResult.error) ? `Ошибка удаления: ${delResult.error}` : `Карта с кодом ${this.card.code_} удалена.`,
      isError: delResult.error != null
    };
    this.setProgress(100);
  }

  async oncreate() {
    m.mount(document.getElementById('card_edit_status'), this.status);
    const code = m.route.param('code')
    this.formOptions.title += ` карты #${code}`;

    this.extPrivileges = await this.loadExtPrivileges();

    this.card = await this.loadCard(code);

    let employee = null;
    
    if (this.card.user_uuid)
      employee = await this.loadEmployee(this.card.user_uuid);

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

    this.formOptions.deleteOptions.question = `Вы действительно хотите удалить карту #${this.card.code_}?`;
    this.formOptions.deleteOptions.ondelete = () => this.onDelete();

    this.updateFormDataByCard(this.formOptions.formData, this.card);
    this.stopFormLoading();
  }

  async onSubmit() {
    this.setProgress(0);

    this.progressOptions.info = {
      uid: genUuid(),
      text: `Сохранение карты с кодом ${this.card.code_}...`,
      isError: false
    };
    this.setProgress(50);

    let saveResult = await this.saveCard(this.card.code_, this.formOptions.formData);

    this.progressOptions.info = {
      uid: genUuid(),
      text: (saveResult.error) ? `Ошибка сохранения: ${saveResult.error}` : `Карта с кодом ${this.card.code_} сохранена.`,
      isError: saveResult.error != null
    };
    this.setProgress(100);
  }

  getProgressBar() {
    let progress = this.progressOptions.progress;

    return (progress > 0) ?
      m('.row.mt-2',
        m('.col-12.col-lg-6', [
          m('.card.shadow', [
            m('.card-header', m('h5', this.progressOptions.title)),
            m('.card-body', [
              m(ProgressBarControl, {
                progressOptions: this.progressOptions
              })
            ])
          ])
        ])
      ): null;
  }

  view() {
    let progress = this.progressOptions.progress;
    let title = this.progressOptions.title;
    let afterOptions = { };

    if (title === 'Удаление') afterOptions = {
      style: 'opacity:'+((progress>=100)?'0':'1'), 
      class: (progress>=100)?'op-1-3':''
    };

    return m('#card_edit', [
      m('#card_edit_status'),
      m('.row', afterOptions, [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => this.onSubmit()
          })
        ])
      ]),
      this.getProgressBar()
    ]);
  }
}
