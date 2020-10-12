'use strict'

export default class modelAlertSound {
    constructor() {
        this.soundSource_ = ''
        this.alertProcess_ = 'stop'
        this.alertDuration_ = 5 // duration of sound. 0 - repeat
        this.alertType_ = ''
        this.muted_ = true // Google Autoplay Policy
    }

    
    /** @type {string} */
    get soundSource() { return this.soundSource_ }
    
    /** @type {string} */
    get alertProcess() { return this.alertProcess_ }
    
    /** @type {integer} */
    get alertDuration() { return this.alertDuration_ }
    
    /** @type {string} */
    get alertType() { return this.alertType_ }
    
    /** @type {bool} */
    get mute() { return this.muted_ }

    
    /** @type {string} */
    set soundSource(trackName) { this.soundSource_ = '../assets/audio/'+trackName }
    
    /** @type {string} */
    set alertType(type) { 
        this.alertType_ = type
        switch (this.alertType_) {
            case 'ALERT': this.soundSource_ = '../assets/audio/alert-01.mp3'
                break;
            case 'alert02': this.soundSource_ = '../assets/audio/alert-02.mp3'
                break;
            case 'alert03': this.soundSource_ = '../assets/audio/alert-03.mp3'
                break;
                
            default: this.soundSource_ = ''
                break;
        }
    }
    
    /** @type {string} */
    set alertProcess(process) { this.alertProcess_ = process }
    
    /** @type {integer} */
    set alertDuration(duration) { this.alertDuration_ = duration }

    /** @type {bool} */
    set mute(val) { this.muted_ = val}

}