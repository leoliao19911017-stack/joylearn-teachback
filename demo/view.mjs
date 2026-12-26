// All lesson text enters the document as text nodes. No remote media or HTML in lessons.
function el(tag, cls = '', ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}

function button(label, fn, cls = '') {
  const b = el('button', cls, label)
  b.type = 'button'
  b.addEventListener('click', fn)
  return b
}

function picture(scene, title) {
  if (!scene) return el('div', 'story', title)
  if (scene.kind === 'clues') {
    const lines = scene.text.match(/[^。！？]+[。！？]?/gu) ?? [scene.text]
    return el('div', 'story', ...lines.map(line => el('p', '', line)))
  }
  if (scene.kind === 'blocks') {
    const grid = el('div', 'squares')
    for (let i = 1; i <= 6; i++) {
      grid.append(el('div', i === scene.back ? 'tile special' : i <= 3 ? 'empty' : 'tile'))
    }
    const box = el('div', 'diagram', el('small', '', '后排'), grid, el('small', '', '前排 · 靠近你'))
    box.setAttribute('role', 'img')
    box.setAttribute('aria-label',
      '俯视图。前排三块，后排从左到右依次为' + [1,2,3].map(i => scene.back === i ? '有积木' : '空格').join('、'))
    return box
  }
  const labels = { triangle: '三角形', circle: '圆形', square: '正方形' }
  const order = scene.items.map(item => labels[item.shape])
  const cards = scene.items.map(item => el('div', 'card', el('span', item.shape + ' ' + item.color)))
  const strip = el('div', 'strip', ...cards)
  strip.setAttribute('role', 'img')
  strip.setAttribute('aria-label', '从左到右依次是' + order.join('、'))
  return strip
}

function mount(catalog, startSession) {
  const root = document.querySelector('main')
  let course, session, hidden
  let solo = false
  const isDelayed = () => course.rounds.length >= 3
  const nameFor = i => i === 0 ? '试一试' : isDelayed() && i === course.rounds.length - 1 ? '隔天挑战' : '换个条件'
  function open(lesson) {
    course = lesson
    hidden = false
    session = startSession(course)
    render()
  }
  function act(type, values = {}) {
    const before = session.getState().index
    const after = session.dispatch({ type, ...values })
    // Keep the picture covered while a listener reconstructs this round.
    if (after.index !== before || after.phase === 'done') hidden = false
    render()
  }
  function render() {
    const { index, phase, hinted, results } = session.getState()
    const current = course.rounds[index]
    const onIntro = phase === 'intro'
    const done = phase === 'done'
    const teaching = phase === 'teach'
    const title = el('h1', '', onIntro ? course.title : done ? '今天教会了什么？' :
      teaching ? (solo ? '讲给玩偶听' : '讲给家长听') : current.prompt)
    title.tabIndex = -1
    const tabs = el('nav', '', ...catalog.map(lesson => {
      const tab = button(lesson.title, () => {
        if (course !== lesson) open(lesson)
      })
      if (lesson === course) tab.setAttribute('aria-current', 'page')
      return tab
    }))
    tabs.setAttribute('aria-label', '换课将开始新一局')
    const brand = el('div', 'brand', el('span', 'mark', '✦'), 'JoyLearn')
    const header = el('header', '', brand, tabs)
    const stamp = done ? '课堂回顾' : onIntro ? '今天，换你来教' :
      nameFor(index) + '   /   ' + (index + 1) + ' · ' + course.rounds.length
    const panel = el('article', '', el('div', 'stamp', stamp), title)
    const art = el('section', 'art ' + (current.scene?.kind ?? ''))
    const left = el('div', 'paper')
    const view = picture(current.scene, course.title)
    const back = el('div', 'hidden', el('span', '', '✦'), '把画面讲给我听')
    const toggle = button('', () => { hidden = !hidden; updateImage() }, 'cover')
    function updateImage() {
      view.hidden = hidden
      back.hidden = !hidden
      toggle.textContent = hidden ? '揭开画面' : '藏起画面'
      toggle.setAttribute('aria-pressed', String(hidden))
    }
    updateImage()
    left.append(view, back)
    art.append(left, toggle)
    const text = (s, cls = '') => el('p', cls, solo ? s.replaceAll('家长', '玩偶') : s)
    if (solo && !done) panel.append(text('自己练时，替玩偶动手，也替它提问。', 'fine'))
    const actions = el('div', 'actions')
    if (onIntro) {
      panel.append(text(course.goal, 'lead'), text(course.intro))
      actions.append(button('开始挑战  →', () => act('start'), 'main'))
      if (isDelayed()) actions.append(button('直接试隔天题', () =>
        act('start', { from: course.rounds.length - 1 }), 'minor'))
    } else if (done) {
      panel.append(text(course.goal, 'lead'))
      const choices = { explained: '讲过了', practice: '想再练习', skipped: '暂时跳过' }
      for (const r of results) {
        const pos = course.rounds.findIndex(item => item.id === r.id)
        const report = r.attempts + ' 次尝试' + (r.hinted ? ' · 看过提示' : '')
        panel.append(el('div', 'report', el('strong', '', nameFor(pos)), report, el('b', '', choices[r.reflection])))
      }
      panel.append(text('这是本次的尝试和自述。关掉页面后记录就会消失。', 'fine'))
      actions.append(button('再来一次', () => open(course), 'main'))
      if (catalog.length > 1) actions.append(button('换一课  →', () =>
        open(catalog[(catalog.indexOf(course) + 1) % catalog.length]), 'minor'))
    } else if (teaching) {
      panel.append(text(current.teach, 'lead'))
      const ask = el('details', 'ask', el('summary', '', solo ? '玩偶也想问' : '家长可以这样问'), text(current.ask))
      const review = el('details', '', el('summary', '', '回看思路'), text(current.explanation))
      panel.append(ask, review)
      for (const [value, label] of [['explained', '我讲好了'], ['practice', '还想练'], ['skipped', '跳过讲解']]) {
        actions.append(button(label, () => act('reflect', { value }), value === 'explained' ? 'main' : 'minor'))
      }
      if (isDelayed() && index === course.rounds.length - 2) {
        panel.append(text('下一题可以留到明天。重新打开时选「直接试隔天题」。', 'fine'))
      }
    } else {
      if (phase === 'retry') panel.append(text('再对照画面想一想，可以换一种办法。', 'note'))
      if (hinted) panel.append(text(current.hint, 'note'))
      const choices = el('div', 'choices')
      current.choices.forEach((value, i) => {
        choices.append(button(el('span', 'answer', el('b', '', String.fromCharCode(65 + i)), value), () => {
          if (phase === 'retry') session.dispatch({ type: 'retry' })
          act('answer', { index: i })
        }))
      })
      panel.append(choices)
      if (!hinted) actions.append(button('给我一点提示', () => {
        if (phase === 'retry') session.dispatch({ type: 'retry' })
        act('hint')
      }, 'minor'))
      panel.append(el('details', '', el('summary', '', '回看玩法'), text(course.intro)))
    }
    if (actions.childNodes.length) panel.append(actions)
    const footer = el('footer', '', el('span', '', '离线课堂   /   不录音 · 不保存进度'),
      button(solo ? '切换到亲子模式' : '我想自己练', () => { solo = !solo; render() }, 'plain'))
    if (!onIntro && !done) footer.append(button('重新开始', () => open(course), 'plain'))
    root.replaceChildren(header, el('div', 'layout', art, panel), footer)
    title.focus({ preventScroll: true })
  }
  open(catalog[0])
}
