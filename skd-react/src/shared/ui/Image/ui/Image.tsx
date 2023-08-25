import { memo } from 'react'
import { Image as AntImage, ImageProps } from 'antd';

interface ImagePropsType extends ImageProps {

}

export const Image = memo((props: ImagePropsType) => {
  return (
    <AntImage { ...props } />
  )
})
