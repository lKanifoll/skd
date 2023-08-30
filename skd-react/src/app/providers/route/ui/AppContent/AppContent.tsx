import React, { useState } from 'react';
import { Layout, Menu } from 'antd';
import { DoubleLeftOutlined, DoubleRightOutlined } from '@ant-design/icons';
import { Mods, classNames } from '@/shared/lib/classNames/classNames';
import { AppRoute } from '../AppRoute';
import Logo from '@/shared/assets/login-icon_dark.svg';
import { Button, Icon } from '@/shared/ui';
import cls from './AppContent.module.scss';

const { Header, Content, Sider } = Layout;

export const AppContent: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  const mods: Mods = {
    [cls.collapsed]: collapsed,
  }

  return (
    <Layout className={ classNames(cls.layoutWrapper, {}, []) }>
      <Sider
        collapsed={ collapsed }
        className={ classNames(cls.Sider) }
      >
        <Icon Svg={ Logo } width="100%" height={ 64 } className={ classNames(cls.logo) } />
        <Menu defaultSelectedKeys={ ['1'] } mode="inline" items={ [] } />
        <Button className={ classNames(cls.triggerBtn, mods) } onClick={ () => setCollapsed(!collapsed) }>
            {
              collapsed
                ? <DoubleRightOutlined className={ classNames(cls.arrow) } />
                : <DoubleLeftOutlined className={ classNames(cls.arrow) } />
            }
        </Button>
      </Sider>
      <Layout>
        <Header className={ classNames(cls.header) } />
        <Content style={ { margin: '0 16px' } }>
          <AppRoute />
        </Content>
      </Layout>
    </Layout>
  );
};