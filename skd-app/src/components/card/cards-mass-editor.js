'use strict'
import m from 'mithril';
import genUuid from 'uuid/v1';
import Status from '../status';
import Form from '../common/form';
import ProgressBarControl from '../common/progress-bar-control';
import Field from '../../models/field';
import CardModel from '../../models/card'

export default class CardsMassEditor {
  constructor() {
    this.status = new Status();
    this.cardCodes = null;
    this.searchQuery = null;
    this.searchCursor = 0;
    this.search = null;
    this.searchCodes = [];
    this.card = null;
    this.singleMode = false;
    this.extPrivileges = null;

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
      isFieldsSelectable: true,
      buttonText: 'Сохранить',
      deleteOptions: {
        enabled: false,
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
    const checkedFields = this.formOptions.fields.filter(f => f.checked);

    let cardData = {
      code: card.code_,
      user_uuid: card.userUuid_,
      privilege: card.privilege_,
      disposable: card.disposable_,
      expire: card.expire_,
      comment: card.comment_,
      ext_privileges: card.extPrivilages_
    };

    for (let f of checkedFields) {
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

  async loadExtPrivileges() {
    let res = null;
    try {
      res = await CardModel.getExtPrivileges();
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async getSearch(query, cursor) {
    let res = null;
    try {
      res = await CardModel.search(query, cursor)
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

  async saveCards(codes, formData) {
    let i = 0;
    for (let code of codes) {
      i++;
      let saveResult = await this.saveCard(code, formData);
      this.progressOptions.progress = Math.round(i * 100 / codes.length);
      this.progressOptions.info = {
        uid: genUuid(),
        text: (saveResult.error) ? `Ошибка сохранения: ${saveResult.error}` : `Карта с кодом ${code} сохранена`,
        isError: saveResult.error != null
      };
      m.redraw();
    }
  }

  async oncreate() {
    m.mount(document.getElementById('cards_mass_editor_status'), this.status);
    this.cardCodes = m.route.param('card_codes');
    this.searchQuery = m.route.param('search_query');

    this.extPrivileges = await this.loadExtPrivileges();

    this.formOptions.fields.push(new Field('ext_privileges', 'Доп.привилегии', 'checklist', {
      values: this.extPrivileges.map(ep => {
        ep.uid = genUuid();
        return ep;
      })
    }));

    if (this.cardCodes) {
      if (this.cardCodes.length === 1) {
        const code = this.cardCodes[0];
        this.formOptions.title += ` карты (Код: ${code})`;
        this.singleMode = true;
        let card = await this.loadCard(code);
        this.card = card;
        this.updateFormDataByCard(this.formOptions.formData, card);
        this.stopFormLoading();
      } else {
        this.formOptions.title += ` (Выбрано карт: ${this.cardCodes.length})`;
        this.stopFormLoading();
      }
    } else {
      if (this.searchQuery) {
        this.search = await this.getSearch(this.searchQuery, this.searchCursor);
        while (this.search.cursor > 0) {
          this.searchCursor = this.search.cursor;
          let codes = this.search.cards.map(c => c.code_);
          this.searchCodes.push(...codes);
          this.search = await this.getSearch(this.searchQuery, this.searchCursor);
        }
        let codes = this.search.cards.map(c => c.code_);
        this.searchCodes.push(...codes);
        this.formOptions.title += ` (Найдено карт: ${this.searchCodes.length})`;
        this.stopFormLoading();
      } else {
        this.formOptions.error = 'Ошибка: не выбрана ни одна из карт!';
        m.redraw();
      }
    }
  }

  async onSubmit() {
    this.status.clear();

    if (this.singleMode) {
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
    } else {
      if (this.cardCodes) {
        await this.saveCards(this.cardCodes, this.formOptions.formData);
      } else {
        if (this.searchQuery && this.searchCodes) {
          await this.saveCards(this.searchCodes, this.formOptions.formData);
        }
      }
    }
  }

  getProgressBar() {
    let progress = this.progressOptions.progress;
    
    return (progress > 0) ?
      m('.row.mt-2', { 
        //style: (progress===0)?'display:none':'opacity:'+((progress>=100)?'0':'1'), 
        //class: (progress>=100)?'op-1-3':''
        },
        m('.col-12.col-lg-6', [
          m('.card.shadow', [
            m('.card-header', m('h4', this.progressOptions.title)),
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
    return m('#cards_mass_editor', [
      m('#cards_mass_editor_status'),
      m('.row', [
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
