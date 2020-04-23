'use strict'
import m from 'mithril';
import Status from '../status';
import Form from '../common/form.js';
import Field from '../../models/field.js';
import CardModel from '../../models/card'

export default class CardEditor {
  constructor() {
    this.status = new Status();
    this.cardCodes = null;
    this.searchQuery = null;
    this.formResult = {};
    this.title = 'Редактирование';
    this.card = null;
    this.typeValues = ['Многоразовая', 'Разовая'];
  }

  oninit() {
  }

  oncreate() {
    this.cardCodes = m.route.param('card_codes');
    this.searchQuery = m.route.param('search_query');
    if (this.cardCodes) {
      this.title += ` (Количество карт: ${this.cardCodes.length})`;
      if (this.cardCodes.length === 1) {
        CardModel.load(this.cardCodes[0]).then(c => {
          this.card = c; 
          this.renderForm();
        });
      } else this.renderForm();
    } else this.renderForm();
  }

  renderForm() {
    let elem = document.getElementById('card_editor');
    m.render(elem,
      m('.row', [
        m('.col-12.col-lg-6', [
          m(Form, {
            title: this.title,
            fields: [
              new Field('code', 'Код карты', 'text', { defaultValue: this.card?this.card.code_:'' }),
              new Field('disposable', 'Тип карты', 'select', { values: this.typeValues, defaultValue: this.card?(+this.card.disposable_):0 }),
              new Field('privilege', 'Уровень привилегий', 'text', { defaultValue: this.card?this.card.privilege_:'' }),
              new Field('expire', 'Время действия', 'text', { defaultValue: this.card?this.card.expire_:'' }),
              new Field('comment', 'Описание', 'text', { defaultValue: this.card?this.card.comment_:'' })
            ],
            result: this.formResult,
            buttonText: 'Сохранить',
            buttonClick: () => { console.log(this.formResult); }
          })
        ])
      ])
    );
  }

  view() {
    return m('#card_editor');
  }
}
