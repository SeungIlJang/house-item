-- 보상형 광고를 보고 받은 추가 사진 읽기 횟수. 그날의 무료 횟수(lib/limits.ts)에 더해진다.
ALTER TABLE ai_usage ADD COLUMN bonus INTEGER NOT NULL DEFAULT 0;
