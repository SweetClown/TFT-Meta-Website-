import './PositioningBoard.css'
import ChampionPortrait from './ChampionPortrait'

export default function PositioningBoard({ composition, appearances }) {
  const positions = new Map()
  const unpositionedChampions = []
  const positionSources = new Map()

  composition.champions.forEach((champion) => {
    const position = champion.boardPosition
    if (
      Number.isInteger(position?.x) &&
      position.x >= 1 &&
      position.x <= 7 &&
      Number.isInteger(position?.y) &&
      position.y >= 1 &&
      position.y <= 4
    ) {
      const cellKey = `${position.x}-${position.y}`
      const occupants = positions.get(cellKey) ?? []
      occupants.push(champion)
      positions.set(cellKey, occupants)
      const source = position.source ?? 'deck'
      const sourceLabel = source === 'official' ? '官方站位' : '推薦陣容'
      positionSources.set(sourceLabel, sourceLabel)
    } else {
      unpositionedChampions.push(champion)
    }
  })

  return (
    <section className="formation-section">
      <div className="detail-section-heading">
        <h3>站位</h3>
        <span>
          {positions.size
            ? `${positions.size} 位棋子已標示`
            : 'OP.GG 未提供站位'}
        </span>
      </div>
      <div className="formation-grid" role="grid" aria-label={`${composition.name}棋子站位`}>
        {Array.from({ length: 28 }, (_, index) => {
          const x = (index % 7) + 1
          const displayRow = Math.floor(index / 7) + 1
          const sourceRow = 5 - displayRow
          const occupants = positions.get(`${x}-${sourceRow}`) ?? []

          return (
            <div
              className={`formation-cell ${occupants.length ? 'is-occupied' : ''}`}
              key={`${x}-${displayRow}`}
              role="gridcell"
              aria-label={
                occupants.length
                  ? `${occupants.map((champion) => champion.name).join('、')}，第 ${x} 欄第 ${displayRow} 列`
                  : `第 ${x} 欄第 ${displayRow} 列，空格`
              }
              style={{ gridColumn: x, gridRow: displayRow }}
            >
              <div className="formation-cell-surface">
                {occupants.map((champion) => (
                  <ChampionPortrait
                    appearance={appearances[champion.id]}
                    champion={champion}
                    key={champion.instanceId ?? champion.id}
                    size="board"
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {positionSources.size > 0 && (
        <p className="formation-source-note">
          站位參考：OP.GG {Array.from(positionSources.values()).join('、')}
        </p>
      )}
      {unpositionedChampions.length > 0 && (
        <div className="formation-unpositioned">
          <span>
            未提供站位（{unpositionedChampions.length} 位）：
          </span>
          {unpositionedChampions.map((champion) => (
            <span
              className="formation-unpositioned-unit"
              key={champion.instanceId ?? champion.id}
            >
              <ChampionPortrait
                appearance={appearances[champion.id]}
                champion={champion}
                size="mini"
              />
              {champion.name}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}

