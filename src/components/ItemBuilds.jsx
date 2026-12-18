import './ItemBuilds.css'

export default function ItemBuilds({
  selectedComposition,
  itemCarrierIds,
  carrierBuilds,
  carrierErrors,
  buildLoading,
}) {
  return (
    <section className="detail-section detail-item-section">
      <div className="detail-section-heading">
        <h3>各英雄推薦裝備</h3>
        <span>{itemCarrierIds.length} 位持裝英雄</span>
      </div>
      {buildLoading ? (
        <p className="build-status">正在依序讀取持裝英雄的 OP.GG 出裝…</p>
      ) : itemCarrierIds.length ? (
        <div className="item-build-list">
          {itemCarrierIds.map((championId) => {
            const champion = selectedComposition.champions.find(
              (unit) => unit.id === championId,
            )
            const build = carrierBuilds[championId]
            const error = carrierErrors[championId]

            return (
              <article className="item-build-group" key={championId}>
                <div className="item-build-heading">
                  <strong>{champion?.name ?? build?.championName}</strong>
                  <span>
                    {build?.stats
                      ? `前四率 ${build.stats.topFourRate}%・${build.stats.matches.toLocaleString()} 場`
                      : error
                        ? '讀取失敗'
                        : build
                          ? '暫無足夠樣本'
                          : '等待資料'}
                  </span>
                </div>
                {error ? (
                  <p className="build-status is-error" role="alert">
                    {error}
                  </p>
                ) : build?.items.length ? (
                  <div className="item-list">
                    {build.items.map((item, index) => (
                      <article className="item-row" key={`${item.id}-${index}`}>
                        <span className={`item-icon item-${index + 1}`}>
                          <span className="item-fallback">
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
                        <div>
                          <strong>{item.name}</strong>
                          <span title={item.description}>
                            {item.description || build.championName}
                          </span>
                        </div>
                        <span className="item-priority">{index + 1}</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="build-status">
                    {build
                      ? 'OP.GG 暫無足夠樣本提供這位英雄的裝備組合。'
                      : '尚未取得這位英雄的裝備資料。'}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <p className="build-status">此陣容尚未標示持裝英雄。</p>
      )}
    </section>
  )
}
