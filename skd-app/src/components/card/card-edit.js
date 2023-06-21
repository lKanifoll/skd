import m from 'mithril'
import StaffModel from '../../models/staff'
import VisitorsModel from '../../models/visitor'
import IdentifierModel from '../../models/identifier'
import CardForm from '../common/card-form'
import BasicComponent from '../common/basic-component'
import TextInput from '../common/controls/text-input'
import NumberInput from '../common/controls/number-input'
import BooleanSelect from '../common/controls/boolean-select'
import LinkControl from '../common/controls/link-control'
import Checkbox from '../common/controls/checkbox'
import ChecklistInput from '../common/controls/checklist-input'
import DateInput from '../common/controls/date-input'
import QrBarCode from '../qr-bar-code'
import DownloadCanvasButton from '../download-button'
import PrintCanvasButton from '../print-button'

export default class CardEdit extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'card_edit_form'
    this.componentPath_ = '/cards'
    this.identifier = new IdentifierModel()

    this.controls_ = [
      { class: NumberInput, attrs: { model_prop: 'privilege', name: 'Уровень привилегий' } },
      {
        class: BooleanSelect,
        attrs: {
          model_prop: 'disposable', name: 'Категория', true_name: 'Разовый', false_name: 'Многоразовый'
        }
      },
      {
        class: DateInput,
        attrs: {
          model_prop: 'active_from', label: 'Действует с', min_date: 'active_from', max_date: 'active_to'
        }
      },
      {
        class: DateInput,
        attrs: {
          model_prop: 'active_to', label: 'По', min_date: 'active_from', max_date: 'active_to'
        }
      },
      {
        class: TextInput,
        attrs: {
          model_prop: 'comment', name: 'Описание'
        }
      },
      { class: LinkControl, attrs: { model_prop: 'user_uuid', name: 'Пользователь', text: 'не привязана' } }
    ]
  }

  async oninit(vnode) {
    super.oninit(vnode)
    try {
      const code = m.route.param('code')
      this.identifier = await IdentifierModel.load(code)
      if (!this.identifier.format || this.identifier.format === 'card') {
        await IdentifierModel.getExtPrivileges()
        this.controls_.push({
          class: ChecklistInput,
          attrs: {
            model_prop: 'ext_privileges',
            name: 'Дополнительные привилегии',
            options: IdentifierModel.EXT_PRIVILEGES.map(priv => ({ value: priv.name, name: priv.description }))
          }
        })
      } else {
        this.controls_.push(
          {
            class: Checkbox,
            attrs: {
              model_prop: 'no_expire_delete',
              label: 'Не удалять по истечению срока',
            }
          },
          {
            class: QrBarCode,
            attrs: {
              format: this.identifier.format,
              code: this.identifier.code
            }
          },
          {
            class: PrintCanvasButton,
            attrs: {
              id: 'qr_bar_code',
              format: this.identifier.format
            }
          },
          {
            class: DownloadCanvasButton,
            attrs: {
              id: 'qr_bar_code',
              pic_name: `code_${this.identifier.code}`
            }
          },
        )
      }

      if (this.identifier.user_uuid) {
        const uuid = this.identifier.user_uuid
        const isVisitor = this.identifier.user_type === 'visitor'
        const ctl = this.controls_.find(item => item.attrs.model_prop === 'user_uuid')
        ctl.attrs.link = `/${isVisitor ? 'visitor' : 'employee'}/${uuid}`
        ctl.attrs.text = uuid
        try {
          const user = isVisitor ? await VisitorsModel.load(uuid) : await StaffModel.load(uuid)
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
        model: this.identifier,
        name: `#${this.identifier.code}`,
        edit_form: true,
        controls: this.controls_,
        deleteDialog: {
          redirect: '/cards/list'
        },
      })
    ])
  }
}
