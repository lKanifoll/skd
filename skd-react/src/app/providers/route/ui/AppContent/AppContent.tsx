import React, { useState } from 'react';
import { Layout, Menu } from 'antd';
import { Mods, classNames } from '@/shared/lib/classNames/classNames';
import { AppRoute } from '../AppRoute';
import Logo from '@/shared/assets/login-icon_dark.svg';
import { Icon } from '@/shared/ui';
import cls from './AppContent.module.scss';

const { Header, Content, Sider } = Layout;

export const AppContent: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  const mods: Mods = {
    [cls.lightSider]: true, // theme === light
  }

  return (
    <Layout className={ classNames(cls.layoutWrapper, {}, []) }>
      <Sider collapsible
             collapsed={ collapsed }
             onCollapse={ (value) => setCollapsed(value) }
             className={ classNames(cls.Sider, mods) }
      >
        <Icon Svg={ Logo } width="100%" height={ 64 } className={ classNames(cls.logo) } />
        <Menu theme="light" defaultSelectedKeys={ ['1'] } mode="inline" items={ [] } />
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