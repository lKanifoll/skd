import VpnMember from '../../../models/vpn-members'
import DoubleSelectInput from './double-select-input'

class SelectByController extends DoubleSelectInput {
  constructor() {
    super()
    this.controllerOptions_ = [{ name: 'выберите контроллер', value: '' }]
  }

  oninit(vnode) {
    super.oninit(vnode)
    const opt = this.opt_
    console.log(vnode)
    if (opt.controller && opt.controller.options) {
      this.controllerOptions_ = opt.controller.options
      this.setAttrs(opt)
    } else {
      // TODO постоянно отрабатывает, должно только раз
      // this.setAttrs(opt)
      // VpnMember.loadAll()
      //   .then(res => {
      //     if (res?.members.length) {
      //       this.controllerOptions_ = [
      //         { name: 'выберите контроллер', value: '' },
      //         ...res.members.map(model => ({ name: model.serial, value: model.serial }))
      //       ]
      //     }
      //     // console.log(res, this)
      //   })
    }
  }

  setAttrs(opt) {
    let isCustomModel = false
    if (opt.controller && opt.controller.model_prop && opt.controller.model) {
      isCustomModel = true
    }

    opt.firstSelect = {
      model: isCustomModel ? opt.controller.model : opt.model,
      model_prop: isCustomModel ? opt.controller.model_prop : 'controller',
      value: isCustomModel ? opt.controller.model[opt.controller.model_prop] : opt.model.controller,
      options: this.controllerOptions_,
      onchange: opt.controller ? opt.controller.onchange : undefined,
      disabled: opt.disabled,
      required: opt.required,
      error_text: opt.controller.error_text
    }

    opt.secondSelect = {
      model: opt.model,
      model_prop: opt.model_prop,
      value: opt.value,
      options: opt.options,
      onchange: opt.onchange,
      disabled: opt.disabled,
      required: opt.required,
      error_text: opt.error_text
    }
  }
}

export default SelectByController
