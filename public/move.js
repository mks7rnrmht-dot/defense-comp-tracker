// 通常のHTMLとしても開けるように外部モジュールの読み込みを必要としない。
window.kivotactMoving = (() => {
  // アプリの自動保存より先に実行する。移行対象はこのツールが使うキーだけ。
  const legacy = 'https://defense-comp-tracker.vercel.app'
  const current = 'https://defence-tracker.kivotact.com'
  const tool = '戦術対抗戦 編成記録ツール'
  const contents = '対戦履歴、備考、自分の編成'
  const keys = [
    'defenseCompRecords',
    'defenseCompMyTeams',
  ]
  const done = 'kivotact-moved-v1'
  const backup = 'kivotact-before-move-v1'
  const channel = 'kivotact-move-v1'
  const params = new URLSearchParams(location.search)
  const mode = params.get('kivoMove')
  params.delete('kivoMove')
  const suffix = (params.size ? '?' + params : '') + location.hash
  const destination = current + '/' + suffix

  function readData() {
    const values = {}
    for (const key of keys) {
      const value = localStorage.getItem(key)
      if (value !== null) values[key] = value
    }
    return values
  }

  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid storage')
    for (const [key, value] of Object.entries(data)) {
      if (!keys.includes(key) || typeof value !== 'string') throw Error('Invalid entry')
      const parsed = JSON.parse(value)
      if (key === 'defenseCompRecords' && !Array.isArray(parsed)) throw Error('Invalid records')
      if (key === 'defenseCompMyTeams' && (!parsed || !Array.isArray(parsed.attack || []) ||
          !Array.isArray(parsed.defense || []))) throw Error('Invalid teams')
    }
  }

  // 空き容量不足に備えて先に退避する。書き込みに失敗した場合、元の状態に戻す。
  function replaceData(data) {
    for (const key of keys) {
      if (!(key in data)) localStorage.removeItem(key)
    }
    for (const [key, value] of Object.entries(data)) {
      localStorage.setItem(key, value)
      if (localStorage.getItem(key) !== value) throw Error('Write failed')
    }
  }

  function commit(data, previous, keepBackup) {
    if (JSON.stringify(previous) !== JSON.stringify(readData())) throw Error('Data changed')
    const priorBackup = localStorage.getItem(backup)
    if (keepBackup) localStorage.setItem(backup, JSON.stringify(previous))
    try {
      replaceData(data)
    } catch (error) {
      // 部分的に入った値を先に取り除き、復元に必要な領域を空ける。
      for (const key of keys) localStorage.removeItem(key)
      if (priorBackup === null) localStorage.removeItem(backup)
      else localStorage.setItem(backup, priorBackup)
      replaceData(previous)
      throw error
    }
  }

  function summarize(data) {
    try {
      validate(data)
      const records = JSON.parse(data.defenseCompRecords ?? '[]')
      const teams = JSON.parse(data.defenseCompMyTeams ?? '{}')
      // 未入力の枠も空文字で保存されるため、名前のある枠だけを数える。
      const count = (team = []) => team.filter(name => typeof name === 'string' && name.trim()).length
      return '対戦履歴 ' + records.length + '件 ・ 攻撃 ' + count(teams.attack) + '人 ・ 防衛 ' + count(teams.defense) + '人'
    } catch {
      return '保存内容を表示できません'
    }
  }

  function screen(title, text, actions = []) {
    document.title = title + ' | ' + tool
    const main = document.createElement('main')
    main.style.cssText = 'box-sizing:border-box;width:100%;max-width:520px;margin:auto;padding:28px 24px;background:#fff;color:#193657;font:15px/1.85 system-ui,sans-serif;border-radius:16px;box-shadow:0 10px 42px #16365414'
    document.body.style.cssText = 'margin:0;padding:16px 14px;background:#eff6fc;display:flex;flex-direction:column;box-sizing:border-box;min-height:100vh;min-height:100dvh;height:auto'
    document.documentElement.style.background = document.body.style.background
    const label = document.createElement('strong')
    label.textContent = tool
    label.style.color = '#126aa5'
    const heading = document.createElement('h1')
    heading.textContent = title
    heading.style.cssText = 'font-size:22px;line-height:1.5;color:#193657;margin:8px 0 12px'
    const info = document.createElement('p')
    info.style.cssText = 'white-space:pre-line;overflow-wrap:anywhere;margin:0 0 18px'
    info.textContent = text
    main.append(label, heading, info)
    for (const [name, action, detail] of actions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = name
      button.style.cssText = 'display:block;width:100%;padding:12px 8px;border:0;margin-top:10px;cursor:pointer;border-radius:8px;font:600 15px/1.5 system-ui,sans-serif;' +
        (main.querySelector('button') ? 'background:#e8f3fc;color:#145384' : 'background:#126aa5;color:white')
      if (detail) {
        const summary = document.createElement('span')
        summary.style.cssText = 'display:block;margin-top:4px;font:400 13px/1.6 system-ui,sans-serif'
        summary.textContent = detail
        button.append(summary)
      }
      button.onclick = action
      main.append(button)
    }
    document.body.replaceChildren(main)
  }

  const enter = () => location.replace(destination)
  const stay = () => location.replace(legacy + '/?kivoMove=stay' + (params.size ? '&' + params : '') + location.hash)
  const retry = () => location.reload()

  function offer(data) {
    const actions = [['以前のデータを引き継ぐ（別タブで開く）', send, summarize(data)], ['今回は旧URLで使う', stay], ['引き継がずに新URLを開く', enter]]
    function send() {
      const popup = window.open(current + '/?kivoMove=receive', '_blank')
      if (!popup) {
        screen('新しいタブを開けませんでした', 'ポップアップを許可してもう一度お試しください。旧URLのデータは残っています。', actions)
        return
      }
      screen('新しいタブを確認してください', '引き継ぎが終わるまでこのタブは閉じないでください。')
      let sent = false
      function stop() {
        clearTimeout(timer)
        window.removeEventListener('message', reply)
      }
      const timer = setTimeout(() => {
        stop()
        screen('引き継ぎを確認できませんでした', '新しいタブの状態を確認してください。旧URLのデータは残っています。', [['再確認する', retry], ['旧URLで使う', stay]])
      }, 120000)
      function reply(event) {
        if (event.origin !== current || event.source !== popup || event.data?.channel !== channel) return
        const type = event.data.type
        if (type === 'ready' && !sent) {
          sent = true
          popup.postMessage({ channel, type: 'copy', data, search: params.toString(), hash: location.hash }, current)
        } else if (sent && type === 'saved') {
          stop()
          try {
            if (JSON.stringify(readData()) !== JSON.stringify(data)) throw Error('Source changed')
            localStorage.setItem(done, '1')
          } catch {
            screen('コピーが完了しました', '旧URLのデータが変わったか、完了の印を保存できませんでした。必要に応じて再確認してください。', [['再確認する', retry]])
            return
          }
          screen('引き継ぎが完了しました', '新しいタブで続きをご利用ください。このタブは閉じて構いません。次回から新URLに移動します。')
        } else if (type === 'cancel') {
          stop()
          screen('引き継ぎを中止しました', '旧URLのデータは残っています。', [['もう一度試す', retry], ['旧URLで使う', stay]])
        }
      }
      window.addEventListener('message', reply)
    }
    screen('ツールのURLが変わりました', current + '\n\nこのブラウザの' + contents + 'を新URLへコピーします。旧URLのデータは残ります。ほかのタブで編集中の場合は、保存して閉じてから進めてください。', actions)
  }

  function receive() {
    const source = window.opener
    const reply = type => source?.postMessage({ channel, type }, legacy)
    function fail() {
      reply('cancel')
      screen('引き継ぎができませんでした', '元データは旧URLに残っています。別タブでの編集、ブラウザの保存許可と空き容量をご確認ください。', [['旧URLで再確認する', () => location.replace(legacy + '/?kivoMove=offer')]])
    }
    if (!source) return fail()
    screen('データを確認しています', '旧URLのタブは開いたままにしてください。')
    const timer = setTimeout(() => {
      window.removeEventListener('message', onCopy)
      fail()
    }, 15000)
    function onCopy(event) {
      if (event.origin !== legacy || event.source !== source ||
          event.data?.channel !== channel || event.data.type !== 'copy') return
      window.removeEventListener('message', onCopy)
      clearTimeout(timer)
      const { data, search, hash } = event.data
      try {
        validate(data)
        if (!Object.keys(data).length) throw Error('Empty')
        const previous = readData()
        const conflicts = Object.keys(previous).some(key => previous[key] !== data[key])
        const url = new URL(current)
        url.search = search
        url.hash = hash
        function save() {
          try {
            commit(data, previous, conflicts)
          } catch {
            fail()
            return
          }
          reply('saved')
          window.opener = null
          location.replace(url)
        }
        if (!conflicts) return save()
        if (localStorage.getItem(backup) !== null) {
          reply('cancel')
          screen('前回の控えが残っています', '新URLの内容を保護するため、引き継ぎを中止しました。先に前回の控えを確認してください。', [['控えを確認する', () => location.replace('/?kivoMove=manage')]])
          return
        }
        screen('使うデータを選択', '以前の対戦履歴や編成で続けるには「以前のデータを引き継ぐ」を選んでください。新URLのデータはこのブラウザに控えとして残り、あとで元に戻せます。\n\nどちらを選んでも旧URLのデータは残ります。新旧のデータは統合されません。', [
          ['以前のデータを引き継ぐ', save, summarize(data)],
          ['引き継がずに新URLのデータを使う', () => { reply('cancel'); enter() }, summarize(previous)],
        ])
      } catch { fail() }
    }
    window.addEventListener('message', onCopy)
    reply('ready')
  }

  function manage() {
    const stored = localStorage.getItem(backup)
    const actions = [['ツールに戻る', enter], ['旧URLのデータを確認する', () => location.assign(legacy + '/?kivoMove=offer')]]
    if (stored !== null) {
      actions.push(['現在の内容と控えを入れ替える', () => {
        if (!confirm('ほかのタブの編集を終了してから入れ替えてください。現在の内容は控えになります。')) return
        try {
          const data = JSON.parse(stored)
          validate(data)
          if (stored !== localStorage.getItem(backup)) throw Error('Backup changed')
          commit(data, readData(), true)
          enter()
        } catch {
          screen('入れ替えができませんでした', '保存領域と控えの状態をご確認ください。', [['戻る', retry]])
        }
      }])
      actions.push(['控えを削除する', () => {
        if (confirm('このブラウザに退避した控えだけを削除します。元に戻せません。削除しますか？')) {
          if (stored === localStorage.getItem(backup)) localStorage.removeItem(backup)
          retry()
        }
      }])
    }
    screen('データの引き継ぎ', '旧URLを利用していた端末とブラウザで操作してください。移動前に作業内容を保存してください。' + (stored !== null ? '\nこのブラウザには移行前の控えがあります。' : ''), actions)
  }

  function handleMove() {
    if (location.origin === current) {
      if (mode === 'receive') receive()
      else if (mode === 'manage') manage()
      else return false
    } else if (location.origin === legacy) {
      if (mode === 'stay') {
        localStorage.removeItem(done)
        return false
      }
      const data = readData()
      if (mode === 'offer' && !Object.keys(data).length) {
        screen('旧URLにデータがありません', '以前使っていた端末とブラウザでお試しください。', [['新URLを開く', enter]])
      } else if (!Object.keys(data).length || (mode !== 'offer' && localStorage.getItem(done))) enter()
      else offer(data)
    } else return false
    return true
  }

  function startMigration() {
    try {
      return handleMove()
    } catch {
      screen('保存データを確認できませんでした', 'ブラウザのサイトデータの保存を許可してから、もう一度お試しください。', [['再確認する', retry], ['新URLを開く', enter]])
      return true
    }
  }
  return startMigration()
})()
