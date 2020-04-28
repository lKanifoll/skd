'use strict'
import m from 'mithril';
import Status from '../status';
import Form from '../common/form';
import Field from '../../models/field';
import CardModel from '../../models/card'

export default class CardsMassEditor {
  constructor() {
    this.status = new Status();
    this.cardCodes = null;
    this.searchQuery = null;
    this.search = null;
    this.searchCursor = 0;
    this.card = null;
    this.singleMode = false;
    this.progress = 0;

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
        comment: ''
      },
      loading: true,
      buttonText: 'Сохранить'
    };
  }

  updateFormDataByCard(formData, card) {
    formData.privilege = card.privilege_;
    formData.type = +card.disposable_;
    formData.expire = card.expire_;
    formData.comment = card.comment_;
  }

  getCardDataByFormData(code, uuid, formData) {
    return {
      code: code,
      privilege: +formData.privilege,
      disposable: !!+formData.type,
      expire: +formData.expire,
      comment: formData.comment,
      user_uuid: uuid
    }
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
    this.status.error = `Ошибка при загрузке данных: ${err.message}`;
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

  async saveCard(code, cardData) {
    try {
      await CardModel.update(code, cardData);
    } catch (err) {
      this.setError(err);
    }
  }

  async saveCards(codes, formData) {
    let i = 0;
    for (let code of codes) {
      i++;
      let card = await this.loadCard(code);
      const cardData = this.getCardDataByFormData(code, card.userUuid_, formData);
      await this.saveCard(code, cardData);
      this.progress = Math.round(i * 100 / codes.length) || 1;
      m.redraw();
    }
  }

  async oncreate() {
    m.mount(document.getElementById('cards_mass_editor_status'), this.status);
    this.cardCodes = m.route.param('card_codes');
    this.searchQuery = m.route.param('search_query');
    if (this.cardCodes) {
      if (this.cardCodes.length === 1) {
        this.formOptions.title += ` карты (Код: ${this.cardCodes.length})`;
        this.singleMode = true;
        const code = this.cardCodes[0];
        let card = await this.loadCard(code);
        this.card = card;
        this.updateFormDataByCard(this.formOptions.formData, card);
        this.stopFormLoading();
      } else {
        this.formOptions.title += ` (Карт: ${this.cardCodes.length})`;
        this.stopFormLoading();
      }
    } else {
      this.search = await this.getSearch(this.searchQuery, this.searchCursor);
      this.formOptions.title += ` (Карт: ${this.search.cards.length})`;
      this.stopFormLoading();
    }
  }

  async onSubmit() {
    this.status.clear();
    if (this.singleMode) {
      this.startFormLoading();
      const cardData = this.getCardDataByFormData(this.card.code_, this.card.userUuid_, this.formOptions.formData);
      await this.saveCard(this.card.code_, cardData);
      this.stopFormLoading();
    } else {
      if (this.cardCodes) {
        await this.saveCards(this.cardCodes, this.formOptions.formData);
      } else {
        if (this.searchQuery && this.search) {
          let codes = this.search.cards.map(c => c.code_);
          await this.saveCards(codes, this.formOptions.formData);
        }
      }
    }
  }

  getProgressBar() {
    return this.progress ?
      m('.progress.mt-2.mb-2', [
        m('.progress-bar.progress-bar-striped', {
          role: 'progressbar',
          style: `width: ${this.progress}%`,
          class: this.progress >= 100 ? 'bg-success' : 'progress-bar-animated'
        }, `${this.progress}%`)
      ]) : null;
  }

  view() {
    return m('#cards_mass_editor',
      m('#cards_mass_editor_status'),
      m('.row', [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => this.onSubmit()
          })
        ])
      ]),
      m('.row', m('.col-12.col-lg-6', this.getProgressBar()))
    );
  }
}
