// 기기 저장소 모음. 화면에서는 여기서 불러 쓴다.
export { hydrateDeviceStores, createDeviceStore, type DeviceStore } from './createStore';
export { languageStore, setLanguage } from './language';
export { prefsStore, usePrefs, type Prefs } from './prefs';
export { favoritesStore, useFavorites } from './favorites';
export { stampsStore, useStamps, recordStamp } from './stamps';
export { checkinStore, checkinTokenFor, markCheckinDone, useCheckin, type CheckinRecord } from './checkin';
export { areaStore, useArea } from './area';
export { couponsStore, markCouponRedeemed, saveCoupon, useCoupons, type SavedCoupon } from './coupons';
