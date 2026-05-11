;(function () {
  let STATE = null
  let JOB_ID = null

  if (!window.__JOB__) {
    initIndexPage()
  } else {
    JOB_ID = window.__JOB__.id
    STATE = {
      checklist: window.__JOB__.checklist,
      topics:    window.__JOB__.topics,
      keywords:  window.__JOB__.keywords,
      questions: window.__JOB__.questions,
      quiz:      window.__JOB__.quiz || [],
      notes:     window.__JOB__.notes,
    }
    initJobPage()
  }

  // ── Index page ─────────────────────────────────────────────────────────────

  function initIndexPage() {
    document.querySelectorAll('[data-date]').forEach(el => {
      const diff = new Date(el.dataset.date) - new Date()
      if (diff <= 0) { el.textContent = 'Interview passed'; return }
      const d = Math.floor(diff / 86400000)
      const h = Math.floor(diff / 3600000)
      el.textContent = d > 0 ? `In ${d} day${d === 1 ? '' : 's'}` : `In ${h}h`
    })
  }

  // ── Job page ───────────────────────────────────────────────────────────────

  function initJobPage() {
    initCountdown()
    initTabs()
    initNotes()
    renderChecklist()
    renderTopics()
    renderKeywords()
    renderQuestions()
    renderQuiz()
  }

  function initCountdown() {
    const badge = document.getElementById('countdown-badge')
    const input = document.getElementById('interview-date-input')
    if (!badge) return

    function tick() {
      const dateStr = input ? input.value : ''
      if (!dateStr) { badge.hidden = true; return }
      badge.hidden = false
      const diff = new Date(dateStr) - new Date()
      if (diff <= 0) { badge.textContent = 'Interview time!'; return }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      badge.textContent = `In ${h}h ${m}m`
    }

    tick()
    setInterval(tick, 60000)
  }

  function initTabs() {
    const tabs = document.querySelectorAll('.tab')
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'))
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'))
        tab.classList.add('active')
        document.getElementById('tab-' + tab.dataset.tab).classList.add('active')
        history.replaceState(null, '', '#' + tab.dataset.tab)
      })
    })

    const hash = location.hash.slice(1)
    if (hash) {
      const target = document.querySelector(`.tab[data-tab="${hash}"]`)
      if (target) target.click()
    }
  }

  function initNotes() {
    const notesArea = document.getElementById('notes-area')
    if (!notesArea) return
    notesArea.value = STATE.notes
    let timer = null
    notesArea.addEventListener('input', () => {
      STATE.notes = notesArea.value
      clearTimeout(timer)
      timer = setTimeout(() => {
        persist()
        const status = document.getElementById('notes-status')
        if (status) {
          status.textContent = 'Saved'
          setTimeout(() => { status.textContent = '' }, 1500)
        }
      }, 800)
    })
  }

  // ── Interview date ─────────────────────────────────────────────────────────

  function updateInterviewDate(val) {
    fetch('/jobs/' + JOB_ID, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interview_at: val }),
    })
    const badge = document.getElementById('countdown-badge')
    if (!badge) return
    if (!val) { badge.hidden = true; return }
    badge.hidden = false
    const diff = new Date(val) - new Date()
    if (diff <= 0) { badge.textContent = 'Interview time!'; return }
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    badge.textContent = `In ${h}h ${m}m`
  }

  // ── Checklist ──────────────────────────────────────────────────────────────

  function addCheckItem() {
    STATE.checklist.push({ id: uid(), text: 'New item', done: false })
    persist()
    renderChecklist()
    focusLastIn('checklist-list')
  }

  function toggleCheck(id) {
    const item = STATE.checklist.find(c => c.id === id)
    if (!item) return
    item.done = !item.done
    persist()
    renderChecklist()
  }

  function updateCheckText(id, val) {
    const item = STATE.checklist.find(c => c.id === id)
    if (item) { item.text = val; persist() }
  }

  function renderChecklist() {
    const el = document.getElementById('checklist-list')
    el.innerHTML = ''
    STATE.checklist.forEach(item => {
      const div = document.createElement('div')
      div.className = 'check-item' + (item.done ? ' done' : '')
      div.innerHTML = `
        <div class="check-box" onclick="toggleCheck('${item.id}')">${item.done ? '✓' : ''}</div>
        <input class="check-text" value="${esc(item.text)}" onchange="updateCheckText('${item.id}', this.value)" />
        <button class="item-delete" onclick="deleteItem('checklist', '${item.id}')">×</button>
      `
      el.appendChild(div)
    })
    updateDonut()
  }

  function updateDonut() {
    const total = STATE.checklist.length
    const done = STATE.checklist.filter(c => c.done).length
    const pct = total === 0 ? 0 : Math.round((done / total) * 100)
    const ring = document.getElementById('donut-ring')
    const label = document.getElementById('donut-label')
    const stat = document.getElementById('donut-stat')
    if (ring) ring.setAttribute('stroke-dasharray', `${pct} ${100 - pct}`)
    if (label) label.textContent = pct + '%'
    if (stat) stat.textContent = `${done} of ${total}`
  }

  // ── Topics ─────────────────────────────────────────────────────────────────

  function addTopic() {
    STATE.topics.push({ id: uid(), title: 'New topic', body: '' })
    persist()
    renderTopics()
    focusLastIn('topics-list')
  }

  function renderTopics() {
    const el = document.getElementById('topics-list')
    el.innerHTML = ''
    STATE.topics.forEach(topic => {
      const bodyId = 'tbody-' + topic.id
      const chevId = 'tchev-' + topic.id
      const div = document.createElement('div')
      div.className = 'topic-item'
      div.innerHTML = `
        <div class="topic-header" onclick="toggleExpand('${bodyId}', '${chevId}')">
          <input class="topic-title" value="${esc(topic.title)}"
            onclick="event.stopPropagation()"
            onchange="updateField('topics', '${topic.id}', 'title', this.value)" />
          <button class="item-delete" onclick="event.stopPropagation(); deleteItem('topics', '${topic.id}')">×</button>
          <span class="chevron" id="${chevId}">▼</span>
        </div>
        <div class="topic-body hidden" id="${bodyId}">
          <textarea
            oninput="autoResize(this); updateField('topics', '${topic.id}', 'body', this.value)">${esc(topic.body)}</textarea>
        </div>
      `
      el.appendChild(div)
    })
  }

  // ── Keywords ───────────────────────────────────────────────────────────────

  function addKeyword() {
    STATE.keywords.push({ id: uid(), term: 'Term', def: 'Definition' })
    persist()
    renderKeywords()
    focusLastIn('keywords-list')
  }

  function renderKeywords() {
    const el = document.getElementById('keywords-list')
    el.innerHTML = ''
    STATE.keywords.forEach(kw => {
      const div = document.createElement('div')
      div.className = 'keyword-item'
      div.innerHTML = `
        <div class="keyword-term-wrap">
          <input class="keyword-term" value="${esc(kw.term)}"
            onchange="updateField('keywords', '${kw.id}', 'term', this.value)" />
        </div>
        <div class="keyword-def-wrap">
          <textarea class="keyword-def" rows="2"
            onchange="updateField('keywords', '${kw.id}', 'def', this.value)">${esc(kw.def)}</textarea>
          <button class="item-delete" onclick="deleteItem('keywords', '${kw.id}')">×</button>
        </div>
      `
      el.appendChild(div)
    })
  }

  // ── Questions ──────────────────────────────────────────────────────────────

  function addQuestion() {
    STATE.questions.push({ id: uid(), q: 'New question', tag: 'technical', notes: '' })
    persist()
    renderQuestions()
    focusLastIn('questions-list')
  }

  function renderQuestions() {
    const el = document.getElementById('questions-list')
    el.innerHTML = ''
    const tags = ['technical', 'behavioural', 'company']
    STATE.questions.forEach(q => {
      const bodyId = 'qbody-' + q.id
      const div = document.createElement('div')
      div.className = 'question-item'
      const tagOpts = tags.map(t =>
        `<option value="${t}" ${q.tag === t ? 'selected' : ''}>${t}</option>`
      ).join('')
      div.innerHTML = `
        <div class="question-header" onclick="toggleExpand('${bodyId}', null)">
          <input class="question-q" value="${esc(q.q)}"
            onclick="event.stopPropagation()"
            onchange="updateField('questions', '${q.id}', 'q', this.value)" />
          <select class="question-tag tag-${q.tag}"
            onclick="event.stopPropagation()"
            onchange="updateField('questions', '${q.id}', 'tag', this.value); this.className='question-tag tag-'+this.value">
            ${tagOpts}
          </select>
          <button class="item-delete" onclick="event.stopPropagation(); deleteItem('questions', '${q.id}')">×</button>
        </div>
        <div class="question-body hidden" id="${bodyId}">
          <textarea onchange="updateField('questions', '${q.id}', 'notes', this.value)">${esc(q.notes || '')}</textarea>
        </div>
      `
      el.appendChild(div)
    })
  }

  // ── Quiz ───────────────────────────────────────────────────────────────────

  function addQuizQuestion() {
    STATE.quiz.push({
      id: uid(),
      question: 'New question',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      answer: 0,
      userAnswer: null,
    })
    persist()
    renderQuiz()
    focusLastIn('quiz-list')
  }

  function resetQuiz() {
    if (!confirm('Reset all answers?')) return
    STATE.quiz.forEach(q => q.userAnswer = null)
    persist()
    renderQuiz()
  }

  function answerQuiz(id, idx) {
    const item = STATE.quiz.find(q => q.id === id)
    if (!item || item.userAnswer !== null) return
    item.userAnswer = idx
    persist()
    renderQuiz()
  }

  function updateQuizOption(id, idx, val) {
    const item = STATE.quiz.find(q => q.id === id)
    if (item) { item.options[idx] = val; persist() }
  }

  function updateQuizAnswer(id, idx) {
    const item = STATE.quiz.find(q => q.id === id)
    if (item) { item.answer = idx; persist() }
  }

  function renderQuiz() {
    const el = document.getElementById('quiz-list')
    el.innerHTML = ''

    const answered = STATE.quiz.filter(q => q.userAnswer !== null).length
    const correct  = STATE.quiz.filter(q => q.userAnswer === q.answer).length
    const scoreEl  = document.getElementById('quiz-score')
    if (scoreEl) {
      scoreEl.textContent = STATE.quiz.length === 0
        ? ''
        : `${correct} / ${answered} answered correctly`
    }

    const labels = ['A', 'B', 'C', 'D']

    STATE.quiz.forEach(q => {
      const div = document.createElement('div')
      div.className = 'quiz-item'

      const optionInputs = (q.options || []).map((opt, idx) => `
        <div class="quiz-edit-option">
          <span class="quiz-option-label">${labels[idx]}</span>
          <input class="quiz-option-input" value="${esc(opt)}"
            onchange="updateQuizOption('${q.id}', ${idx}, this.value)" />
          <label class="quiz-correct-label">
            <input type="radio" name="answer-${q.id}" ${q.answer === idx ? 'checked' : ''}
              onchange="updateQuizAnswer('${q.id}', ${idx})" />
            correct
          </label>
        </div>
      `).join('')

      const optionButtons = (q.options || []).map((opt, idx) => {
        let cls = 'quiz-option'
        if (q.userAnswer !== null) {
          if (idx === q.answer) cls += ' reveal-correct'
          if (idx === q.userAnswer && q.userAnswer !== q.answer) cls += ' wrong'
          if (idx === q.userAnswer && q.userAnswer === q.answer) cls = 'quiz-option correct'
        }
        const disabled = q.userAnswer !== null ? 'disabled' : ''
        return `
          <button class="${cls}" ${disabled} onclick="answerQuiz('${q.id}', ${idx})">
            <span class="option-label">${labels[idx]}</span>
            ${esc(opt)}
          </button>
        `
      }).join('')

      div.innerHTML = `
        <div class="quiz-question-header">
          <input class="quiz-question-text" value="${esc(q.question)}"
            onchange="updateField('quiz', '${q.id}', 'question', this.value)" />
          <button class="item-delete" onclick="deleteItem('quiz', '${q.id}')">×</button>
        </div>
        <div class="quiz-options">${optionButtons}</div>
        <details class="quiz-edit">
          <summary>Edit options &amp; correct answer</summary>
          <div class="quiz-edit-options">${optionInputs}</div>
        </details>
      `
      el.appendChild(div)
    })
  }

  // ── Shared helpers ─────────────────────────────────────────────────────────

  function deleteItem(key, id) {
    STATE[key] = STATE[key].filter(i => i.id !== id)
    persist()
    if (key === 'checklist') renderChecklist()
    else if (key === 'topics') renderTopics()
    else if (key === 'keywords') renderKeywords()
    else if (key === 'questions') renderQuestions()
    else if (key === 'quiz') renderQuiz()
  }

  function updateField(key, id, field, val) {
    const item = STATE[key].find(i => i.id === id)
    if (item) { item[field] = val; persist() }
  }

  function toggleExpand(bodyId, chevronId) {
    const body = document.getElementById(bodyId)
    const chevron = chevronId ? document.getElementById(chevronId) : null
    if (!body) return
    body.classList.toggle('hidden')
    if (chevron) chevron.classList.toggle('open')
    if (!body.classList.contains('hidden')) {
      const ta = body.querySelector('textarea')
      if (ta) autoResize(ta)
    }
  }

  function autoResize(ta) {
    ta.style.height = 'auto'
    ta.style.height = ta.scrollHeight + 'px'
  }

  function focusLastIn(listId) {
    const list = document.getElementById(listId)
    if (!list) return
    const last = list.lastElementChild
    if (!last) return
    last.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    const input = last.querySelector('input[type="text"], input:not([type]), textarea')
    if (!input) return
    input.focus()
    if (input.select) input.select()
  }

  function persist() {
    fetch('/api/jobs/' + JOB_ID, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(STATE),
    })
  }

  function uid() {
    return Math.random().toString(36).slice(2, 9)
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  }

  // ── Public API (required by inline handlers) ───────────────────────────────

  window.addCheckItem       = addCheckItem
  window.addTopic           = addTopic
  window.addKeyword         = addKeyword
  window.addQuestion        = addQuestion
  window.addQuizQuestion    = addQuizQuestion
  window.resetQuiz          = resetQuiz
  window.toggleCheck        = toggleCheck
  window.updateCheckText    = updateCheckText
  window.deleteItem         = deleteItem
  window.updateField        = updateField
  window.updateQuizOption   = updateQuizOption
  window.updateQuizAnswer   = updateQuizAnswer
  window.answerQuiz         = answerQuiz
  window.toggleExpand       = toggleExpand
  window.autoResize         = autoResize
  window.updateInterviewDate = updateInterviewDate

}())
