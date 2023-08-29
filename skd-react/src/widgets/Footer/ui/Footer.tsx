import { PropsWithChildren, memo } from 'react'
import { Footer as AntFooter } from 'antd/es/layout/layout';
import { classNames } from '@/shared/lib/classNames/classNames';

import cls from './Footer.module.scss';

type AntFooterType = typeof AntFooter;

type FooterPropTypes = Partial<AntFooterType> & {
    className?: string;
}

export const Footer = memo((props: PropsWithChildren<FooterPropTypes>) => {
    const { className, children, ...other } = props;

    return (
        <AntFooter className={ classNames(cls.Footer, {}, [className]) } { ...other } >
            { children }
        </AntFooter>
    )
});
