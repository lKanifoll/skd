import genUuid from 'uuid/v1';

export default class ProgressInfo {
  constructor(text, isError) {
    this.uid = genUuid();
    this.text = text;
    this.isError = isError;
    this.url = null;
  }
}