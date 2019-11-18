import CardModel from '../../models/card'
import { Action } from '../actions'

interface State {
  readonly cards: CardModel[]
}

const initialState: State = {
  cards: []
}

export default function(state: State = initialState, action: Action) {
  switch (action.type) {
    case 'CARDS_LOADED': return { ...state, cards: action.payload }
    default: return state
  }
}
