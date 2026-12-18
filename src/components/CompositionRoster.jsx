import './CompositionRoster.css'
import ChampionPortrait from './ChampionPortrait'

export default function CompositionRoster({
  selectedComposition,
  itemCarrierIds,
  carrierBuilds,
  championAppearances,
  appearanceState,
}) {
  return (
    <section className="detail-section detail-roster-section">
      {selectedComposition.traits?.length > 0 && (
        <>
          <div className="detail-section-heading">
            <h3>陣容羈絆</h3>
            <span>{selectedComposition.traits.length} 個啟動羈絆</span>
          </div>
          <div className="trait-list" aria-label="陣容啟動羈絆">
            {selectedComposition.traits.map((trait) => (
              <span
                className="trait-chip"
                data-style={trait.style}
                key={trait.id}
                title={`${trait.name}・${trait.count} 位棋子`}
              >
                <span className="trait-glyph" aria-hidden="true">◇</span>
                <span className="trait-name">{trait.name}</span>
                <span className="trait-count">{trait.count}</span>
              </span>
            ))}
          </div>
        </>
      )}
      <div className="detail-section-heading">
        <h3>陣容英雄</h3>
        <span>{selectedComposition.champions.length} 位</span>
      </div>
      <div className="champion-list">
        {selectedComposition.champions.map((champion) => {
          const build = carrierBuilds[champion.id]
          const isItemCarrier = itemCarrierIds.includes(champion.id)

          return (
            <article
              className="champion-row"
              key={champion.instanceId ?? champion.id}
            >
              <div className="champion-visual">
                <ChampionPortrait
                  appearance={championAppearances[champion.id]}
                  champion={champion}
                  isItemCarrier={isItemCarrier}
                  size="large"
                />
              </div>
              <div className="champion-info">
                <div className="champion-name-line">
                  <strong>{champion.name}</strong>
                  {build?.items.length > 0 && (
                    <div
                      className="champion-item-inline"
                      aria-label={`${champion.name} 推薦裝備`}
                    >
                      {build.items.map((item, index) => (
                        <span
                          className="champion-item-chip"
                          key={`${item.id}-${index}`}
                          title={item.name}
                        >
                          <span className="champion-item-fallback">
                            {['✦', '⌁', '◇'][index]}
                          </span>
                          <img
                            alt=""
                            loading="lazy"
                            src={item.imageUrl}
                            onError={(event) => {
                              event.currentTarget.hidden = true
                            }}
                          />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span>{champion.position}</span>
              </div>
              <span
                className={`carry-label ${isItemCarrier ? 'item-carrier-label' : ''}`}
                title={
                  isItemCarrier
                    ? '名字旁的裝備圖示及下方推薦裝備屬於這位英雄'
                    : undefined
                }
              >
                {isItemCarrier
                  ? '裝備核心'
                  : champion.role === 'frontline'
                    ? '前排'
                    : champion.position === '後排'
                      ? '後排'
                      : '未定位'}
              </span>
            </article>
          )
        })}
      </div>
      <div className="cost-legend" aria-label="棋子費用與邊框顏色">
        {[1, 2, 3, 4, 5, 7].map((cost) => (
          <span key={cost}>
            <i className={`cost-swatch cost-${cost}`} />
            {cost} 費
          </span>
        ))}
      </div>
      {appearanceState.compositionId === selectedComposition.id &&
        appearanceState.error && (
          <p className="appearance-error" role="status">
            {appearanceState.error}
          </p>
        )}
    </section>
  )
}
