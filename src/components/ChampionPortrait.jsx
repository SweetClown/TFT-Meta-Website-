import './ChampionPortrait.css'

export default function ChampionPortrait({
  champion,
  appearance,
  isItemCarrier = false,
  size = 'mini',
}) {
  const rawCost = appearance?.cost
  const parsedCost = rawCost == null || rawCost === '' ? null : Number(rawCost)
  const cost = Number.isInteger(parsedCost) && parsedCost > 0 ? parsedCost : null
  const costTier = cost === 7 ? 7 : cost ? Math.min(cost, 5) : 'unknown'
  const imageUrl = appearance?.imageUrl ?? champion.imageUrl
  const costLabel = cost ? `${cost} 費` : '費用資料讀取中'
  const starLabel = champion.isThreeStar ? '・三星' : ''

  return (
    <span
      className={`champion-portrait ${size} cost-${costTier}${isItemCarrier ? ' item-carrier' : ''}`}
      title={`${champion.name}・${costLabel}${starLabel}${isItemCarrier ? '・推薦裝備持有者' : ''}`}
    >
      <span className="champion-fallback">{champion.shortName}</span>
      {imageUrl && (
        <img
          alt=""
          loading="lazy"
          src={imageUrl}
          onError={(event) => {
            event.currentTarget.hidden = true
          }}
        />
      )}
      {champion.isThreeStar && (
        <span className="champion-stars" aria-label="三星棋子">
          ★★★
        </span>
      )}
      {cost && <span className="champion-cost">{cost}</span>}
    </span>
  )
}

