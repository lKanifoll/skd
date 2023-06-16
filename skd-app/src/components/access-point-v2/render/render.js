import m from 'mithril'
import genUuid from 'uuid/v1'
import Util from '../../../utils/util'
import AuthService from '../../../services/auth'
// import SingleAccessPointSchema from '../../../models/access-point-v2/schemas/single-access-point'

export default class FormGenerator {
  constructor() {
    // const singleAccessPointSchema = new SingleAccessPointSchema()
    // this.formParams = singleAccessPointSchema.getSchema()
    this.point = {
      alert_state: '',
      button: '43627190-f884-11ed-bd02-89587db26973:/input/0',
      close_timeout: 5,
      identification_method: 'card',
      lock: '43627190-f884-11ed-bd02-89587db26973:/output/1',
      mode: 'default',
      name: 'ТП 7 Биометрия',
      open_sensor: '43627190-f884-11ed-bd02-89587db26973:/input/1',
      open_sensor_nc: false,
      privilege: 1,
      reader: '1234',
      remote_button: '2345',
      state: 'NORMAL',
      terra: 'Офис:5:1:inner',
      type: 'single',
      uuid: '3542ebe0-4eec-11ed-8dc9-15dddd7a70b1'
    }
  }

  async clone() {
    const name = this.point.name
    this.point.uuid = genUuid()
    this.point.name = `Новая точка прохода на основе ${name}`
    this.clearPointDevices()
    this.create22()
  }

  async save() {
    try {
      await m.request({
        method: 'PUT',
        url: `/api/v1/access_points/${this.point.type}/${this.point.uuid}`,
        data: this.point,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      this.vnode.reloadPoints()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.vnode.reloadPoints()
    }
  }

  async delete() {
    try {
      await m.request({
        method: 'DELETE',
        url: `/api/v1/access_points/${this.point.uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      const mode = this.getAccessPointsMode('table')
      this.vnode.reloadPoints()
      this.vnode.changeShownElements({ mode })
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.vnode.reloadPoints()
    }
  }

  generateHeader() {
    return m('.access-point__header', [
      m('h5.access-point__header-name', this.point.name),
      this.generateHeaderBtns()
    ])
  }

  generateHeaderBtns() {
    return m('.access-point__header-box', [
      m('button', {
        class: 'button btn btn-outline-primary',
        onclick: () => {
          this.clonePoint()
        },
        title: 'Создать новую точку прохода на основе этой'
      }, m('i.far.fa-clone')),
      m('button.btn.btn-outline-secondary', {
        title: 'Сохранить изменения',
        onclick: () => {
          this.save()
        },
      }, m('i.far.fa-save')),
      m('button.btn.btn-outline-danger', {
        title: 'Удалить',
        onclick: () => {
          this.deletePoint()
        },
      }, m('i.fas.fa-trash-alt'))
    ])
  }

  generateForm(schema) {
    const formElements = []

    for (const key in schema.properties) {
      const property = schema.properties[key]
      const div = []
      const label = m(
        'label',
        { for: key, class: 'access-point__field-name' },
        property.title
      )

      if (property.enum) {
        const options = property.enum.map((enumValue, index) => m(
          'option',
          { value: enumValue, selected: enumValue === this.point[key] },
          property.enumName[index]
        ))
        const select = m(
          'select',
          {
            name: key,
            id: key,
            class: 'access-point__field-select',
            disabled: property.disabled,
            onchange: m.withAttr('value', value => {
              this.point[key] = value
            })
          },
          options
        )
        div.push(m('div.access-point__field', label, select))
      }

      if (property['x-widget']) {
        switch (property['x-widget']) {
          case 'terra': {
            const labels = property.title.split(':')
            const values = this.point[key].split(':')
            const selects = labels.map((lbl, index) => {
              const optns = m(
                'option',
                { value: values[index] },
                values[index]
              )
              return m('.access-point__grid-field', [
                m(
                  'label',
                  { for: key, class: 'access-point__field-name' },
                  lbl
                ),
                m(
                  'select',
                  {
                    class: 'access-point__field-select',
                  },
                  optns
                )])
            })
            div.push(m('div.access-point__grid', selects))
            break
          }
          default:
            break
        }
      }

      if (property.type === 'object' && Object.keys(property.properties).length !== 0) {
        div.push([m('h6.access-point__sub-header', property.title), this.generateForm(property)])
      }

      if (property.type === 'array') {
        continue
      }

      if (property.type !== 'object' && !property.enum && !property.widget) {
        const input = m(
          'input',
          {
            type: property.type === 'boolean'
              ? 'checkbox' : property.type,
            name: key,
            id: key,
            value: this.point[key],
            class: 'access-point__field-input',
            disabled: property.disabled,
            oninput: (event => {
              this.point[key] = event.target.value
            })
          }
        )
        div.push(m('div.access-point__field', label, input))
      }

      formElements.push(div)
    }

    return formElements
  }

  view() {
    return m(
      [
        this.generateHeader(),
        m('div.access-point__body', this.generateForm())]
    )
  }

  render(shema) {
    return m('div',
      [
        this.generateHeader(),
        m('div.access-point__body', this.generateForm(shema))])
  }
}

m.mount(document.body, {
  oninit: vnode => {
    vnode.state.form = new FormGenerator(vnode)
  },
  view: vnode => m(
    'div',
    vnode.state.form
  ),
})
