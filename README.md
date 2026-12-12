# 身後事通｜香港身後事辦理指南（HK After-Passing Guide）

給香港家屬在手機上快速查閱的身後事辦理指南：按時間列出程序、可勾選清單、官方參考連結，以及主要地點的交通資料。

> **免責聲明**：本網站資料僅供參考，不構成法律意見，一切以有關政府部門及機構的最新公布為準。

## 特點
- 純靜態（HTML + CSS + 原生 JavaScript），無 build step，部署於 GitHub Pages
- 手機優先：360px 無橫向捲動、觸控目標至少 44px、底部導覽列、深色模式、列印樣式
- 階段時間線＋可勾選清單（進度只存於裝置的 localStorage，不上傳）
- 站內搜尋、Web Share API 分享、複製地址、Google Maps 公共交通路線
- PWA：首次開啟後可離線閱讀（`sw.js`）
- 每項內容均附官方來源（`source`）及核實日期（`verifiedAt`）；未能核實的標示「待核實」

## 檔案結構
```
index.html               單頁應用外殼
assets/css/style.css     樣式（含深色模式、列印）
assets/js/app.js         路由、渲染、清單、搜尋
assets/icons/            圖示
data/steps.json          程序（階段→項目）、FAQ、文件清單、通知信範本
data/places.json         地點、出發點、交通
data/sources.json        官方來源（id → org / title / url / verifiedAt）
sw.js                    Service Worker（離線快取）
manifest.webmanifest     PWA 設定
scripts/check-links.mjs  連結及核實日期檢查
```

## 如何更新資料
只需修改 `data/*.json`，毋須改程式碼。

1. **核實**：到官方網頁（gov.hk、immd.gov.hk、fehd.gov.hk、ha.org.hk、judiciary.hk 等）確認內容。
2. **來源**：在 `data/sources.json` 新增或更新來源，`verifiedAt` 寫核實當日（`YYYY-MM-DD`）。
3. **內容**：
   - 程序：`data/steps.json` → `phases[].items[]`。欄位：`id`、`title`、`scenarios`（`hospital`／`home`／`coroner`，`null` 代表全部適用）、`text`、`points`、`sources`（來源 id 陣列）、`verifiedAt`、`status`（`verified`／`partial`／`pending`）、`pendingNote`。
   - 地點：`data/places.json` → `places[]`。未核實的地址或交通，設 `addrStatus`／`addrEnStatus`／`transportStatus` 為 `pending`。
   - 來源互相矛盾時，兩者並列寫入，不要自行取捨；無法核實的寫「待核實」。
4. **更新日期**：修改 `data/steps.json` 的 `meta.lastVerified`（顯示於頁頂）。
5. **離線快取**：把 `sw.js` 的 `VERSION` 加 1（例如 `hkapg-v2`），否則已安裝的手機可能繼續顯示舊版。
6. **檢查**：
   ```bash
   node scripts/check-links.mjs
   ```
   會檢查所有 URL 是否 HTTP 200，列出超過 90 日未核實的項目及所有「待核實」項目（Node 18 或以上）。

## 本機預覽
```bash
python3 -m http.server 8000
```
然後開啟 http://localhost:8000/

## 私隱
- 不設登入、不收集、不上傳任何個人資料；沒有第三方分析或字體。
- repo 及網站內不得加入任何個人資料（亡者姓名、身份證號碼、住址、電話）。通知信範本只用［ ］佔位。

## 授權
內容整理自香港政府及有關機構公開資料，版權屬原機構所有；請以原文為準。
