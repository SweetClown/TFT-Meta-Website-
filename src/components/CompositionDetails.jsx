import './CompositionDetails.css'
import CompositionRoster from './CompositionRoster'
import ItemBuilds from './ItemBuilds'
import PositioningBoard from './PositioningBoard'
import RecommendedAugments from './RecommendedAugments'

export default function CompositionDetails({
  selectedComposition,
  itemCarrierIds,
  carrierBuilds,
  carrierErrors,
  championAppearances,
  appearanceState,
  buildLoading,
  detailLoading,
  detailErrors,
  copyTeamCode,
  onClose,
}) {
  return (
    <aside className="detail-panel" id="composition-details" aria-live="polite">
      <div className="detail-topline">
        <span>陣容拆解</span>
        <div className="detail-actions">
          <button className="back-to-compositions" onClick={onClose} type="button">
            收合拆解
          </button>
          <button
            className="copy-team-button"
            disabled={!selectedComposition.teamCode}
            onClick={copyTeamCode}
            title={
              selectedComposition.teamCode
                ? '複製陣容代碼，可匯入 TFT'
                : '這套陣容目前沒有可用的代碼'
            }
            type="button"
          >
            <span aria-hidden="true">▢</span>
            複製陣容代碼
          </button>
          <span className="live-pill">LIVE</span>
        </div>
      </div>
      <div className="detail-title">
        <div className={`detail-emblem emblem-${selectedComposition.style.toLowerCase()}`}>
          {selectedComposition.style}
        </div>
        <div>
          <h2>{selectedComposition.name}</h2>
          <span>{selectedComposition.description}</span>
        </div>
      </div>

      <div className="detail-stats">
        <div>
          <span>平均名次</span>
          <strong>{selectedComposition.stats.averagePlacement.toFixed(2)}</strong>
        </div>
        <div>
          <span>前四率</span>
          <strong className="positive">{selectedComposition.stats.topFourRate}%</strong>
        </div>
        <div>
          <span>勝率</span>
          <strong>{selectedComposition.stats.winRate}%</strong>
        </div>
      </div>
      <p className="sample-size">
        OP.GG 陣容樣本 {selectedComposition.stats.matches.toLocaleString()} 場
      </p>

      <div className="detail-divider detail-divider-before-roster" />
      <CompositionRoster
        selectedComposition={selectedComposition}
        itemCarrierIds={itemCarrierIds}
        carrierBuilds={carrierBuilds}
        championAppearances={championAppearances}
        appearanceState={appearanceState}
      />

      {detailLoading ? (
        <section className="formation-section" role="status">正在讀取官方站位…</section>
      ) : detailErrors.positions ? (
        <section className="formation-section" role="alert">
          無法載入官方站位：{detailErrors.positions}
        </section>
      ) : (
        <PositioningBoard
          composition={selectedComposition}
          appearances={championAppearances}
        />
      )}
      <div className="detail-divider detail-divider-before-items" />
      <ItemBuilds
        selectedComposition={selectedComposition}
        itemCarrierIds={itemCarrierIds}
        carrierBuilds={carrierBuilds}
        carrierErrors={carrierErrors}
        buildLoading={buildLoading}
      />
      <RecommendedAugments
        recommendations={selectedComposition.recommendedAugments}
        loading={detailLoading}
        error={detailErrors.augments}
      />

      <div className="tip-card">
        <span>✦</span>
        <p><strong>陣容思路</strong>{selectedComposition.tip}</p>
      </div>
      <p className="detail-disclaimer">OP.GG 統計會隨版本與對局樣本更新</p>
    </aside>
  )
}

