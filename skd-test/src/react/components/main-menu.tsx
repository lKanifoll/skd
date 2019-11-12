import * as React from 'react'
import { Menu } from 'semantic-ui-react'
import { connect } from 'react-redux'
import { switchMenu } from '../redux/actions'

interface MainMenuProperties {
  menu?: string
  dispatch?: any
}

class MainMenu extends React.Component<MainMenuProperties, MainMenuProperties> {
  private static menus_: string[] = ['Конфигурация', 'Тест проходов',]

  constructor(readonly props: MainMenuProperties) {
    super(props)
    const menu = props.menu && MainMenu.menus_.find(menu => menu === props.menu) ? props.menu : MainMenu.menus_[0]
    this.state = { menu }
  }

  private onSelectMenu(menu: string) {
    this.setState({ menu: menu && MainMenu.menus_.find(menu => menu === menu) ? menu : MainMenu.menus_[0] })
    this.props.dispatch(switchMenu(menu))
  }

  public render() {
    return (
      <Menu secondary size='large' inverted pointing>
        {MainMenu.menus_.map(menu => <Menu.Item key={menu} name={menu} active={this.state.menu === menu} onClick={() => this.onSelectMenu(menu)}/>)}
      </Menu>
    )
  }
}

export default connect()(MainMenu)
