// 방문 확인 주소를 QR(SVG 문자열)로 만든다. 서버에서만 쓴다(브라우저 번들에 넣지 않는다).
import QRCode from 'qrcode';
import { env } from './env';

/** 방문 확인 화면의 절대 주소 */
export function checkinUrl(code: string): string {
  return `${env.appUrl}/c/${code}`;
}

export function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}
