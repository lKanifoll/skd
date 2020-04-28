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
    this.singleMode = false;

    this.formOptions = {
      title: 'Редактирование',
      fields: [
        new Field('privilege', 'Уровень привилегий', 'text', { pattern: /^\d+$/, errorText: 'Введите целое число' }),
        new Field('type', 'Тип карты', 'select', { values: ['Многоразовая', 'Разовая'] }),
        new Field('expire', 'Время действия', 'expire'),
        new Field('comment', 'Описание', 'text')
      ],
      formData: {
        privilege: 1,
        type: 0,
        expire: '',
        comment: ''
      },
      loading: true,
      buttonText: 'Сохранить'
    };
  }

  oninit() {
  }

  updateFormDataByCard(formData, card) {
    console.log(card);
    formData.privilege = card.privilege_;
    formData.type = +card.disposable_;
    formData.expire = card.expire_;
    formData.comment = card.comment_;
  }

  startFormLoading() {
    this.formOptions.loading = true;
    m.redraw();
  }

  stopFormLoading() {
    this.formOptions.loading = false;
    m.redraw();
  }

  oncreate() {
    m.mount(document.getElementById('cards_mass_editor_status'), this.status);
    this.cardCodes = m.route.param('card_codes');
    this.searchQuery = m.route.param('search_query');

    if (this.cardCodes) {
      this.formOptions.title += ` (Количество карт: ${this.cardCodes.length})`;
      if (this.cardCodes.length === 1) {
        CardModel.load(this.cardCodes[0]).then(card => { 
          this.singleMode = true;
          this.updateFormDataByCard(this.formOptions.formData, card);
          this.stopFormLoading();
        });
      } else this.stopFormLoading();
    } else this.stopFormLoading();
  }

  onSave() {
    this.status.clear();
  }

  view() {
    return m('#cards_mass_editor',
      m('#cards_mass_editor_status'),
      m('.row', [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => { 
              console.log(this.formOptions.formData); 
            }
          })
        ])
      ])
    );
  }
}
