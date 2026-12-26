import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { STORAGE_KEY, MY_TEAMS_KEY, normalizeRecord, serializeMyTeamDefaults, serializeRecord } from '../storage.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '../../..')
const moveJsPath = path.join(projectRoot, 'public', 'move.js')
const publicDir = path.join(projectRoot, 'public')
const stylesDir = path.join(projectRoot, 'src', 'styles')

const LEGACY_ORIGIN = 'https://defense-comp-tracker.vercel.app'
const CURRENT_ORIGIN = 'https://defence-tracker.kivotact.com'

function createMockElement(tag) {
  const el = {
    tagName: tag.toUpperCase(),
    textContent: '',
    type: '',
    onclick: null,
    style: { cssText: '', color: '' },
    children: [],
    append(...nodes) {
      this.children.push(...nodes)
    },
    replaceChildren(...nodes) {
      this.children = [...nodes]
    },
    querySelector(selector) {
      const target = selector.toUpperCase()
      for (const child of this.children) {
        if (child.tagName === target) return child
      }
      return null
    },
  }
  return el
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      map.set(key, String(value))
    },
    removeItem(key) {
      map.delete(key)
    },
    snapshot() {
      return Object.fromEntries(map.entries())
    },
  }
}

function runMoveScript({ origin, search = '', hash = '', storage = {}, opener = null }) {
  const code = fs.readFileSync(moveJsPath, 'utf8')
  const localStorage = createMemoryStorage(storage)
  const listeners = new Map()
  const postedToOpener = []
  const replacedUrls = []
  const body = createMockElement('body')
  const documentElement = { style: { background: '' } }
  const document = {
    title: '',
    body,
    documentElement,
    createElement: createMockElement,
  }
  const location = {
    origin,
    search,
    hash,
    replace(url) {
      replacedUrls.push(String(url))
    },
    assign(url) {
      replacedUrls.push(String(url))
    },
    reload() {},
  }
  const openerMock = opener
    ? {
        postMessage(msg, targetOrigin) {
          postedToOpener.push({ msg, targetOrigin })
        },
      }
    : null

  const windowObj = {
    location,
    opener: openerMock,
    open() {
      return null
    },
    addEventListener(type, fn) {
      const arr = listeners.get(type) || []
      arr.push(fn)
      listeners.set(type, arr)
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type) || []
      listeners.set(type, arr.filter((item) => item !== fn))
    },
  }

  const context = vm.createContext({
    window: windowObj,
    document,
    location,
    localStorage,
    URL,
    URLSearchParams,
    JSON,
    Object,
    Array,
    Error,
    setTimeout: () => 1,
    clearTimeout: () => {},
  })

  vm.runInContext(code, context, { filename: 'public/move.js' })

  function dispatchMessage(event) {
    for (const fn of [...(listeners.get('message') || [])]) {
      fn(event)
    }
  }

  function findButtons() {
    const main = body.children[0]
    if (!main) return []
    return main.children.filter((c) => c.tagName === 'BUTTON')
  }

  return {
    moving: windowObj.kivotactMoving,
    document,
    localStorage,
    postedToOpener,
    replacedUrls,
    dispatchMessage,
    findButtons,
    openerMock,
  }
}

function collectLocalCssUrls(cssFileName) {
  const content = fs.readFileSync(path.join(stylesDir, cssFileName), 'utf8')
  const urls = new Set()
  const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g
  let match
  while ((match = re.exec(content)) !== null) {
    const raw = match[2].trim()
    if (raw.startsWith('/') && !raw.startsWith('//')) {
      urls.add(raw.split(/[?#]/)[0])
    }
  }
  return [...urls].sort()
}

describe('public/move.js v2 compatibility', () => {
  const v2Records = [
    serializeRecord(normalizeRecord({
      id: 'v2-rec-1',
      savedAt: '2026-12-20T10:00:00.000Z',
      kind: 'oppAttack',
      opponent: { name: 'テスト相手A' },
      defenseResult: 'Win',
      characters: ['シュン', '', 'ユウカ', 'ホシノ', 'シロコ（水着）', ''],
      myCharacters: ['シュン', 'ホシノ', '', 'ツバキ', 'ナギサ', 'ヒビキ'],
      notes: 'v2メモ',
    })),
    serializeRecord(normalizeRecord({
      id: 'v2-rec-2',
      savedAt: '2026-12-21T10:00:00.000Z',
      kind: 'oppDefense',
      opponent: { name: 'テスト相手B' },
      defenseResult: 'Lose',
      characters: ['イオリ', 'マリナ', 'ユウカ', '', '', 'ナギサ'],
      myCharacters: ['', '', '', '', '', ''],
      notes: '',
    })),
  ]

  const v2MyTeams = serializeMyTeamDefaults({
    attack: ['シュン', '', 'ホシノ', '   ', 'シロコ（水着）', ''],
    defense: ['ユウカ', 'ツバキ', '', '', 'ナギサ', 'ヒビキ'],
  })

  it('accepts v2 length-6 arrays with empty slots and excludes blanks in summary count', () => {
    const env = runMoveScript({
      origin: LEGACY_ORIGIN,
      storage: {
        [STORAGE_KEY]: JSON.stringify(v2Records),
        [MY_TEAMS_KEY]: JSON.stringify(v2MyTeams),
      },
    })

    expect(env.moving).toBe(true)
    const buttons = env.findButtons()
    expect(buttons.length).toBeGreaterThanOrEqual(1)
    const summarySpan = buttons[0].children[0]
    expect(summarySpan.textContent).toBe('対戦履歴 2件 ・ 攻撃 3人 ・ 防衛 4人')
    expect(env.document.title).toContain('ツールのURLが変わりました')
  })

  it('counts zero members when all 6 slots are empty or whitespace', () => {
    const emptyTeams = serializeMyTeamDefaults({
      attack: ['', '  ', '', '', '', ''],
      defense: ['', '', '', '', '', ''],
    })
    const env = runMoveScript({
      origin: LEGACY_ORIGIN,
      storage: {
        [STORAGE_KEY]: JSON.stringify([]),
        [MY_TEAMS_KEY]: JSON.stringify(emptyTeams),
      },
    })

    expect(env.moving).toBe(true)
    const summarySpan = env.findButtons()[0].children[0]
    expect(summarySpan.textContent).toBe('対戦履歴 0件 ・ 攻撃 0人 ・ 防衛 0人')
  })

  it('transfers valid v2 payload into current origin localStorage without mutation', () => {
    const incomingData = {
      [STORAGE_KEY]: JSON.stringify(v2Records),
      [MY_TEAMS_KEY]: JSON.stringify(v2MyTeams),
    }
    const env = runMoveScript({
      origin: CURRENT_ORIGIN,
      search: '?kivoMove=receive',
      opener: true,
    })

    expect(env.moving).toBe(true)
    expect(env.postedToOpener).toEqual([
      { msg: { channel: 'kivotact-move-v1', type: 'ready' }, targetOrigin: LEGACY_ORIGIN },
    ])

    env.dispatchMessage({
      origin: LEGACY_ORIGIN,
      source: env.openerMock,
      data: {
        channel: 'kivotact-move-v1',
        type: 'copy',
        data: incomingData,
        search: '',
        hash: '',
      },
    })

    expect(env.localStorage.getItem(STORAGE_KEY)).toBe(incomingData[STORAGE_KEY])
    expect(env.localStorage.getItem(MY_TEAMS_KEY)).toBe(incomingData[MY_TEAMS_KEY])
    expect(env.postedToOpener[1]).toEqual({
      msg: { channel: 'kivotact-move-v1', type: 'saved' },
      targetOrigin: LEGACY_ORIGIN,
    })
    expect(env.replacedUrls).toEqual([`${CURRENT_ORIGIN}/`])
  })

  it('rejects malformed payloads during receive without overwriting existing v2 data', () => {
    const existingRecords = JSON.stringify(v2Records)
    const env = runMoveScript({
      origin: CURRENT_ORIGIN,
      search: '?kivoMove=receive',
      storage: { [STORAGE_KEY]: existingRecords },
      opener: true,
    })

    env.dispatchMessage({
      origin: LEGACY_ORIGIN,
      source: env.openerMock,
      data: {
        channel: 'kivotact-move-v1',
        type: 'copy',
        data: { [STORAGE_KEY]: JSON.stringify({ notAnArray: true }) },
        search: '',
        hash: '',
      },
    })

    expect(env.localStorage.getItem(STORAGE_KEY)).toBe(existingRecords)
    expect(env.postedToOpener.at(-1)).toEqual({
      msg: { channel: 'kivotact-move-v1', type: 'cancel' },
      targetOrigin: LEGACY_ORIGIN,
    })
    expect(env.document.title).toContain('引き継ぎができませんでした')
  })

  it('shows accurate summaries on conflict choice and backs up prior data', () => {
    const previousTeams = serializeMyTeamDefaults({
      attack: ['シュン', '', '', '', '', ''],
      defense: ['ユウカ', 'ツバキ', '', '', '', ''],
    })
    const env = runMoveScript({
      origin: CURRENT_ORIGIN,
      search: '?kivoMove=receive',
      storage: {
        [STORAGE_KEY]: JSON.stringify([v2Records[0]]),
        [MY_TEAMS_KEY]: JSON.stringify(previousTeams),
      },
      opener: true,
    })

    const incomingData = {
      [STORAGE_KEY]: JSON.stringify(v2Records),
      [MY_TEAMS_KEY]: JSON.stringify(v2MyTeams),
    }

    env.dispatchMessage({
      origin: LEGACY_ORIGIN,
      source: env.openerMock,
      data: {
        channel: 'kivotact-move-v1',
        type: 'copy',
        data: incomingData,
        search: '',
        hash: '',
      },
    })

    const buttons = env.findButtons()
    expect(buttons).toHaveLength(2)
    expect(buttons[0].children[0].textContent).toBe('対戦履歴 2件 ・ 攻撃 3人 ・ 防衛 4人')
    expect(buttons[1].children[0].textContent).toBe('対戦履歴 1件 ・ 攻撃 1人 ・ 防衛 2人')

    buttons[0].onclick()
    expect(env.localStorage.getItem(STORAGE_KEY)).toBe(incomingData[STORAGE_KEY])
    expect(JSON.parse(env.localStorage.getItem('kivotact-before-move-v1'))).toEqual({
      [STORAGE_KEY]: JSON.stringify([v2Records[0]]),
      [MY_TEAMS_KEY]: JSON.stringify(previousTeams),
    })
  })
})

describe('bundled local CSS assets and theme guard', () => {
  it('matches every local url(/...) in gameFonts.css, gameFontsJp.css, and app.css 100%', () => {
    const fontUrls = [
      ...new Set([
        ...collectLocalCssUrls('gameFonts.css'),
        ...collectLocalCssUrls('gameFontsJp.css'),
      ]),
    ].sort()
    const appUrls = collectLocalCssUrls('app.css')
    const themeUrls = collectLocalCssUrls('themes.css')

    const allUrls = [...new Set([...fontUrls, ...appUrls, ...themeUrls])]
    expect(allUrls.length).toBeGreaterThan(0)

    for (const urlPath of allUrls) {
      const target = path.join(publicDir, urlPath.slice(1))
      expect(fs.existsSync(target), `missing asset for ${urlPath}`).toBe(true)
      expect(fs.statSync(target).size, `empty asset for ${urlPath}`).toBeGreaterThan(0)
    }

    const diskFonts = fs
      .readdirSync(path.join(publicDir, 'fonts'))
      .sort()
    expect(diskFonts).toContain('OFL.txt')
    const diskWoff2 = diskFonts.filter((name) => name.endsWith('.woff2'))
    expect(diskWoff2).toHaveLength(10)
    expect(fontUrls).toEqual(diskWoff2.map((name) => `/fonts/${name}`).sort())

    const diskUi = fs
      .readdirSync(path.join(publicDir, 'ui'))
      .filter((name) => !name.startsWith('.'))
      .sort()
    expect(diskUi).toEqual(['Card_Bg.webp'])
    const appUiUrls = appUrls.filter((u) => u.startsWith('/ui/')).sort()
    expect(appUiUrls).toEqual(['/ui/Card_Bg.webp'])
  })

  it('scopes color-scheme: dark to :root:has(.appShell) in themes.css', () => {
    const themes = fs.readFileSync(path.join(stylesDir, 'themes.css'), 'utf8')
    const rootBlock = themes.match(/:root\s*\{([^}]*)\}/)
    expect(rootBlock).not.toBeNull()
    expect(rootBlock[1]).not.toMatch(/color-scheme\s*:\s*dark/i)
    expect(themes).toMatch(/:root:has\(\.appShell\)\s*\{[^}]*color-scheme\s*:\s*dark/i)
  })
})
