import m from 'mithril'
import { DateTime } from 'luxon'
import SearchInput from './controls/search-input'
import DateTimeInput from '../date-time/date-time-input'
import Localized from '../../models/localiztion'

/** Это заготовка для контрола */
class DropdownList {
  constructor() {
    this.localized_ = new Localized()
    this.filters_ = {
      employeeName: '',
      employeeUuid: '',
      date: '',
    }

    this.leaveFilters = e => {
      if (this.filtersDropdown_?.classList.contains('show') && !this.filtersDropdownContainer_.contains(e.target)) {
        this.filtersDropdown_.classList.remove('show')
      }
    }
  }

  oncreate() {
    this.filtersDropdownContainer_ = document.getElementById('filters-dropdown-container')
    this.filtersDropdown_ = document.getElementById('filters-dropdown')
    document.addEventListener('mouseup', this.leaveFilters)
  }

  onremove() {
    document.removeEventListener('mouseup', this.leaveFilters)
  }

  view() {
    const state = this.filters_
    const filtersDropdown = this.filtersDropdown_

    return m('.custom-list-dropdown.dropdown#filters-dropdown-container', [
      m('button.btn.btn-outline-secondary.d-flex', {
        id: 'dropdownMenuButton',
        'data-toggle': 'dropdown',
        'aria-labelledby': 'dropdownMenuButton',
        'aria-haspopup': false,
        onclick: () => { filtersDropdown.classList.add('show') }
      }, [
        m('.mr-2', m('i.fas.fa-filter')),
        this.localized_.formFilterLabel
      ]),
      m('.custom-list-dropdown-menu.dropdown-menu.shadow#filters-dropdown', [
        m('.col.my-2', { style: 'min-width: 450px;' }, [
          m('.d-flex.align-items-center.justify-content-start', [
            m('.font-weight-bolder.col-sm-4', this.localized_.formFilterSelectEmployeeLabel),
            m(
              '.col-sm-8',
              m(SearchInput, {
                model: this.filters_,
                model_prop: 'employeeUuid',
                text_model_prop: 'employeeName',
                optionValueProp: 'uuid',
                optionDisplayProp: 'full_name',
                // selectedStyle: 'color: #495057; background-color: #e9ecef; border-color: #ced4da;',
                // onclick: () => { this.loadCardsByFilters() },
                oninput: event => {
                  if (state.employeeUuid && !event.target.value.length) {
                    state.employeeUuid = ''
                    // this.loadCardsByFilters()
                  }
                },
                onclear: () => {
                  state.employeeUuid = ''
                  state.employeeName = ''
                  // this.loadCardsByFilters()
                }
              })
            ),
          ]),
          m('.dropdown-divider'),

          m('.d-flex.align-items-center.justify-content-start', [
            m('.font-weight-bolder.col-sm-4', this.localized_.formFilterDateLabel),
            m('.col-sm-8', m(DateTimeInput, {
              date_time: state.date ? DateTime.fromFormat(state.date, 'dd.MM.yyyy') : undefined,
              mode: 'date',
              on_change: dt => {
                state.date = dt.toFormat('dd.MM.yyyy')
                // this.loadCardsByFilters()
              }
            }))
          ]),
          m('.dropdown-divider'),

          m('.d-flex.align-items-center.justify-content-between.mt-3', [
            m('', m('button.btn.btn-outline-danger', {
              onclick: () => {
                this.clearFilters()
                this.loadCardsByFilters()
                filtersDropdown.classList.remove('show')
              }
            }, this.localized_.formFilterButtonClean)),
            m('.d-flex.align-items-center.justify-content-end', [
              m('button.btn.btn-outline-secondary.mr-2', {
                onclick: () => { filtersDropdown.classList.remove('show') }
              }, this.localized_.formFilterButtonCancel),
              m('button.btn.btn-outline-primary', {
                onclick: () => {
                  this.loadCardsByFilters()
                  filtersDropdown.classList.remove('show')
                }
              }, this.localized_.formButtonFilterAcept),
            ]),
          ])
        ])
      ])
    ])
  }
}

export default DropdownList
