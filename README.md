# 身後事通｜香港身後事辦理指南（HK After-Passing Guide）

給香港家屬在手機上快速查閱的身後事辦理指南：按時間列出程序、可勾選清單、官方參考連結，以及主要地點的交通資料。

> **免責聲明**：本網站資料僅供參考，不構成法律意見，一切以有關政府部門及機構的最新公布為準。

## 特點
- 純靜態（HTML + CSS + 原生 JavaScript），無 build step，部署於 GitHub Pages
- 手機優先：360px 無橫向捲動、觸控目標至少 44px、底部導覽列（首頁、步驟、地點、習俗、更多）、列印樣式
- 電腦版：闊度 ≥ 1024px 改為左側導覽欄；≥ 1280px 再加右側欄（本頁目錄、步驟完成進度、社署熱線）
- 顯示設定（「更多」頁）：外觀（跟隨系統／淺色／深色）及 6 套色調（石板灰藍〔預設〕、墨黑素白、檀木暖褐、松柏墨綠、鈦金屬、午夜）
- 階段時間線＋可勾選清單（進度只存於裝置的 localStorage，不上傳）；摺疊項目有可中途反轉的開合動畫，系統設定「減少動態效果」時即時開合
- 「回到最頂」：手機向下捲動令導覽列收細時，於其右側出現圓鈕；電腦版在右下角
- 站內搜尋（頂部放大鏡）、分享面板（當前頁 QR Code、系統分享、複製連結）、複製地址、Google Maps 公共交通路線
- 「重要日子」（步驟頁頂）：輸入離世日期後，按日期列出各項限期、星期幾及尚餘日數，每行可展開看計法及前往步驟；相關步驟標題下亦顯示限期標籤；可下載 .ics 日曆檔（只含未過期限期，前一日上午 9 時提醒，在本機產生）；首頁顯示下一個限期。離世日期只存於 localStorage
- 「祭祀與習俗」頁：各階段物品及化寶規定，坊間說法另行標示；各段參考來源可摺疊（預設收起）
- PWA：首次開啟後可離線閱讀（`sw.js`）
- 每項內容均附官方來源（`source`）及核實日期（`verifiedAt`）；未能核實的標示「待核實」

## 檔案結構
```
index.html               單頁應用外殼
assets/css/style.css     樣式（含深色模式、列印）
assets/js/app.js         路由、渲染、清單、搜尋、顯示設定、分享面板
assets/js/qrcode.min.js  QR Code 產生器（qrcode-generator 2.0.4，MIT 授權，按分享鍵時才載入）
assets/icons/            圖示（icon.svg 為原稿；PNG 由 SVG 轉出）
data/steps.json          程序（階段→項目）、FAQ、文件清單、通知信範本、祭祀與習俗（rites）
data/places.json         地點、出發點、交通
data/sources.json        官方來源（id → org / title / url / verifiedAt）
data/evidence.json       覆核紀錄：每項內容的來源、原文摘錄及覆核結果（網站不載入）
research/                專題研究紀錄（hui-hun-ye：回魂夜各種計法；hui-hun-ye-ganzhi：干支／八字推算方法；網站不載入）
sw.js                    Service Worker（離線快取）
manifest.webmanifest     PWA 設定
scripts/check-links.mjs  連結及核實日期檢查
```

## 如何更新資料
只需修改 `data/*.json`，毋須改程式碼。

1. **核實**：到官方網頁（gov.hk、immd.gov.hk、fehd.gov.hk、ha.org.hk、judiciary.hk 等）確認內容。
2. **來源**：在 `data/sources.json` 新增或更新來源，`verifiedAt` 寫核實當日（`YYYY-MM-DD`）。
3. **內容**：
   - 程序：`data/steps.json` → `phases[].items[]`。欄位：`id`、`title`、`scenarios`（`hospital`／`home`／`coroner`，`null` 代表全部適用；情境名稱在 `meta.scenarios`，`short` 為篩選列上的短標籤）、`text`、`points`、`sources`（來源 id 陣列）、`verifiedAt`、`status`（`verified`／`partial`／`pending`）、`pendingNote`。
   - 地點：`data/places.json` → `places[]`。未核實的地址或交通，設 `addrStatus`／`addrEnStatus`／`transportStatus` 為 `pending`；未有列出路線、只請用戶按「開啟公共交通路線」查詢的，設為 `unlisted`。
     `places.json` 為人手排版（陣列寫成一行），請以局部文字替換修改，不要整份重新序列化。
   - 祭祀與習俗：`data/steps.json` → `rites.stages[].items[]`。欄位：`name`、`text`、`sources`、`status`：
     `verified`（有官方或機構來源）、`pending`（待核實）、`community`（只有傳媒或坊間說法，顯示「待核實・坊間說法」）、`conflict`（來源說法不一，於 `text` 並列兩方）。
     段落的來源標題會自動判斷：來源 id 以 `gia_`、`fehd_`、`twghs_`、`fsd_`、`ha_` 開頭以外的，標題會改為「參考來源（部分非官方）」。新增其他官方來源前綴時，需同步修改 `app.js` 內 `viewMore` 的 rites 部分（`/^(gia|fehd|twghs|fsd|ha)_/`）。
   - 重要日子：`data/steps.json` → `deadlines`。`items[]` 欄位：`step`（對應步驟 id）、`label`、`n` 及 `unit`（`d` 日／`m` 公曆月）、`law`（法例期限才設 `true`：最後一天遇公眾假日會顯示順延日子）、`start`（「由該日開始」類，例如殮房收費）、`basis`（依據說明）。
     計法按《釋義及通則條例》第 71 條：離世當日不計；月份無對應日子時取該月最後一日。主要日子一律顯示未順延的原定日子。
     `holidays` 為公眾假期（不含星期日，星期日由程式另計），取自 1823 公眾假期資料，`holidaysTo` 為資料涵蓋的最後一天；**每年須加入下一年的假期**並更新 `holidaysTo`，超出範圍時頁面只按星期日計算順延並註明。
   - 來源互相矛盾時，兩者並列寫入，不要自行取捨；無法核實的寫「待核實」。
   - 覆核紀錄：`data/evidence.json` 記錄每項內容（`claims[]`：`id`、`claim`、`sources`、`evidence`〔來源 id 及原文摘錄；`method: image` 表示以圖像閱讀〕、`result`、`note`、`checkedAt`）。`result`：`consistent` 與來源一致、`changed` 來源已更新並已改正、`conflict` 來源矛盾並列、`pending` 待核實、`unverifiable` 該次未能重新存取來源。修改內容後，請同步更新對應紀錄；全站覆核時整份重建。摘錄不得包含個人資料（私人手提電話、職員姓名）。
4. **更新日期**：修改 `data/steps.json` 的 `meta.lastVerified`（顯示於頁頂）。
5. **離線快取**：任何檔案有改動，都要把 `sw.js` 的 `VERSION` 加 1（例如 `hkapg-v22` → `hkapg-v23`），否則已安裝的手機可能繼續顯示舊版。新增需要離線使用的檔案時，同時加入 `SHELL` 清單。
6. **檢查**：
   ```bash
   node scripts/check-links.mjs
   ```
   會檢查所有 URL 是否 HTTP 200，列出超過 90 日未核實的項目及所有「待核實」項目（Node 18 或以上）。
   有防機械人保護（例如 Cloudflare、SiteGround captcha）的網站會回應 403 或 202，可在 `scripts/check-links.mjs` 的 `BOT_PROTECTED` 加入主機名稱及人手核實日期；人手核實超過 90 日會再次列為失敗。

## 本機預覽
```bash
python3 -m http.server 8000
```
然後開啟 http://localhost:8000/

## 私隱
- 不設登入、不收集、不上傳任何個人資料；剔選進度、離世日期及顯示設定只存於裝置的 localStorage，可在頁面清除；沒有第三方分析或字體。
- repo 及網站內不得加入任何個人資料（亡者姓名、身份證號碼、住址、電話）。通知信範本只用［ ］佔位。

## 授權
內容整理自香港政府及有關機構公開資料，版權屬原機構所有；請以原文為準。
