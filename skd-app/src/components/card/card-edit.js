import m from 'mithril'
import StaffModel from '../../models/staff'
import CardModel from '../../models/card'
import CardForm from '../common/card-form'
import BasicComponent from '../common/basic-component'
import TextInput from '../common/controls/text-input'
import NumberInput from '../common/controls/number-input'
import BooleanSelect from '../common/controls/boolean-select'
import LinkControl from '../common/controls/link-control'
import ChecklistInput from '../common/controls/checklist-input'
import ExpireInput from '../common/controls/expire-input'

export default class CardEdit extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'card_edit_form'
    this.componentPath_ = '/cards'
    this.card_ = new CardModel()

    this.controls_ = [
      { class: NumberInput, attrs: { model_prop: 'privilege', name: 'Уровень привилегий' } },
      {
        class: BooleanSelect,
        attrs: {
          model_prop: 'disposable', name: 'Тип', true_name: 'Разовая', false_name: 'Многоразовая'
        }
      },
      { class: ExpireInput, attrs: { model_prop: 'expire', name: 'Время действия' } },
      { class: TextInput, attrs: { model_prop: 'comment', name: 'Описание' } },
      { class: LinkControl, attrs: { model_prop: 'user_uuid', name: 'Пользователь', text: 'не привязана' } }
    ]
  }

  async oninit(vnode) {
    super.oninit(vnode)

    try {
      await CardModel.getExtPrivileges()
      this.controls_.push({
        class: ChecklistInput,
        attrs: {
          model_prop: 'ext_privileges',
          name: 'Дополнительные привилегии',
          options: CardModel.EXT_PRIVILEGES.map(priv => ({ value: priv.name, name: priv.description }))
        }
      })

      const code = m.route.param('code')
      this.card_ = await CardModel.load(code)
      if (this.card_.user_uuid) {
        const ctl = this.controls_.find(item => item.attrs.model_prop === 'user_uuid')
        ctl.attrs.link = `/employee/${this.card_.user_uuid}`
        ctl.attrs.text = this.card_.user_uuid
        try {
          const user = await StaffModel.load(this.card_.user_uuid)
          ctl.attrs.text = user.full_name
        } catch (err) {
          if (err.status !== 404) { throw err }
        }
      }
    } catch (err) {
      this.onError(err)
    }
  }

  componentView() {
    return m('.', { style: { width: '640px' } }, [
      m(CardForm, {
        model: this.card_,
        name: `#${this.card_.code}`,
        edit_form: true,
        controls: this.controls_,
        deleteDialog: {
          redirect: '/cards/list'
        },
      })
    ])
  }
}
