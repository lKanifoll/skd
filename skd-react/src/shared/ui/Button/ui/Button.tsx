import { memo } from 'react';
import { Button as AntButton, ButtonProps } from 'antd';

interface ButtonPropType extends ButtonProps {
}

export const Button = memo((props: ButtonPropType) => {
  return (
    <AntButton { ...props } />
  )
});
