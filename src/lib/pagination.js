export const HISTORY_PAGE_SIZE = 30

/**
 * 配列を指定ページ・1ページ件数で切り出す純粋関数。
 * page が範囲外の場合は 1..totalPages に収める。
 */
export function paginateItems(items, page, pageSize = HISTORY_PAGE_SIZE) {
  const list = Array.isArray(items) ? items : []
  const size = Math.max(1, Number(pageSize) || HISTORY_PAGE_SIZE)
  const total = list.length
  const totalPages = Math.max(1, Math.ceil(total / size))
  const clampedPage = Math.min(totalPages, Math.max(1, Math.floor(Number(page) || 1)))
  const start = (clampedPage - 1) * size
  const end = Math.min(total, start + size)

  return {
    items: list.slice(start, end),
    page: clampedPage,
    totalPages,
    startIndex: total === 0 ? 0 : start + 1,
    endIndex: end,
    total,
  }
}

/**
 * ページ番号ボタンの配列を組み立てる（7ページ超は '...' で省略）。
 */
export function buildPageNumbers(currentPage, totalPages) {
  const total = Math.max(1, Math.floor(Number(totalPages) || 1))
  const current = Math.min(total, Math.max(1, Math.floor(Number(currentPage) || 1)))
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages = new Set([1, total, current, current - 1, current + 1])
  if (current <= 3) {
    pages.add(2)
    pages.add(3)
    pages.add(4)
  } else if (current >= total - 2) {
    pages.add(total - 1)
    pages.add(total - 2)
    pages.add(total - 3)
  }

  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const result = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...')
    }
    result.push(sorted[i])
  }
  return result
}
