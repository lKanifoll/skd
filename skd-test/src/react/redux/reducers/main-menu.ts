import MainConfig from '../../models/config'
import { Action } from '../actions'

interface State {
  readonly main_menu: string,
  readonly main_config: MainConfig,
  readonly auth_token: string
}

const initialState : State = {
  main_menu: 'Конфигурация',
  main_config: new MainConfig(),
  auth_token: ''
}

export default function(state : State = initialState, action: Action) : State {
  switch (action.type) {
    case 'SWITCH_MENU': return { ...state, main_menu: action.payload }
    case 'SET_MAIN_CONFIG': return { ...state, main_config: action.payload }
    case 'SET_AUTH_TOKEN': return { ...state, auth_token: action.payload }
    default: return state
  }
}
