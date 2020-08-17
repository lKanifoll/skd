'use strict'
import m from 'mithril'
import BasicComponent from '../common/basic-component'
import CardForm from '../common/card-form'

export default class CollectionEditor extends BasicComponent {
  static get MODEL_PROPS_DSC() {
    return []
  }

  static get COLUMN_SIZE() { return 6 }

  constructor() {
    super()
    this.Model_ = null
    this.models_ = []
    this.newModel_ = null
  }

  oninit(vnode) {
    super.oninit(vnode)

    if (this.Model_) {
      this.newModel_ = new this.Model_()
      this.setupModelControls(this.newModel_)
    }

    this.loadModels().then(() => m.redraw())
  }

  oncreate(vnode) {
    super.oncreate(vnode)
  }

  loadModels() {
    if (!this.Model_) { return Promise.resolve() }

    return this.Model_.loadDescriptions()
      .then(() => this.Model_.loadAll())
      .then(models => {
        this.models_ = models
        this.models_.sort((a, b) => {
          if (a.name < b.name) { return -1 }
          if (a.name > b.name) { return 1 }
          return 0
        })
        this.setupAllControls()
      })
      .catch(err => this.onError(err))
  }

  setupModelControls(model) {
    model.controls = this.constructor.MODEL_PROPS_DSC.map(dsc => {
      return {
        class: dsc.Control,
        attrs: {
          name: dsc.name,
          model,
          model_prop: dsc.id,
          disabled: dsc.disabled
        }
      }
    })
  }

  setupAllControls() {
    this.models_.forEach(this.setupModelControls.bind(this))
    this.setupModelControls(this.newModel_)
  }

  onModelCreated() {
    this.models_.push(this.newModel_)
    this.newModel_ = new this.Model_()
    this.setupAllControls()
  }

  componentView() {
    return [
      m('.row', [
        this.models_.map(model => {
          return m(`.col-lg-${this.constructor.COLUMN_SIZE}.mb-3`, m(CardForm, {
            edit_form: true,
            model,
            controls: model.controls,
            path: this.componentPath_,
            name: model.name,
            on_deleted: () => this.models_ = this.models_.filter(item => item.id !== model.id)
          }))
        }),
        m('.col-lg-' + this.constructor.COLUMN_SIZE, m(CardForm, {
          model: this.newModel_,
          controls: this.newModel_.controls,
          path: this.componentPath_,
          name: this.newModel_.name,
          on_created: this.onModelCreated.bind(this)
        }))
      ])
    ]
  }
}
