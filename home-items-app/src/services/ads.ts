// 광고 (Google AdMob). 안드로이드 앱에서만 동작하고 웹에서는 아무것도 하지 않는다.
//
// 화면에 늘 떠 있는 광고(배너)는 쓰지 않는다. 사용자가 원할 때만 보는 보상형 광고 하나만 있다:
// 하루 무료 사진 읽기 횟수를 다 썼을 때 [광고 보고 더 읽기]를 누르면 광고를 보여 주고, 끝까지 보면 횟수를 늘려 준다
// (물건 등록 화면, pages/ItemFormPage.vue).
//
// 설정:
// - 광고 단위 ID: 빌드 시 VITE_ADMOB_REWARDED_ID. 없거나 개발 빌드면 구글의 테스트 광고를 쓴다.
//   (내 앱의 실제 광고를 직접 누르면 AdMob 정책 위반이므로 개발 중에는 반드시 테스트 광고를 쓴다)
// - AdMob 앱 ID: android/app/src/main/AndroidManifest.xml 의
//   com.google.android.gms.ads.APPLICATION_ID 메타데이터. 없으면 앱이 시작하자마자 종료된다(README 참고).
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { AdMob, AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob'

// 구글이 공개한 안드로이드 보상형 테스트 광고 단위
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917'
const REAL_REWARDED_ID: string = import.meta.env.VITE_ADMOB_REWARDED_ID ?? ''
const USE_TEST_AD = !import.meta.env.PROD || !REAL_REWARDED_ID

export const adsSupported = () => Capacitor.getPlatform() === 'android'

let ready: Promise<boolean> | null = null

/** SDK 초기화와 광고 동의 확인(최초 1회). 실패하면 광고 없이 계속 쓴다. */
function init(): Promise<boolean> {
  ready ??= (async () => {
    try {
      await AdMob.initialize()
      // 유럽 등 동의가 필요한 지역에서는 구글의 동의 화면을 띄운다. AdMob 에 동의 메시지를 설정하지 않았으면 건너뛴다.
      try {
        const consent = await AdMob.requestConsentInfo()
        if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm()
      } catch (error) {
        console.warn('광고 동의 확인 건너뜀', error)
      }
      return true
    } catch (error) {
      console.warn('광고 초기화 실패', error)
      return false
    }
  })()
  return ready
}

/**
 * 보상형 광고를 불러와 보여 준다. 사용자가 끝까지 봐서 보상을 받았으면 true.
 * 광고를 불러오지 못했거나 중간에 닫았으면 false.
 */
export async function showRewardedAd(): Promise<boolean> {
  if (!adsSupported() || !(await init())) return false
  const handles: PluginListenerHandle[] = []
  try {
    let earned = false
    let close: () => void = () => {}
    const closed = new Promise<void>((resolve) => (close = resolve))
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true }))
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => close()))
    handles.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => close()))
    await AdMob.prepareRewardVideoAd({ adId: USE_TEST_AD ? TEST_REWARDED_ID : REAL_REWARDED_ID, isTesting: USE_TEST_AD })
    // 광고가 닫힐 때까지 기다린다(보상은 닫히기 전에 Rewarded 로 먼저 알려 온다).
    void AdMob.showRewardVideoAd().catch(() => close())
    await closed
    return earned
  } catch (error) {
    console.warn('보상형 광고 실패', error)
    return false
  } finally {
    handles.forEach((h) => void h.remove())
  }
}
