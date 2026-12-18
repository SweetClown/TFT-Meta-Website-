# SweetClown TFT 

以 React、Vite 和 JavaScript 建立的 TFT 陣容推薦網站。陣容清單與統計以 OP.GG 官方陣容列表為主；後端另透過 OP.GG MCP 取得物品目錄和英雄出裝資料，清洗後提供給前端。

## 開始使用

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

需要 Node.js 20.19+（20.x）或 22.12+。開發模式會同時啟動 Vite 網站和 Node API。

## 環境設定
- `NODE_ENV`、`HOST`、`PORT`：執行環境及後端監聽位址。預設開發模式綁定 `127.0.0.1`，正式模式綁定 `0.0.0.0`；部署時請透過平台設定 `NODE_ENV=production` 和適當的監聽位址。
- Vite 預設將 `/api` 代理至 `127.0.0.1` 的 `PORT`；後端使用其他可連線位址時，可用 `API_PROXY_TARGET` 指定完整網址。
- `ENABLE_MCP_DEBUG` 和 `VITE_ENABLE_MCP_DEBUG`：本機除錯開關。正式環境不要啟用；前端 `VITE_` 變數會公開給瀏覽器，不能存放密鑰。
- `API_RATE_LIMIT`、`API_RATE_WINDOW_MS`、`API_RATE_CLIENT_LIMIT`、`API_CONCURRENCY_LIMIT`：調整單一程序的 API 限流及並發上限。
- `CACHE_*_TTL_MS`：調整各類快取時間，單位為毫秒。完整名稱及預設值見範例檔。

## 專案結構

- `src/App.jsx`：頁面狀態、搜尋篩選及整體版面。
- `src/components/`：陣容卡片、英雄、棋盤、出裝和海克斯等 React 元件。
- `src/hooks/useCompositionDetails.js`：展開陣容時載入詳情、英雄資料與裝備。
- `src/services/compositionService.js`：瀏覽器呼叫後端 API。
- `server/index.js`：HTTP 啟動及 API 路由。
- `server/services/`：陣容、英雄、OP.GG 資料解析與正規化。
- `server/cache.js`、`server/upstream.js`、`server/apiSecurity.js`：快取、上游連線及限流。
- `server/config.js`、`server/staticFiles.js`：共用設定與靜態檔案。

## OP.GG MCP

- 官方 MCP 端點：`https://mcp-api.op.gg/mcp`
- `.mcp.json` 註冊 OP.GG 的 TFT 工具，供相容的 Copilot 工作區使用；首次使用時請在 VS Code 檢查並信任伺服器。
- 網站 API 以 `@modelcontextprotocol/sdk` 連線，不需要 Riot API key 或本機 OP.GG MCP 套件。
- 陣容清單從 OP.GG 官方 Meta Trends 陣容頁取得；物品目錄與英雄出裝使用 `tft_list_item_combinations` 和 `tft_get_champion_item_build`。
- 原始 MCP 陣容除錯功能預設關閉，正式模式一律停用。如已確認適用授權，僅在本機開發時可分別設定後端 `ENABLE_MCP_DEBUG=1` 與前端 `VITE_ENABLE_MCP_DEBUG=true` 來啟用；不可對外公開除錯路由。
- 後端把陣容、樣本統計、棋子站位和裝備 ID 正規化為前端資料模型；棋子名稱使用繁體中文，羈絆名稱與啟動人數包含繁中對照；裝備名稱從繁體中文物品目錄映射。
- 棋子與裝備圖片使用 OP.GG 圖片 CDN；棋子費用從 OP.GG 英雄頁按需取得並快取 12 小時。費用框依 1–5 費使用白、綠、藍、紫、金色，7 費使用彩虹色；其他 5 費以上沿用金色。費用資料缺失時會顯示備援名稱，不會把星等誤當費用。
- 點選陣容卡片會在該卡片下方展開全寬拆解；桌面版分欄呈現羈絆、站位與裝備資訊，並可收合詳情。
- 首次載入只取得陣容列表；展開陣容後才平行取得該陣容的官方棋盤站位與海克斯推薦，讀取中與失敗時會顯示狀態。英雄費用與出裝也在展開後按需取得。
- 陣容拆解使用 OP.GG 官方棋盤的 7×4 站位，依棋子 ID 配對，並列出仍未標示的棋子；官方資料讀取或配對失敗時會顯示錯誤。
- 詳情會顯示 OP.GG 的海克斯強化推薦，依銀牌、金牌、稜鏡分組，按 S/A/B 評級順序列出每種顏色前三名；無法可靠配對官方陣容時不會套用其他陣容的推薦。
- 海克斯推薦的 Server Action 識別碼不再寫死：首次展開詳情時，從官方頁面引用的受信任腳本按需辨識並快取於程序記憶體；若腳本更新或上游明確回報 Action 已失效，會重新辨識。搜尋失敗會顯示錯誤並冷卻 60 秒，最多掃描 96 個腳本、20 秒。這仍依賴 OP.GG 網站內部格式，網站更新時可能失效；使用前仍須確認適用授權。
- 詳情會將每位核心英雄的推薦裝備圖示顯示在名字右側，並以「裝備核心」標示；費用色框仍保留原本的費用顏色。
- 詳情面板可複製 OP.GG 陣容代碼，供玩家貼入 TFT 匯入陣容；複製成功或失敗會透過 `react-hot-toast` 通知。
- 預設陣容資料與 OP.GG 官方陣容列表快取 5 分鐘、官方棋盤站位、海克斯推薦與物品目錄快取 1 小時、英雄出裝結果快取 15 分鐘；可透過環境變數調整。MCP 連線或回應錯誤會回傳 API 錯誤，不會以示範資料代替。
- 瀏覽器 Console 的 `[api]` 顯示網站 API 請求及耗時；後端終端機的 `[api]`、`[opgg:http]`、`[opgg:mcp]` 分別記錄網站 API、OP.GG HTTP 請求與 MCP 工具呼叫的狀態及耗時。HTTP 上游耗時包括排隊及接收回應內容；快取命中不會產生上游呼叫日誌。這些日誌不包含回應內容，手動啟用的 MCP 原始 JSON 除外。

## API

- `GET /api/tft/meta`：版本、更新時間、強勢陣容、樣本統計及陣容代碼，不等待站位與海克斯資料。
- `GET /api/tft/compositions/:compositionId/details`：單套陣容的棋子站位和海克斯推薦；`errors` 分別記錄站位或海克斯載入失敗，另一部分仍可用。
- `GET /api/tft/champions/assets?ids=...`：棋子頭像與費用資料，單次最多 12 位。
- `GET /api/tft/champions/:championId/items`：棋子熱門三件套及對應統計。
- `GET /api/health`：本機 API 狀態。
- `GET /api/debug/tft/meta-decks`：預設及正式模式回傳 404；僅明確啟用的開發模式提供原始 MCP 陣容 JSON。

`.mcp.json` 是工作區 MCP 設定;