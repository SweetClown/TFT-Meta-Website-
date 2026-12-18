import { useEffect, useState } from 'react'
import { getChampionAssets, getChampionItems, getCompositionDetails } from '../services/compositionService'

export default function useCompositionDetails(selectedComposition, isDetailOpen) {
  const [detailState, setDetailState] = useState({
    compositionId: '',
    status: 'idle',
    data: null,
    error: '',
  })
  const [buildState, setBuildState] = useState({
    compositionId: '',
    status: 'idle',
    builds: {},
    errors: {},
  })
  const [appearanceState, setAppearanceState] = useState({
    compositionId: '',
    assets: {},
    error: '',
  })

  useEffect(() => {
    if (!isDetailOpen || !selectedComposition) return undefined

    const controller = new AbortController()
    const compositionId = selectedComposition.id
    getCompositionDetails(compositionId, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setDetailState({ compositionId, status: 'loaded', data, error: '' })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError') {
          setDetailState({ compositionId, status: 'error', data: null, error: error.message })
        }
      })

    return () => controller.abort()
  }, [isDetailOpen, selectedComposition])

  useEffect(() => {
    if (!isDetailOpen || !selectedComposition) return undefined

    const controller = new AbortController()
    const championIds = selectedComposition.itemCarrierIds?.length
      ? selectedComposition.itemCarrierIds
      : [selectedComposition.coreChampionId].filter(Boolean)

    async function loadItemBuilds() {
      const builds = {}
      const errors = {}

      for (const championId of championIds) {
        if (controller.signal.aborted) return

        try {
          builds[championId] = await getChampionItems(championId, {
            signal: controller.signal,
          })
        } catch (error) {
          if (controller.signal.aborted || error.name === 'AbortError') return
          errors[championId] = error.message
        }

        if (!controller.signal.aborted) {
          setBuildState({
            compositionId: selectedComposition.id,
            status: 'loading',
            builds: { ...builds },
            errors: { ...errors },
          })
        }
      }

      if (!controller.signal.aborted) {
        setBuildState({
          compositionId: selectedComposition.id,
          status: 'loaded',
          builds,
          errors,
        })
      }
    }

    loadItemBuilds()

    return () => controller.abort()
  }, [isDetailOpen, selectedComposition])

  useEffect(() => {
    if (!isDetailOpen || !selectedComposition) return undefined

    const controller = new AbortController()
    const championIds = selectedComposition.champions.map((champion) => champion.id)

    getChampionAssets(championIds, { signal: controller.signal })
      .then(({ assets }) => {
        setAppearanceState({
          compositionId: selectedComposition.id,
          assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
          error: assets.some((asset) => asset.error)
            ? '部分棋子頭像或費用資料暫時無法從 OP.GG 載入。'
            : '',
        })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setAppearanceState({
            compositionId: selectedComposition.id,
            assets: {},
            error: error.message,
          })
        }
      })

    return () => controller.abort()
  }, [isDetailOpen, selectedComposition])

  const currentDetail = detailState.compositionId === selectedComposition?.id
    ? detailState
    : null
  const detailComposition = currentDetail?.data
    ? { ...selectedComposition, ...currentDetail.data }
    : selectedComposition
  const detailLoading = !currentDetail || currentDetail.status === 'loading'
  const detailErrors = currentDetail?.error
    ? { positions: currentDetail.error, augments: currentDetail.error }
    : currentDetail?.data?.errors ?? {}
  const itemCarrierIds = selectedComposition?.itemCarrierIds?.length
    ? selectedComposition.itemCarrierIds
    : [selectedComposition?.coreChampionId].filter(Boolean)
  const carrierBuilds =
    buildState.compositionId === selectedComposition?.id ? buildState.builds : {}
  const carrierErrors =
    buildState.compositionId === selectedComposition?.id ? buildState.errors : {}
  const championAppearances =
    appearanceState.compositionId === selectedComposition?.id
      ? appearanceState.assets
      : {}
  const buildLoading =
    Boolean(selectedComposition) &&
    (buildState.compositionId !== selectedComposition.id ||
      buildState.status === 'loading')

  function prepareDetail(compositionId) {
    setDetailState({ compositionId, status: 'loading', data: null, error: '' })
  }

  return {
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
  }
}
