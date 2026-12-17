// 与后端 config.DATASETS 的 id 一致；显示名走 i18n key `dataset.<id>`
export const DATASET_IDS = ['ausnut2023', 'cn_food'] as const
export type DatasetId = (typeof DATASET_IDS)[number]
export const DEFAULT_DATASET_ID: DatasetId = 'ausnut2023'

export function isDatasetId(value: unknown): value is DatasetId {
  return (DATASET_IDS as readonly unknown[]).includes(value)
}
