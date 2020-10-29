'use strict';
import m from 'mithril';
import Status from '../../status';

export default class StatusForm {
  constructor() {
    this.status = new Status();
    this.formOptions = {};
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
}
