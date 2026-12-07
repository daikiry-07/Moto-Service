const entryForm = document.querySelector('#entry')
const fields = entryForm.elements
const meter = document.querySelector('#meter')
const current = meter.elements.current
const filter = document.querySelector('#filter')
const history = document.querySelector('#history')
const message = document.querySelector('#message')
const types = [
  'Замена масла',
  'Замена цепи',
  'Воздушный фильтр',
  'Масляный фильтр',
  'Обслуживание переднего колеса',
  'Обслуживание заднего колеса',
  'Обслуживание передней подвески',
  'Обслуживание задней подвески',
  'Обслуживаине электропроводки',
  'Замена лампочки',
  'Другое'
]

const key = 'moto-service' // Для хранения в localStorage

function loadJournal () {
  const saved = localStorage.getItem(key)
  return saved ? JSON.parse(saved) : { current: 0, entries: [] }
}

function saveJournal (journal) {
  localStorage.setItem(key, JSON.stringify(journal))
}

// Загружаем типы работ
for (const type of types) {
  fields.type.add(new Option(type, type))
  filter.add(new Option(type, type))
}

function element (tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.classList.add(className)
  return node
}

let journal = loadJournal()

// Чтение и сохранение журнала
//////////////////////////////////////////////
function renderHistory (container, entries, filter) {
  container.replaceChildren()
  const visible = entries.filter(entry => !filter || entry.type === filter)
  if (!visible.length) {
    const message = filter
      ? 'Записей этого типа пока нет'
      : 'Здесь появится первая запись об обслуживании'
    container.append(element('p', message, 'empty'))
  }
  for (const entry of visible) {
    const card = document.createElement('article')
    const date = entry.date.split('-').reverse().join('.')
    card.append(
      element('strong', entry.type),
      element('p', date + ' · ' + entry.hours + ' мч')
    )
    if (entry.note) card.append(element('p', entry.note))
    const button = element('button', 'Удалить')
    button.dataset.id = entry.id
    card.append(button)
    container.append(card)
  }
}

function renderReminders (container, entries, current) {
  container.replaceChildren()
  const seen = new Set()
  for (const entry of entries) {
    if (seen.has(entry.type)) continue
    seen.add(entry.type)
    if (!entry.interval) continue
    const due = Math.round((entry.hours + entry.interval) * 10) / 10
    const left = Math.round((due - current) * 10) / 10
    let message = 'осталось ' + left + ' мч'
    if (left === 0) message = 'пора выполнить'
    if (left < 0) message = 'просрочено на ' + Math.abs(left) + ' мч'
    const row = element(
      'p',
      entry.type + ' · ' + due + ' мч — ' + message,
      'reminder'
    )
    if (left <= 0) row.classList.add('due')
    container.append(row)
  }
  if (!container.children.length) {
    container.append(
      element(
        'p',
        'Укажи интервал в записи, чтобы следить за следующим обслуживанием',
        'empty'
      )
    )
  }
}

//////////////////////////////////////////////

function setDate () {
  const today = new Date()
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  fields.date.max = today.toISOString().slice(0, 10)
  fields.date.value = fields.date.max
}

function draw () {
  const sorted = [...journal.entries].sort(
    (a, b) => b.hours - a.hours || b.date.localeCompare(a.date)
  )
  current.value = journal.current
  current.min = Math.max(0, ...journal.entries.map(entry => entry.hours))
  renderHistory(history, sorted, filter.value)
  renderReminders(document.querySelector('#reminders'), sorted, journal.current)
}

function update (next, notice) {
  try {
    saveJournal(next)
  } catch {
    message.textContent =
      'Не удалось сохранить изменения. Проверь доступ к хранилищу браузера.'
    return false
  }
  journal = next
  draw()
  message.textContent = notice
  return true
}

entryForm.addEventListener('submit', event => {
  event.preventDefault()
  const entry = {
    id: crypto.randomUUID(),
    type: fields.type.value,
    date: fields.date.value,
    hours: Number(fields.hours.value),
    interval: Number(fields.interval.value),
    note: fields.note.value.trim()
  }
  const saved = update(
    {
      current: Math.max(journal.current, entry.hours),
      entries: [entry, ...journal.entries]
    },
    'Запись добавлена'
  )
  if (saved) {
    entryForm.reset()
    setDate()
  }
})

meter.addEventListener('submit', event => {
  event.preventDefault()
  update({ ...journal, current: Number(current.value) }, 'Счётчик обновлён.')
})

history.addEventListener('click', event => {
  const button = event.target.closest('button[data-id]')
  if (!button || !confirm('Удалить эту запись из журнала?')) return
  const entries = journal.entries.filter(
    entry => entry.id !== button.dataset.id
  )
  update({ ...journal, entries }, 'Запись удалена')
})

filter.addEventListener('change', draw)
setDate()
draw()
