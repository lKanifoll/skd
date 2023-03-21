const fs = require('fs').promises
// eslint-disable-next-line node/no-unpublished-require
const Jimp = require('jimp')

class ImageManagerModel {
    static async getFileNameList(folder) {
        return await fs.readdir(folder)
    }

    static async readFile(folder, name) {
        return await fs.readFile(folder + name, { encoding: 'utf-8' })
    }

    static getImageSizeByJimp(image) {
        return (image.bitmap.data.length / 8) / 1024 / 1024
    }

    static compressImage(image) {
        return new Promise((resolve, reject) => {
            Jimp.read(image)
                .then((image) => {
                    const image_size = ImageManagerModel.getImageSizeByJimp(image)
                    if (image_size < 1) return image.quality(95)
                    return image.resize(1440, Jimp.AUTO).quality(90)
                })
                .then(image => {
                    image.getBase64(Jimp.AUTO, (err, res) => {
                        if(!err) resolve(res)
                        else reject(err)
                    })
                })
                .catch((err) => reject(err))
        })
    }
}

module.exports = ImageManagerModel