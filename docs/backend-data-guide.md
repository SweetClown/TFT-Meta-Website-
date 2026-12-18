# TFT 後端資料解讀說明

本文說明後端如何從 OP.GG 取得資料、驗證及正規化資料，以及各 API 實際回傳的欄位與限制。本文描述目前程式行為；上游資料格式若改變，解析器可能需要同步調整。

## 1. 資料流程概覽

```text
瀏覽器
  └─ /api/...              server/index.js：路由、輸入檢查、錯誤回應
       ├─ compositions.js   陣容清單與單一陣容詳情
       ├─ officialComps.js  解析 OP.GG 陣容頁、站位、推薦增幅裝置
       ├─ normalization.js  將上游欄位轉為前端使用的資料形狀
       ├─ champions.js      英雄費用／圖片、英雄裝備與裝備目錄
       └─ upstream.js       OP.GG HTTP／MCP 呼叫、併發限制與日誌
```

陣容清單和陣容詳情是兩個不同的資料階段。清單包含陣容摘要；站位和推薦增幅裝置則在開啟某一陣容詳情時再另外取得。英雄費用和肖像由英雄外觀 API 取得。

## 2. API 路由

| 路由 | 用途 | 主要回傳內容 |
|---|---|---|
| `GET /api/health` | 健康檢查 | `{ ok: true, upstream: "OP.GG MCP" }` |
| `GET /api/tft/meta` | 取得目前版本陣容清單 | 版本資訊、整體前四率、陣容摘要 |
| `GET /api/tft/compositions/:id/details` | 取得指定陣容詳情 | 英雄站位、推薦增幅裝置及各來源錯誤 |
| `GET /api/tft/champions/assets?ids=id1,id2` | 取得英雄圖片及費用 | 每位英雄的圖片與費用；失敗時回傳備援圖片及錯誤 |
| `GET /api/tft/champions/:id/items` | 取得英雄推薦裝備 | 裝備清單與該裝備組合的統計 |
| `GET /api/debug/tft/meta-decks` | 開發用原始 MCP 資料 | OP.GG MCP 原始回應；僅非 production 且 `ENABLE_MCP_DEBUG=1` 時開放 |

除 API 以外的 `GET` 請求會嘗試提供 `dist` 靜態檔案。其他 HTTP 方法回傳 `405`。

## 3. 陣容清單：`GET /api/tft/meta`

### 3.1 上游資料如何取得

`getMetaResponse()` 呼叫 `getOfficialCompDeckDetails()`，由 OP.GG 的 meta-trends 陣容頁讀取內嵌資料，並比對頁面上的陣容卡片：

1. 解析頁面內嵌的陣容、版本、統計、特徵及英雄 ID。
2. 讀取卡片 HTML 中的英雄名稱與圖片。
3. 確認卡片英雄數量與內嵌資料一致、陣容必要欄位存在。
4. 將每個陣容交給 `normalizeDeck()`，轉成前端使用的欄位。

上游格式不符合預期時會丟出錯誤，不會以不完整的陣容清單假裝成功。

### 3.2 清單回應頂層欄位

| 欄位 | 意義 |
|---|---|
| `source` | 資料來源標記，目前為 `OP.GG`。 |
| `updatedAt` | 從 OP.GG generation `runId` 轉成 ISO 時間。無法符合預期格式時會報錯。 |
| `set`、`version` | OP.GG 回傳的賽季編號及版本。 |
| `averageTopFourRate` | 依各陣容樣本數加權計算的前四率，四捨五入至小數一位。若總樣本數為 0，值為 0。 |
| `compositions` | 正規化後的陣容陣列。 |

### 3.3 每個陣容的欄位

| 欄位 | 意義及處理方式 |
|---|---|
| `id` | OP.GG 陣容 ID。 |
| `name`、`englishName` | 陣容名稱。現行擷取器只有一個名稱來源，因此兩個語系欄位目前可能相同。 |
| `teamCode` | 陣容匯入代碼；上游沒有字串時轉為空字串。 |
| `style` | OP.GG 陣容等級，例如 `OP`、`S`、`A`。 |
| `styleLabel` | 顯示用等級文字，例如 `A 級推薦`。 |
| `emblem` | 由等級選擇的裝飾符號。 |
| `description` | 取前三個啟動羈絆名稱組成；沒有啟動羈絆時使用等級預設文字。 |
| `tags` | 等級及所有羈絆名稱，用於搜尋或篩選。 |
| `traits` | 經篩選的啟動羈絆資料，詳見下方。 |
| `champions` | 陣容英雄資料，詳見下方。 |
| `stats` | 平均名次、前四率、勝率及樣本數。 |
| `recommendedAugments` | 清單階段傳入 `null`；詳情階段才載入推薦增幅裝置。 |
| `itemCarrierIds` | 有標記核心裝備持有者時使用其 ID；若沒有，回退至第一位 carry 英雄。 |
| `coreChampionId` | 第一位判定為 carry 的英雄 ID；若沒有 carry，回退至陣容第一位英雄；空陣容則為空字串。 |
| `items` | 目前固定為空陣列；英雄裝備由獨立的英雄裝備 API 提供。 |
| `tip` | 顯示資料來源及統計會隨版本變化的說明文字。 |

### 3.4 統計數字

`stats` 目前包含：

- `averagePlacement`：平均名次，轉為數字。
- `topFourRate`：前四率，透過 `toPercent()` 正規化。
- `winRate`：勝率，透過 `toPercent()` 正規化。
- `matches`：樣本數，轉為數字。

`toPercent()` 將小於或等於 `1` 的數值視為比例並乘以 100；大於 `1` 的值視為已是百分比。最後四捨五入至小數一位。缺值、空字串或非有限數值會造成資料錯誤；目前不會額外限制百分比必須介於 0–100。統計欄位缺失或無法轉成有效數字時，該陣容不會被當作正常結果回傳。

### 3.5 羈絆（`traits`）

每個原始羈絆會轉成：

- `id`：羈絆原始 ID。
- `name`：上游名稱、繁體中文名稱對照表，或由 ID 推導出的名稱。
- `count`：羈絆棋子數，轉為數字。
- `style`：羈絆階級／啟動狀態，轉為數字。

只有 `style > 0`、`count` 是正整數的羈絆會放進陣容的 `traits`。未啟動或數量不合法的羈絆不會被列為啟動羈絆。

### 3.6 英雄（`champions`）

每位英雄包含：

| 欄位 | 意義 |
|---|---|
| `id` | OP.GG 英雄 ID。 |
| `instanceId` | 英雄 ID 加上該英雄在陣容中的出現序號；避免重複英雄共用前端 key。 |
| `name`、`shortName` | 英雄名稱及名稱前兩字作為備用短名。 |
| `imageUrl` | OP.GG 卡片圖片；缺少時以英雄 ID 推導 CDN 圖片網址。 |
| `isThreeStar` | 上游星級／觀察星級等於 3 時為 `true`。 |
| `role` | `carry`、`frontline` 或 `support`，依核心角色、官方站位及上游角色推導。 |
| `position` | carry 顯示為 `主核心`；否則依棋盤列顯示 `前排`／`後排`，沒有站位時為 `站位未提供`。 |
| `boardPosition` | 站位座標及來源；清單階段通常為 `null`，詳情階段可能包含座標。 |
| `isItemCarrier` | 上游標記該英雄為核心裝備持有者時為 `true`。 |
| `cost` | meta 正規化器保留 `unit.cost`，但陣容頁擷取器不提供該欄位，因此清單中的費用為 `null`。前端費用以英雄外觀 API 為準。 |

重要判定：

- 如果上游明確標記 `role: "carry"`，英雄就是 carry。
- 否則會比較英文英雄名稱與陣容名稱；陣容名稱包含該英雄名稱時也會推為 carry。
- 非 carry 英雄有棋盤座標時，`y >= 3` 判為前排，否則判為後排。
- `normalizeBoardPosition()` 只接受 `x` 為 1–7、`y` 為 1–4 的整數座標。

## 4. 陣容詳情：`GET /api/tft/compositions/:id/details`

此 API 會重新取得陣容資料並依 ID 尋找陣容；找不到時回傳 `404`。接著同時嘗試取得官方棋盤站位及推薦增幅裝置。兩項工作採用 `Promise.allSettled()`，因此一項來源失敗不會必然阻止另一項成功資料回傳。

詳情回應包含：

- `id`：陣容 ID。
- `champions`：正規化英雄陣列，包含詳情階段取得的 `boardPosition`。
- `recommendedAugments`：按增幅裝置品質分組的推薦清單，可能因來源錯誤而為 `null`。
- `errors`：`positions`、`augments` 等失敗原因；成功時為空物件。

### 4.1 站位配對

後端從 OP.GG team-builder 頁解析英雄 ID 與棋盤格座標，再與陣容英雄配對。配對優先使用完全相同的 ID；必要時會移除賽季／數字等差異後，用英文字母部分比對。若正規化後的英雄 ID 有歧義，該 ID 不會用於模糊配對。

同一英雄出現多次時，站位按出現次序配對。重複格子會略過。若配對數量未達陣容英雄數和官方棋盤英雄數各自的 60%，整份官方站位會被拒絕，避免把不完整結果當成有效陣容。

若官方站位無法使用，正規化器可嘗試使用 deck 單位本身的 `cell`。目前清單頁不傳入官方站位，故通常沒有 `boardPosition`。

### 4.2 推薦增幅裝置

後端從 OP.GG 頁面取得 Next.js 腳本網址，在限制數量與逾時的條件下尋找 `getTftCompAugmentTiersAction` 的 server-action ID，再呼叫對應 action。若 action ID 失效，會刷新腳本清單並嘗試重新呼叫。

推薦結果分成：

```text
recommendedAugments
├─ silver: []
├─ gold: []
└─ prismatic: []
```

從 OP.GG 的 `S`、`A`、`B` 等級群組讀取增幅裝置，依 `grade` 分至 `silver`、`gold`、`prismatic`；每一品質最多保留 3 個。每筆包含 `id`、`name`、`description`、`imageUrl`、`color`、`rank`。缺少必要欄位或上游回傳錯誤時，該詳情的 `errors.augments` 會記錄原因。

## 5. 英雄外觀及費用：`GET /api/tft/champions/assets`

查詢參數 `ids` 必須含 1 到 12 個非空 ID；每個 ID 必須存在於目前 meta 陣容清單，否則回傳 `400` 或 `404`。

每位英雄會讀取 OP.GG 英雄頁，從標題區擷取費用、從圖片網址擷取肖像圖。成功資料形狀為：

```json
{
  "assets": [
    { "id": "英雄ID", "imageUrl": "圖片網址", "cost": 3 }
  ]
}
```

費用必須是 1–9 的整數，且圖片網址必須存在。若單一英雄頁讀取或解析失敗，該英雄會使用 meta 英雄的備用圖片、`cost: null`，並附上 `error`；其他英雄仍可正常回傳。每批最多並行處理 3 位英雄。

`/api/tft/meta` 不提供可用的英雄費用。`/api/tft/champions/assets` 從英雄頁擷取費用及圖片；前端只使用畫像 API 回傳的費用，資料尚未載入時不顯示費用。

## 6. 英雄裝備：`GET /api/tft/champions/:id/items`

英雄 ID 先檢查是否只含英數字及底線，再確認該英雄存在於目前 meta 清單。未知英雄回傳 `404`。

後端並行呼叫：

1. OP.GG MCP `tft_get_champion_item_build`：取得該英雄的裝備組合及統計。
2. OP.GG MCP `tft_list_item_combinations`：取得目前賽季裝備目錄。

裝備組合需符合英雄 ID，且 `itemNames` 至少有 3 個項目；再按 `itemCount` 由高至低排序，取樣本數最多的組合。沒有符合組合時回傳空 `items`、`stats: null`，不是 API 錯誤。

有組合時：

- 裝備名稱和說明優先使用裝備目錄；找不到名稱時由 ID 推導，找不到說明時使用空字串。
- 圖片網址由目錄賽季編號及裝備 ID 組成。
- `stats.averagePlacement`、`topFourRate`、`winRate`、`matches` 分別來自最佳組合的平均名次、前四率、勝率、樣本數。

## 7. 快取、併發與錯誤處理

後端有記憶體快取；HTTP 回應仍設 `Cache-Control: no-store`，表示瀏覽器／代理不應自行快取，並不代表後端完全不快取。

| 資料 | 預設快取時間 |
|---|---:|
| meta 回應、官方陣容清單 | 5 分鐘 |
| 官方站位、增幅裝置、裝備目錄 | 60 分鐘 |
| 英雄裝備 | 15 分鐘 |
| 英雄圖片與費用 | 12 小時 |

各快取時間可由 `CACHE_*_TTL_MS` 環境變數調整。快取中的失敗會短暫保留 3 秒，避免連續失敗時每個請求都打到上游；4xx 錯誤不會這樣保留。

OP.GG 上游請求最多同時執行 8 個，等待佇列最多 24 個，排隊 10 秒逾時；MCP 呼叫逾時 15 秒。API 本身另有每 IP 每分鐘 120 次、同時處理 100 個請求的預設限制。環境變數可調整這些限制。超過限制時會回傳 `429` 或 `503`，並在適用時帶有 `Retry-After`。

API 錯誤通常採用 `{ "error": "原因" }`：

- 輸入不合法：`400`。
- 資料不存在：`404`。
- API 限流：`429`。
- 上游忙碌、佇列滿或逾時：`503`。
- 其他上游或解析錯誤：預設 `502`。

每個 API 請求及上游 HTTP／MCP 呼叫都有時間與結果日誌；伺服器不使用前端提供的 `X-Forwarded-For` 來識別限流 IP，而是使用連線的 socket IP。

## 8. 主要程式位置

- [`server/index.js`](../server/index.js)：HTTP 路由、回應狀態、API 錯誤處理。
- [`server/services/compositions.js`](../server/services/compositions.js)：meta 回應、詳情組合與整體前四率。
- [`server/services/officialComps.js`](../server/services/officialComps.js)：OP.GG 陣容頁、站位頁及增幅裝置擷取。
- [`server/services/normalization.js`](../server/services/normalization.js)：數字、名稱、英雄、羈絆及陣容正規化。
- [`server/services/champions.js`](../server/services/champions.js)：英雄外觀費用與裝備組合。
- [`server/services/augmentAction.js`](../server/services/augmentAction.js)：增幅裝置 server-action 的腳本探索。
- [`server/upstream.js`](../server/upstream.js)：OP.GG HTTP／MCP 客戶端與上游併發管理。
- [`server/cache.js`](../server/cache.js)、[`server/config.js`](../server/config.js)：快取與預設設定。
- [`server/apiSecurity.js`](../server/apiSecurity.js)：API 限流及並行請求限制。
