'use strict'
import m from 'mithril';
import Form from '../common/form';
import ProgressBarControl from '../common/progress-bar-control';
import StatusForm from '../common/status-form';
import Field from '../../models/field';
import TextControl from '../common/text-control'
import SelectControl from '../common/select-control'
import ExpireControl from '../common/expire-control'
import ChecklistControl from '../common/checklist-control'
import CardModel from '../../models/card';
import asyncCatch from '../../helpers/async-catch.js';
import ProgressInfo from '../../models/progress-info';

export default class CardsMassEditor extends StatusForm {
  constructor() {
    super();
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
      isFieldsSelectable: true,
      submitButtonText: 'Сохранить'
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

  setProgress(n) {
    this.progressOptions.progress = n;
    m.redraw();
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

  async saveCards(codes, formData) {
    let i = 0;
    for (let code of codes) {
      i++;
      let {error: err} = await this.saveCard(code, formData, null);
      this.progressOptions.progress = Math.round(i * 100 / codes.length);
      this.progressOptions.info = new ProgressInfo((err) ? `Ошибка сохранения: ${err}` : `Карта с кодом ${code} сохранена`, err != null);
      m.redraw();
    }
  }

  async oncreate() {
    m.mount(document.getElementById('cards_mass_editor_status'), this.status);
    this.cardCodes = m.route.param('card_codes');
    this.searchQuery = m.route.param('search_query');

    ({result: this.extPrivileges} = await asyncCatch(CardModel.getExtPrivileges, this.status));

    this.formOptions.fields.push(new Field('ext_privileges', 'Доп.привилегии', ChecklistControl, {
      values: this.extPrivileges
    }));

    if (this.cardCodes) {
      if (this.cardCodes.length === 1) {
        const code = this.cardCodes[0];
        this.formOptions.title += ` карты (Код: ${code})`;
        this.singleMode = true;

        ({result: this.card} = await asyncCatch(CardModel.load, this.status, code));
        this.updateFormDataByCard(this.formOptions.formData, this.card);
        this.stopFormLoading();
      } else {
        this.formOptions.title += ` (Выбрано карт: ${this.cardCodes.length})`;
        this.stopFormLoading();
      }
    } else {
      if (this.searchQuery) {
        ({result: this.search} = await asyncCatch(CardModel.search, this.status, this.searchQuery, this.searchCursor));

        while (this.search.cursor > 0) {
          this.searchCursor = this.search.cursor;
          let codes = this.search.cards.map(c => c.code_);
          this.searchCodes.push(...codes);

          ({result: this.search} = await asyncCatch(CardModel.search, this.status, this.searchQuery, this.searchCursor));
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

      this.progressOptions.info = new ProgressInfo(`Сохранение карты с кодом ${this.card.code_}...`, false);
      this.setProgress(50);

      let {error: err} = await this.saveCard(this.card.code_, this.formOptions.formData, this.status);

      this.progressOptions.info = new ProgressInfo((err) ? `Ошибка сохранения: ${err}` : `Карта с кодом ${this.card.code_} сохранена.`, err != null);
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
