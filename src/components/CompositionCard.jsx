import './CompositionCard.css'
import ChampionPortrait from './ChampionPortrait'

export default function CompositionCard({
  composition,
  index,
  isSelected,
  isExpanded,
  appearanceState,
  onSelect,
}) {
  return (
    <button
      className={`composition-card ${isSelected ? 'is-selected' : ''} ${isExpanded ? 'is-expanded' : ''}`}
      onClick={onSelect}
      type="button"
      aria-expanded={isExpanded}
      aria-controls="composition-details"
    >
      <div className="card-rank">{String(index + 1).padStart(2, '0')}</div>
      <div className={`composition-emblem emblem-${composition.style.toLowerCase()}`}>
        {composition.style}
      </div>
      <div className="composition-main">
        <div className="composition-title-row">
          <h3>{composition.name}</h3>
          <span className={`style-tag tag-${composition.style.toLowerCase()}`}>
            {composition.styleLabel}
          </span>
        </div>
        <p>{composition.description}</p>
        <div className="mini-roster" aria-label="代表英雄">
          {composition.champions.map((champion) => (
            <ChampionPortrait
              appearance={
                appearanceState.compositionId === composition.id
                  ? appearanceState.assets[champion.id]
                  : undefined
              }
              champion={champion}
              isItemCarrier={
                composition.itemCarrierIds?.includes(champion.id) ??
                champion.isItemCarrier
              }
              key={champion.instanceId ?? champion.id}
            />
          ))}
          {composition.champions.length > 5 && (
            <span className="roster-count">
              +{composition.champions.length - 5}
            </span>
          )}
        </div>
      </div>
      <div className="card-stats">
        <div>
          <span>平均名次</span>
          <strong>{composition.stats.averagePlacement.toFixed(2)}</strong>
        </div>
        <div>
          <span>前四率</span>
          <strong className="positive">{composition.stats.topFourRate}%</strong>
        </div>
        <div>
          <span>樣本數</span>
          <strong>{composition.stats.matches.toLocaleString()}</strong>
        </div>
        <span className="data-source-label">OP.GG</span>
      </div>
      <span className="card-chevron" aria-hidden="true">
        {isExpanded ? '⌃' : '⌄'}
      </span>
    </button>
  )
}
