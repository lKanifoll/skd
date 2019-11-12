import { app, BrowserWindow } from 'electron'
import * as path from 'path'

class SkdTest {
  private static window_ : BrowserWindow | null = null

  public static createWindow() {
    this.window_ = new BrowserWindow({
      width: 1280,
      height: 720,
      webPreferences: { nodeIntegration: true, preload: path.join(__dirname, './preload.js') }
    })

    this.window_.loadFile('index.html')
    this.window_.webContents.openDevTools()
  }
}

app.on('ready', () => SkdTest.createWindow())
