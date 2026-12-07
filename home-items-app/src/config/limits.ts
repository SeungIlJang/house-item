// 앱에서 미리 안내하는 사용량 제한. 실제 차단은 서버가 한다(worker/src/lib/limits.ts 와 같은 값이어야 한다).
export const MAX_PHOTOS_PER_ITEM = 3
/** 보상형 광고를 한 번 보면 그날 더 읽을 수 있는 사진 수 (서버의 labelReadsPerReward) */
export const LABEL_READS_PER_REWARD = 5
