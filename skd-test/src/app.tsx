import * as React from 'react'
import * as ReactDom from 'react-dom'
import 'semantic-ui-css/semantic.css'
import { Container, Segment } from 'semantic-ui-react'
import MainMenu from './react/components/main-menu'
import AccessTest from './react/views/access-test'
import { connect, Provider } from 'react-redux'
import store from './react/redux/store'
// import StaffTest from './react/views/staff-test'
import Config from './react/views/config'
import AuthService from './react/services/auth'

interface SkdTestAppProperties {
  main_menu: string
  dispatch: Function
}

interface SkdTestAppState {
  main_menu: string | null
}

class SkdTestApp extends React.Component<SkdTestAppProperties, SkdTestAppState> {
  constructor(props: SkdTestAppProperties) {
    super(props)
    AuthService.authenticate(store.getState().mainMenu.main_config, props.dispatch)
  }

  private createView() {
    switch (this.props.main_menu) {
      case 'Конфигурация': return <Config />
      case 'Тест проходов': return <AccessTest />
      default: return <Config />
    }
  }

  public render() {
    return (
      <div>
        <Segment inverted basic><MainMenu /></Segment>
        <Container><Segment basic>{this.createView()}</Segment></Container>
      </div>
    )
  }

  public static mapStateToProps(state: any) {
    return {
      main_menu: state.mainMenu.main_menu
    }
  }
}

const App = connect(SkdTestApp.mapStateToProps)(SkdTestApp)

ReactDom.render(<Provider store={store}><App /></Provider>, document.getElementById('skd-test-app'))
