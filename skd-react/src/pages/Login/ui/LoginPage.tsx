import { memo, useCallback } from 'react';
import { Form, notification } from 'antd';
import { Button, Icon, Input, VStack } from '@/shared/ui';
import { FormErrorType } from '@/shared/types/common';
import Logo from '@/shared/assets/login-icon.svg';

import cls from './LoginPage.module.scss';
import { useNavigate } from 'react-router-dom';
import { Footer } from 'antd/es/layout/layout';

type FieldType = {
  username: string;
  password: string;
};



const LoginPage = memo(() => {
  const navigate = useNavigate();

  const onSubmit = useCallback((values: FieldType) => {
    localStorage.setItem('auth', JSON.stringify(values));
    navigate('/');
  }, [navigate]);

  const onFailed = useCallback((errorInfo: FormErrorType<FieldType>) => {
    notification.error({ message: 'something went wrong' })
  }, []);

  return (
      <div className={ cls.LoginPage }>
        <VStack grow gap="24" className={ cls.content }>
          <Icon Svg={ Logo } width="100%" height="100%" />
          <Form
            name="login"
            className={ cls.formContent }
            labelCol={ { span: 8 } }
            wrapperCol={ { span: 16 } }
            initialValues={ { remember: true } }
            onFinish={ onSubmit }
            onFinishFailed={ onFailed }
            autoComplete="off"
          >
            <Form.Item<FieldType>
              label="Username"
              name="username"
              rules={ [{ required: true, message: 'Please input your username!' }] }
            >
              <Input />
            </Form.Item>

            <Form.Item<FieldType>
              label="Password"
              name="password"
              rules={ [{ required: true, message: 'Please input your password!' }] }
            >
              <Input type="password" maxWidth />
            </Form.Item>

            <Form.Item wrapperCol={ { span: 24 } }>
              <Button type="primary" htmlType="submit" block>
                LogIn
              </Button>
            </Form.Item>
          </Form>
        </VStack>
        <Footer style={ { textAlign: 'center' } }>R-Soft ©2023</Footer>
      </div>
)});

export default LoginPage;