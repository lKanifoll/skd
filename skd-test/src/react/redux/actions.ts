import ConfigModel from '../models/config'
import CardModel from '../models/card'

export interface Action {
  type: string,
  payload?: any
}

export const switchMenu = (menu: string): Action => { return { type: 'SWITCH_MENU', payload: menu } }
export const setMainConfig = (config: ConfigModel): Action => { return { type: 'SET_MAIN_CONFIG', payload: config } }
export const setAuthToken = (token: string): Action => { return { type: 'SET_AUTH_TOKEN', payload: token } }
export const cardsLoaded = (cards: CardModel[]): Action => { return { type: 'CARDS_LOADED', payload: cards } }
