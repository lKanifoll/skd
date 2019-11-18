import * as React from 'react'
import { Form, Button, Segment, Message } from 'semantic-ui-react'
import ConfigModel from '../models/config'
import { connect } from 'react-redux'
import { setMainConfig } from '../redux/actions'
import AuthService from '../services/auth'

interface ConfigProps {
  main_config: ConfigModel
  auth_token: string,
  dispatch: Function
}

interface ConfigState {
  config: ConfigModel,
  token: string,
  error?: string
}

class Config extends React.Component<ConfigProps, ConfigState> {
  constructor(readonly props : ConfigProps) {
    super(props)
    this.state = { config: props.main_config || new ConfigModel(), token: props.auth_token }
  }

  private onApply() : void {
    this.props.dispatch(setMainConfig(this.state.config))

    AuthService.authenticate(this.state.config, this.props.dispatch)
      .then(token => {
        this.setState({ config: this.state.config, token: token, error: '' })
      })
      .catch(err => {
        this.setState({ config: this.state.config, token: '', error: err.message })
      })
  }

  private onHost(value: string) {
    this.state.config.host = value
    this.setState({ config: this.state.config })
  }

  private onLogin(value: string) {
    this.state.config.login = value
    this.setState({ config: this.state.config })
  }

  private onPassword(value: string) {
    this.state.config.password = value
    this.setState({ config: this.state.config })
  }

  public render() {
    return (
      <Segment style={{ maxWidth: '550px' }}>
        {this.state.error ? <Message negative>{this.state.error}</Message> : null}
        <Form onSubmit={event => { event.preventDefault(); this.onApply() }}>
          <Form.Field>
            <label>Адрес</label>
            <input placeholder='Адрес контроллера' type='text' value={this.state.config.host} onChange={event => this.onHost(event.target.value)} />
          </Form.Field>
          <Form.Field>
            <label>Логин</label>
            <input placeholder='Логин СКД' type='text' value={this.state.config.login} onChange={event => this.onLogin(event.target.value)}/>
          </Form.Field>
          <Form.Field>
            <label>Пароль</label>
            <input placeholder='Пароль СКД' type='password' value={this.state.config.password} onChange={event => this.onPassword(event.target.value)} />
          </Form.Field>
          {this.props.auth_token ? <Message positive><Message.Header>Токен получен</Message.Header></Message> : null}
          <Button type='submit'>Установить</Button>
        </Form>
      </Segment>
    )
  }

  public static mapStateToProps(state: any) {
    return {
      main_config: state.mainMenu.main_config,
      auth_token: state.mainMenu.auth_token
    }
  }
}

export default connect(Config.mapStateToProps)(Config)
