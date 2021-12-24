import m from 'mithril'
import Form from '../common/mass-editor/form'
import ProgressBarControl from '../common/mass-editor/progress-bar-control'
import StatusForm from '../common/mass-editor/status-form'
import Field from '../../models/field'
import TextControl from '../common/mass-editor/text-control'
import SelectControl from '../common/mass-editor/select-control'
import ExpireControl from '../common/mass-editor/expire-control'
import ChecklistControl from '../common/mass-editor/checklist-control'
import CardModel from '../../models/card'
import ProgressInfo from '../../models/progress-info'

export default class CardsMassEditor extends StatusForm {
  constructor() {
    super()
    this.cardCodes = null
    this.searchQuery = null
    this.cardsCount_ = 0
    this.extPrivileges = null

    this.formOptions = {
      title: this.localized_.cardEditorFormTitle,
      fields: [
        new Field('privilege', this.localized_.cardEditorPrivilegeLabel, TextControl, { pattern: /^\d+$/, errorText: this.localized_.cardEditorPrivilegeInvalidFeedback }),
        new Field('type', this.localized_.cardEditorDisposableLabel, SelectControl, { values: [this.localized_.cardDisposableFalse, this.localized_.cardDisposableTrue] }),
        new Field('expire', this.localized_.cardExpireInputLabel, ExpireControl),
        new Field('comment', this.localized_.cardCommentInputLabel, TextControl)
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
      submitButtonText: this.localized_.globalButtonSave
    }

    this.progressOptions = {
      progress: 0,
      info: null,
      title: this.localized_.progressStatusSave
    }
  }

  setCardDataByFormData(card) {
    const checkedFields = this.formOptions.fields.filter(f => f.checked)
    const formData = this.formOptions.formData

    for (const f of checkedFields) {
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
  }

  async saveCards() {
    let i = 0
    for (const code of this.cardCodes) {
      try {
        const card = await CardModel.load(code)
        this.setCardDataByFormData(card)
        await card.save()
        this.progressOptions.progress = Math.round((++i * 100) / this.cardCodes.length)
        this.progressOptions.info = new ProgressInfo(this.localized_.cardEditorProgressSave.replace('#####', code), false)
      } catch (err) {
        this.progressOptions.info = new ProgressInfo(`${this.localized_.statusErrorSave}: ${err}`, true)
      }
      m.redraw()
    }
  }

  async saveSearchCards() {
    let res = {}
    let i = 0
    do {
      try {
        res = await CardModel.search(this.searchQuery, res.cursor)
      } catch (err) {
        this.status.error = `${this.localized_.cardEditorErrorSearch}: ${err.message}`
        return
      }
      i = await this.updateCardsData(res.cards, i)
    } while (res.cursor)
  }

  async saveAll() {
    let cards = []
    for (let page = 1, i = 0; ; ++page) {
      try {
        cards = await CardModel.loadPage(page)
      } catch (err) {
        this.status.error = `${this.localized_.cardEditorLoad}: ${err.message}`
        return
      }
      if (!cards.length) { break }
      i = await this.updateCardsData(cards, i)
    }
  }

  async updateCardsData(cards, counter) {
    for (const card of cards) {
      try {
        this.setCardDataByFormData(card)
        this.progressOptions.progress = Math.round((++counter * 100) / this.cardsCount_)
        await card.save()
        this.progressOptions.info = new ProgressInfo(this.localized_.cardEditorProgressSave.replace('#####', card.code), false)
      } catch (err) {
        this.progressOptions.info = new ProgressInfo(`${this.localized_.statusErrorSave}: ${err}`, true)
      }
      m.redraw()
    }

    return counter
  }

  async oncreate() {
    m.mount(document.getElementById('cards_mass_editor_status'), this.status)
    this.cardCodes = m.route.param('card_codes')
    this.searchQuery = m.route.param('search_query')

    try {
      await CardModel.loadDescriptions()
    } catch (err) {
      this.status_.error = `${this.localized_.cardEditorErrorLoadExtPrivilege}: ${err.message}`
    }

    this.formOptions.fields.push(new Field('ext_privileges', this.localized_.cardEditorExtPrivilege, ChecklistControl, {
      values: CardModel.EXT_PRIVILEGES
    }))

    try {
      if (this.cardCodes) {
        this.formOptions.title += ` (${this.localized_.cardEditorSelectCount}: ${this.cardCodes.length})`
        this.cardsCount_ = this.cardCodes.length
        this.stopFormLoading()
      } else if (this.searchQuery) {
        let search = null
        search = await CardModel.search(this.searchQuery)
        this.cardsCount_ = search.count || 0
        this.formOptions.title += ` (${this.localized_.cardEditorFound}: ${this.cardsCount_})`
        this.stopFormLoading()
      } else {
        this.cardsCount_ = await CardModel.count()
        this.cardsCount_ = this.cardsCount_ || 0
        this.formOptions.title += ` (${this.localized_.cardEditorSelectCount}: ${this.cardsCount_})`
        this.stopFormLoading()
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/cards/list' }); return }
      this.status.error = `${this.localized_.cardEditorLoadData}: ${err.message}`
    }
  }

  async onSubmit() {
    this.status.clear()
    if (!this.cardsCount_) { return }

    this.progressOptions = {
      progress: 0,
      info: null,
      title: this.localized_.progressStatusSave
    }

    if (this.cardCodes) {
      await this.saveCards()
    } else if (this.searchQuery) {
      await this.saveSearchCards()
    } else {
      await this.saveAll()
    }
  }

  getProgressBar() {
    const progress = this.progressOptions.progress

    return (progress > 0)
      ? m('.row.mt-2', m('.col-12.col-lg-6', [
        m('.card.shadow', [
          m('.card-header', m('h4', this.progressOptions.title)),
          m('.card-body', [
            m(ProgressBarControl, { progressOptions: this.progressOptions })
          ])
        ])
      ]))
      : null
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
    ])
  }
}
