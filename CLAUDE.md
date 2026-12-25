# 會議室預約助理

## 指令
- 本機執行：npm run dev，網址 http://localhost:4173
- 用假模型執行：MODEL=fake DATA_FILE=:memory: npm run dev
- 完整檢查：npm run lint && npm test && npm run e2e
- 真模型考題：npm run eval（會花錢，改到提示詞、工具或模型時才跑）

## 完成的定義
- 完整檢查全部通過，並貼出指令與輸出
- 改到畫面時，實際打開瀏覽器走一遍，附上截圖
- 老實列出沒有驗證到的部分

## 規則
- agent 只能提案，寫入預約一定要由人按確認
- 既有測試失敗時，先說明原因，不要改測試讓它通過
- 不要自己加 tests-change-ok 標籤，也不要自己合併 PR
- 查得到的事自己查，需要產品決定時才問我
