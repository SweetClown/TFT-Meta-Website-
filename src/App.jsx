import { useEffect, useMemo, useState } from 'react'
import { Toaster, toast } from 'react-hot-toast'
import {
  getCompositions,
  getRawMetaDecks,
} from './services/compositionService'
import CompositionCard from './components/CompositionCard'
import useCompositionDetails from './hooks/useCompositionDetails'
import CompositionDetails from './components/CompositionDetails'
import './App.css'

const filters = [
  { id: 'all', label: '全部陣容' },
  { id: 'S', label: 'S 級' },
  { id: 'A', label: 'A 級' },
  { id: 'B', label: 'B 級' },
  { id: 'C', label: 'C 級' },
  { id: 'D', label: 'D 級' },
]
const EMPTY_COMPOSITIONS = []

function App() {
  const [meta, setMeta] = useState(null)
  const [selectedId, setSelectedId] = useState('')
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)

  const compositions = meta?.compositions ?? EMPTY_COMPOSITIONS

  useEffect(() => {
    const controller = new AbortController()

    getCompositions({ signal: controller.signal })
      .then((data) => {
        setMeta(data)
        setSelectedId(data.compositions[0]?.id ?? '')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setLoadError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MCP_DEBUG === 'true') {
      getRawMetaDecks({ signal: controller.signal })
        .then((data) => {
          console.log('[opgg] tft_list_meta_decks JSON:', data)
        })
        .catch((error) => {
          if (error.name !== 'AbortError') {
            console.error('[opgg] Could not load tft_list_meta_decks JSON:', error)
          }
        })
    }

    return () => controller.abort()
  }, [])

  const visibleCompositions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()

    return compositions.filter((composition) => {
      const matchesFilter =
        activeFilter === 'all' || composition.style === activeFilter
      const searchableText = [
        composition.name,
        composition.description,
        ...composition.tags,
        ...composition.champions.map((champion) => champion.name),
      ]
        .join(' ')
        .toLocaleLowerCase()

      return matchesFilter && searchableText.includes(normalizedQuery)
    })
  }, [activeFilter, compositions, query])

  const selectedComposition =
    visibleCompositions.find((composition) => composition.id === selectedId) ??
    visibleCompositions[0]

  const {
    prepareDetail,
    detailComposition,
    detailLoading,
    detailErrors,
    itemCarrierIds,
    carrierBuilds,
    carrierErrors,
    championAppearances,
    appearanceState,
    buildLoading,
  } = useCompositionDetails(selectedComposition, isDetailOpen)

  function chooseFilter(filterId) {
    setActiveFilter(filterId)
    const nextComposition = compositions.find(
      (composition) => filterId === 'all' || composition.style === filterId,
    )
    if (nextComposition) {
      setSelectedId(nextComposition.id)
      setIsDetailOpen(false)
    }
  }

  function chooseComposition(composition) {
    if (isDetailOpen && selectedId === composition.id) {
      setIsDetailOpen(false)
      return
    }

    prepareDetail(composition.id)
    setSelectedId(composition.id)
    setIsDetailOpen(true)
  }

  async function copyTeamCode() {
    if (!selectedComposition?.teamCode) {
      toast.error('這套陣容目前沒有可複製的代碼。')
      return
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('目前瀏覽器不支援剪貼簿存取。')
      }

      await navigator.clipboard.writeText(selectedComposition.teamCode)
      toast.success('陣容代碼已複製，可貼入 TFT 匯入。')
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      toast.error(`複製陣容代碼失敗：${message}`)
    }
  }

  const updatedAt = meta?.updatedAt
    ? new Intl.DateTimeFormat('zh-TW', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Taipei',
      }).format(new Date(meta.updatedAt))
    : '讀取中'

  return (
    <div className="app-shell">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            border: '1px solid #49425e',
            background: '#24232d',
            color: '#f1eff8',
            fontSize: '13px',
          },
          success: {
            iconTheme: { primary: '#73db9c', secondary: '#171820' },
          },
          error: {
            iconTheme: { primary: '#f18080', secondary: '#171820' },
          },
        }}
      />
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="SweetClown 首頁">
          <span className="brand-mark">SC</span>
          <span className="brand-copy">
            <strong>SweetClown</strong>
            <small>TACTICS INSIGHT</small>
          </span>
        </a>

        <div className="sidebar-label">數據工具</div>
        <nav className="side-nav" aria-label="主要導覽">
          <a className="side-link is-active" href="#compositions">
            <span className="nav-icon">▦</span>
            陣容推薦
          </a>
          <button className="side-link is-planned" type="button" disabled>
            <span className="nav-icon">⌁</span>
            版本追蹤
            <span className="soon-badge">規劃中</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="data-status">
            <span className="status-dot" />
            <div>
              <strong>{loading ? '正在連線 OP.GG' : loadError ? 'OP.GG 暫時無法連線' : 'OP.GG 即時資料'}</strong>
              <small>{loading ? '正在讀取 TFT 數據' : loadError ? '請稍後重試' : 'OP.GG 官方列表・陣容快取 5 分鐘'}</small>
            </div>
          </div>
          <p>陣容與裝備資料來自 OP.GG 官方列表及 MCP。</p>
        </div>
      </aside>

      <main className="main-content" id="top">
        <header className="topbar">
          <div className="breadcrumb">
            <span>數據工具</span>
            <span className="breadcrumb-separator">/</span>
            <strong>陣容推薦</strong>
          </div>
          <div className="topbar-meta">
            <span className="patch-chip"><span /> SET {meta?.set ?? '—'}・{meta?.version ?? '讀取中'}</span>
            <button className="profile-button" type="button" aria-label="使用者選單">
              SC
            </button>
          </div>
        </header>

        <div className="page-wrap">
          <section className="page-heading" id="compositions">
            <div>
              <div className="eyebrow"><span /> OP.GG TFT DATA</div>
              <h1>找到你的下一套上分陣容</h1>
              <p>瀏覽 OP.GG 當前版本強勢陣容、棋子組成與熱門裝備組合。</p>
            </div>
            <div className="heading-note">
              <span className="note-icon">i</span>
              <span>OP.GG 數據統計時間<br /><strong>{updatedAt}</strong></span>
            </div>
          </section>

          <section className="summary-grid" aria-label="OP.GG 資料摘要">
            <article className="summary-card">
              <div className="summary-icon purple">◈</div>
              <div>
                <span>可瀏覽陣容</span>
                <strong>{compositions.length.toString().padStart(2, '0')} <small>套</small></strong>
              </div>
              <span className="summary-caption">OP.GG 當前推薦</span>
            </article>
            <article className="summary-card">
              <div className="summary-icon green">↗</div>
              <div>
                <span>平均前四率</span>
                <strong>{loading ? '—' : `${(meta?.averageTopFourRate ?? 0).toFixed(1)}%`}</strong>
              </div>
              <span className="summary-caption">依樣本數加權</span>
            </article>
            <article className="summary-card">
              <div className="summary-icon amber">◷</div>
              <div>
                <span>資料版本</span>
                <strong className="summary-pending">{meta?.version ?? (loading ? '讀取中' : '—')}</strong>
              </div>
              <span className="summary-caption">{updatedAt}</span>
            </article>
          </section>

          <section className="content-grid">
            <div className="composition-panel">
              <div className="section-heading">
                <div>
                  <h2>推薦陣容</h2>
                  <p>OP.GG 強勢陣容・依對局樣本統計</p>
                </div>
                <label className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    placeholder="搜尋陣容或英雄"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label="搜尋陣容或英雄"
                  />
                </label>
              </div>

              <div className="filter-row" aria-label="陣容類型">
                {filters.map((filter) => (
                  <button
                    className={`filter-button ${activeFilter === filter.id ? 'is-selected' : ''}`}
                    key={filter.id}
                    onClick={() => chooseFilter(filter.id)}
                    type="button"
                    aria-pressed={activeFilter === filter.id}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {loadError ? (
                <div className="empty-state" role="alert">
                  <strong>無法載入 OP.GG 資料</strong>
                  <p>{loadError}</p>
                </div>
              ) : loading ? (
                <div className="empty-state" role="status">正在載入版本陣容…</div>
              ) : visibleCompositions.length ? (
                <div className="composition-list">
                  {visibleCompositions.map((composition, index) => {
                    const isSelected = selectedComposition?.id === composition.id
                    const isExpanded = isDetailOpen && isSelected

                    return (
                      <div className="composition-entry" key={composition.id}>
                        <CompositionCard
                          composition={composition}
                          index={index}
                          isSelected={isSelected}
                          isExpanded={isExpanded}
                          appearanceState={appearanceState}
                          onSelect={() => chooseComposition(composition)}
                        />
                        {isExpanded && selectedComposition && (
                          <CompositionDetails
                            selectedComposition={detailComposition}
                            detailLoading={detailLoading}
                            detailErrors={detailErrors}
                            itemCarrierIds={itemCarrierIds}
                            carrierBuilds={carrierBuilds}
                            carrierErrors={carrierErrors}
                            championAppearances={championAppearances}
                            appearanceState={appearanceState}
                            buildLoading={buildLoading}
                            copyTeamCode={copyTeamCode}
                            onClose={() => setIsDetailOpen(false)}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="empty-state">
                  <span>⌕</span>
                  <strong>找不到符合條件的陣容</strong>
                  <p>試試其他關鍵字或切換陣容類型。</p>
                </div>
              )}
            </div>

          </section>

          <footer className="page-footer">
            <span>SweetClown・TFT 數據實驗室</span>
            <span>資料來源 OP.GG MCP・陣容快取 5 分鐘・出裝快取 15 分鐘</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
