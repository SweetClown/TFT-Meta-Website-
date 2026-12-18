import './RecommendedAugments.css'

export default function RecommendedAugments({ recommendations, loading, error }) {
  const colors = [
    { id: 'silver', label: '銀牌' },
    { id: 'gold', label: '金牌' },
    { id: 'prismatic', label: '稜鏡' },
  ]
  const total = colors.reduce(
    (count, color) => count + (recommendations?.[color.id]?.length ?? 0),
    0,
  )

  return (
    <section className="detail-section detail-augment-section">
      <div className="detail-section-heading">
        <h3>推薦海克斯強化</h3>
        <span>
          {loading
            ? '正在讀取…'
            : error
              ? '讀取失敗'
              : total
                ? '各顏色推薦前三名・依 S/A/B 評級排序'
                : 'OP.GG 暫無可用資料'}
        </span>
      </div>
      {loading ? (
        <p className="augment-empty" role="status">正在讀取海克斯強化…</p>
      ) : error ? (
        <p className="augment-empty" role="alert">無法載入海克斯強化：{error}</p>
      ) : total ? (
        <div className="augment-color-grid">
          {colors.map((color) => {
            const augments = recommendations[color.id] ?? []

            return (
              <section
                className={`augment-color-group augment-color-${color.id}`}
                key={color.id}
                aria-label={`${color.label}海克斯強化`}
              >
                <h4>{color.label}</h4>
                {augments.length ? (
                  <ol className="augment-recommendation-list">
                    {augments.map((augment, index) => (
                      <li className="augment-recommendation" key={augment.id}>
                        <span className="augment-order">{index + 1}</span>
                        <img
                          className="augment-icon"
                          src={augment.imageUrl}
                          alt=""
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.hidden = true
                          }}
                        />
                        <div className="augment-copy">
                          <div className="augment-title-line">
                            <strong>{augment.name}</strong>
                            <span
                              className={`augment-rank augment-rank-${augment.rank.toLowerCase()}`}
                              aria-label={`${augment.rank}級推薦`}
                            >
                              {augment.rank}
                            </span>
                          </div>
                          <p>{augment.description}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="augment-empty">目前沒有此顏色的推薦資料</p>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <p className="augment-empty">OP.GG 尚無法提供這套陣容的可靠強化推薦。</p>
      )}
    </section>
  )
}

