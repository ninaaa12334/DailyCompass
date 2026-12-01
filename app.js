import { newId } from './uuid.mjs';
import { createPlannerStore, PLANNER_KEY } from './planner-store.mjs';
import { initCalendar } from './calendar-ui.mjs';
import { minutes } from './calendar-store.mjs';
import { generatePlan, planningCapacity } from './scheduler.mjs';
import { availability } from './availability.mjs';
import { zonedNow, dateLabel, dayNumber, durationLabel } from './clock.mjs';
import { upcomingReminders, isQuiet } from './reminders.mjs';
import { storage, isDemo } from './runtime.mjs';
import { seedDemo } from './demo.mjs';
import { timeLabel, addDays } from './calendar-view.mjs';
import { loadAccount } from './account-client.mjs';
import { initAssistant } from './assistant-ui.mjs';
import { wallToInstant } from './zoned-time.mjs';
import { initProductivity } from './productivity.mjs';
import { bindAccountAppearance } from './theme-ui.mjs';
import { initInterfaceMotion } from './interface-motion.mjs';
import { initWorkspaceHub } from './workspace-hub.mjs';
import { initReminderBanner } from './reminder-banner.mjs';
import { EVENT_COLORS, colorOf, paintEvent } from './event-colors.mjs';
import { activityVisual } from './activity-visuals.mjs';
import { colorRow } from './color-row.mjs';
import { holidayControls } from './holidays.mjs';

export async function startApp() {
  const $ = selector => document.querySelector(selector);
  const account = await loadAccount();
  // An account is required (the sample demo is the only exception).
  if (!isDemo && !account.user && !account.unavailable) { location.replace('auth.html?mode=login'); return false; }
  if (!isDemo && account.unavailable) {
    // Signed in but the account service can't be reached (e.g. no internet): explain and offer to retry.
    document.body.dataset.plannerReady = 'true';
    const box = document.createElement('section'); box.className = 'offline-gate'; box.setAttribute('role', 'alert');
    box.innerHTML = '<h1>Can’t reach your account</h1><p></p><button type="button">Try again</button> <a class="button secondary" href="auth.html?mode=login">Log in</a>';
    box.querySelector('p').textContent = `${account.cloudError || 'Check your internet connection.'} Your planner is safe in your account; nothing was lost.`;
    box.querySelector('button').addEventListener('click', () => location.reload());
    document.body.replaceChildren(box); return false;
  }
  if (account.user && account.document.state.settings.onboardingComplete !== true) { location.replace('onboarding.html'); return false; }
  if (isDemo) seedDemo(storage);
  const model = createPlannerStore(storage);
  if (account.user) bindAccountAppearance(model);
  const form = $('#activity-form');
  // Colour choice in the edit window: Automatic (from the category) or one of Google Calendar's colours.
  const colorField = document.createElement('fieldset'); colorField.className = 'color-field';
  colorField.innerHTML = '<legend>Colour</legend><div class="color-swatches"></div>';
  const swatch = (value, label, hex) => { const l = document.createElement('label'); l.className = 'color-swatch'; l.title = label; const input = document.createElement('input'); input.type = 'radio'; input.name = 'color'; input.value = value; input.setAttribute('aria-label', label); const dot = document.createElement('span'); dot.style.background = hex; l.append(input, dot); return l; };
  const autoSwatch = swatch('', 'Automatic (from the category)', '#999999'); autoSwatch.classList.add('color-auto'); autoSwatch.append(Object.assign(document.createElement('small'), { textContent: 'Auto' }));
  colorField.querySelector('.color-swatches').append(autoSwatch, ...Object.entries(EVENT_COLORS).map(([key, c]) => swatch(key, c.label, c.hex)));
  form.querySelector('#activity-category').closest('.task-fields').after(colorField);
  // The Auto dot shows the colour the category would give.
  function showAutoColor() { autoSwatch.querySelector('span').style.background = colorOf({ title: form.elements.namedItem('title').value, category: form.elements.namedItem('category').value, kind: form.elements.namedItem('kind').value }); }
  for (const name of ['title', 'category', 'kind']) form.elements.namedItem(name).addEventListener('input', showAutoColor);
  let calendar, assistant, productivity, original = null, placement = null, preview = null, saving = false, activeAlertKey = null;
  const displayedNotifications = new Map();
  const banner = initReminderBanner({ model, now: () => zonedNow(new Date(), model.getSettings().timeZone), openActivity: (...args) => showEventCard(...args), openTasks: () => document.querySelector('.hub-tile-tasks')?.click() });
  const now = () => zonedNow(new Date(), model.getSettings().timeZone);
  const field = name => form.elements.namedItem(name);
  const showError = (id, error) => { $(id).hidden = false; $(id).textContent = error.message || String(error); };
  function attempt(callback, errorId = '#planner-feedback') {
    try { callback(); if (errorId !== '#planner-feedback') $(errorId).hidden = true; return true; }
    catch (error) { showError(errorId, error); return false; }
  }
  function feedback(text) { $('#planner-feedback').textContent = text; }
  function configureForm() {
    const fixed = field('kind').value === 'fixed';
    $('#fixed-fields').hidden = !fixed; $('#fixed-fields').disabled = !fixed;
    $('#flexible-fields').hidden = fixed; $('#flexible-fields').disabled = fixed;
    for (const key of ['start', 'end']) field(key).required = fixed;
    field('duration').required = !fixed;
    field('repeatUntil').required = field('repeat').value !== 'none' && !original;
    field('repeatUntil').disabled = Boolean(original) || field('repeat').value === 'none';
  }
  let replacingAllDay = null;
  function openActivity({ date = calendar.getSelectedDate(), item = null, start, end, title = '', kind = 'fixed', replaceAllDay = null } = {}) {
    replacingAllDay = replaceAllDay;
    if (item?.sourceRoutine) { assistant.openSetup(); return; }
    if (item?.sourceImport) { feedback('Imported Google event. Edit it in Google Calendar, then sync in Settings.'); return; }
    form.reset(); original = null; placement = null;
    let source = item;
    if (item?.kind === 'task') {
      source = model.getTasks().find(task => task.id === item.taskId || task.id === item.id);
      placement = item.taskId ? { ...item, date } : null;
      if (!placement) for (const [day, entries] of Object.entries(model.snapshot().plans)) {
        const found = entries.find(entry => entry.kind === 'task' && entry.taskId === source?.id);
        if (found) { placement = { ...found, date: day }; break; }
      }
      kind = 'task';
    } else if (item) kind = 'fixed';
    const data = source ? { ...source, date: source.date || date, kind } : { kind, title, date, category: 'Study', priority: 'Medium', start: timeLabel(start ?? 9 * 60), end: timeLabel(end ?? Math.min(1439, (start ?? 9 * 60) + 60)), duration: 30, spent: 0, deadline: '', notes: '', repeat: 'none', repeatUntil: '', reminder: 'default', dstChoice: '' };
    if (source) original = { id: source.id, kind, date: source.date || date };
    for (const name of ['kind', 'title', 'date', 'category', 'priority', 'start', 'end', 'duration', 'spent', 'deadline', 'notes', 'repeat', 'repeatUntil', 'reminder']) if (data[name] !== undefined) field(name).value = data[name];
    field('color').value = data.color || ''; showAutoColor();
    field('deadlineAlertDate').value = source?.deadlineReminder?.date || '';
    field('deadlineAlertTime').value = source?.deadlineReminder?.time || '09:00';
    field('dstChoice').value = data.dstChoice || '';
    field('kind').disabled = Boolean(original); field('repeat').disabled = Boolean(original);
    $('#series-controls').hidden = !source?.seriesId;
    $('#activity-heading').textContent = original ? 'Edit activity' : 'Add activity';
    $('#complete-activity').hidden = !original; $('#delete-activity').hidden = !original;
    $('#complete-activity').textContent = source?.completed ? 'Reopen activity' : 'Complete activity';
    $('#lock-activity').hidden = !placement; $('#lock-activity').textContent = placement?.locked ? 'Unlock scheduled time' : 'Lock scheduled time';
    $('#unplan-activity').hidden = !placement;
    $('#activity-error').hidden = true; $('#activity-status').textContent = placement ? `Scheduled ${placement.date}, ${placement.start}–${placement.end}. Use a plan preview to move flexible work.` : '';
    configureForm(); $('#activity-dialog').showModal(); field('title').focus();
  }
  // Tasks window: grouped by day like Upcoming events, one coloured card per task.
  let tasksRenderedOn = '';
  const FILTERS = [['all', 'All'], ['active', 'To do'], ['completed', 'Finished']];
  { const pills = document.createElement('div'); pills.className = 'task-pills'; pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', 'Show tasks');
    for (const [value, label] of FILTERS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.filter = value; b.textContent = label; b.addEventListener('click', () => { $('#task-filter').value = value; renderTasks(); }); pills.append(b); }
    const bar = document.createElement('div'); bar.className = 'task-bar'; bar.setAttribute('aria-hidden', 'true'); bar.append(document.createElement('span'));
    $('.list-toolbar').prepend(pills); $('.list-toolbar').after(bar); }
  function taskGroup(task, today) {
    if (task.completed) return { key: '9999-99-99z', label: 'Done' };
    if (task.deadline && task.deadline < today) return { key: '0', label: 'Overdue' };
    const own = task.date || task.deadline;
    if (!own) return { key: '9999-99-99', label: 'Any time' };
    const date = own < today ? today : own;
    return { key: date, label: date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : dateLabel(date) };
  }
  function taskDetails(task, today) {
    const left = task.duration - task.spent, parts = [durationLabel(left) + (task.spent ? ' left' : '')];
    if (task.priority === 'High') parts.push('High priority');
    if (task.deadline) parts.push(task.deadline === today ? 'Due today' : `Due ${dateLabel(task.deadline)}`);
    else if (task.date && task.date < today && !task.completed) parts.push(`Planned for ${dateLabel(task.date)}`);
    if (task.deadlineReminder && task.reminder !== 'off') parts.push(`🔔 ${dateLabel(task.deadlineReminder.date)}, ${task.deadlineReminder.time}`);
    return parts.join(' · ');
  }
  function renderTasks() {
    const tasks = model.getTasks(), filter = $('#task-filter').value, today = now().date, list = $('#task-list');
    tasksRenderedOn = today;
    // Remember where each card was, so cards glide to their new place instead of jumping.
    const moving = list.getClientRects().length > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = new Map(moving ? [...list.querySelectorAll('[data-task-card]')].map(el => [el.dataset.taskCard, el.getBoundingClientRect().top]) : []);
    const visible = tasks.filter(task => filter === 'all' || (filter === 'completed' ? task.completed : !task.completed)).map(task => ({ task, group: taskGroup(task, today) }));
    visible.sort((x, y) => x.group.key.localeCompare(y.group.key) || (x.task.deadline || '9999').localeCompare(y.task.deadline || '9999'));
    list.replaceChildren();
    const done = tasks.filter(task => task.completed).length;
    $('#task-count').textContent = tasks.length; $('#task-count').setAttribute('aria-label', `${tasks.length} tasks`);
    $('#completion-summary').textContent = tasks.length ? `${done} of ${tasks.length} done` : '';
    $('.task-bar').hidden = !tasks.length; $('.task-bar span').style.width = `${tasks.length ? done / tasks.length * 100 : 0}%`;
    $('#task-status').textContent = visible.length ? '' : filter === 'completed' ? 'Nothing ticked off yet.' : tasks.length ? 'All done. Enjoy the quiet.' : 'No tasks yet. Add your first small step.';
    document.querySelectorAll('.task-pills button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    let lastGroup = '';
    for (const { task, group } of visible) {
      if (group.key !== lastGroup) {
        lastGroup = group.key;
        const head = document.createElement('li'), name = document.createElement('span'); head.className = 'upc-day'; name.className = 'upc-day-name'; name.textContent = group.label;
        if (group.label === 'Overdue') head.dataset.overdue = 'true'; else if (!['Today', 'Tomorrow'].includes(group.label)) head.dataset.later = 'true';
        head.append(name); list.append(head);
      }
      const li = document.createElement('li'); li.className = `task-card${task.completed ? ' completed' : ''}`; li.dataset.taskCard = task.id; paintEvent(li, task);
      const check = document.createElement('input'); check.type = 'checkbox'; check.className = 'task-check'; check.checked = task.completed; check.dataset.taskId = task.id;
      check.setAttribute('aria-label', `Mark ${task.title} ${task.completed ? 'incomplete' : 'complete'}`);
      check.addEventListener('change', () => { attempt(() => model.toggle('task', task.id)); const replacement = [...list.querySelectorAll('input')].find(node => node.dataset.taskId === task.id); (replacement || $('.task-pills [aria-pressed=true]')).focus({ preventScroll: true }); });
      const bar = document.createElement('span'); bar.className = 'upc-bar';
      const open = document.createElement('button'); open.type = 'button'; open.className = 'task-open'; open.setAttribute('aria-label', `Edit ${task.title}`);
      const body = document.createElement('span'), title = document.createElement('strong'), detail = document.createElement('small'), mark = document.createElement('span');
      body.className = 'upc-body'; title.className = 'task-title'; title.textContent = task.title; detail.className = 'task-details'; detail.textContent = taskDetails(task, today);
      mark.className = 'upc-emoji'; mark.textContent = activityVisual(task).icon; mark.setAttribute('aria-hidden', 'true');
      body.append(title, detail); open.append(body, mark);
      open.addEventListener('click', () => openActivity({ date: calendar.getSelectedDate(), item: { ...task, kind: 'task' } }));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'task-remove'; remove.title = 'Delete'; remove.setAttribute('aria-label', `Delete ${task.title}`);
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
      remove.addEventListener('click', () => { if (attempt(() => model.remove('task', task.id, task.date))) { feedback('Task deleted. Undo is available.'); $('.task-pills [aria-pressed=true]').focus({ preventScroll: true }); } });
      li.append(check, bar, open, remove); list.append(li);
    }
    if (moving) for (const el of list.querySelectorAll('[data-task-card]')) {
      const old = before.get(el.dataset.taskCard);
      if (old === undefined) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      else { const shift = old - el.getBoundingClientRect().top; if (Math.abs(shift) > 1) el.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)' }); }
    }
  }
  function renderSummary() {
    if (!calendar) return;
    const currentTime = now(), date = calendar.getSelectedDate(), day = model.getDay(date);
    const events = model.getDay(currentTime.date).commitments.filter(item => !item.completed).sort((a, b) => minutes(a.start) - minutes(b.start));
    const current = events.find(item => minutes(item.start) <= currentTime.minute && minutes(item.end) > currentTime.minute);
    let next = events.find(item => minutes(item.start) > currentTime.minute);
    let nextDate = currentTime.date;
    if (!next) {
      for (const day of model.datedKeys().filter(key => key > currentTime.date).sort()) {
        const first = model.getDay(day).commitments.filter(item => !item.completed).sort((a, b) => minutes(a.start) - minutes(b.start))[0];
        if (first) { next = first; nextDate = day; break; }
      }
    }
    $('#dashboard-date').textContent = `${dateLabel(currentTime.date, { year: 'numeric' })} · ${model.getSettings().timeZone}`;
    $('#now-heading').textContent = current?.title || 'A little breathing room';
    $('#now-detail').textContent = current ? `Until ${current.end}` : 'No activity scheduled right now.';
    $('#next-activity').textContent = next ? `Next: ${next.title} at ${next.start}${nextDate !== currentTime.date ? ` on ${dateLabel(nextDate)}` : ''}` : 'No upcoming activities scheduled.';
    // Free time inside your planning hours, not counting events. For today only the time still ahead counts.
    const settingsNow = model.getSettings(), isToday = date === currentTime.date, isPast = date < currentTime.date;
    const freeLeft = isPast ? 0 : availability(day, settingsNow, isToday ? currentTime.minute : 0).free;
    $('#free-minutes').textContent = durationLabel(freeLeft);
    $('#free-heading small').textContent = isToday ? 'free left today' : 'free';
    $('#free-date').textContent = isPast ? `${dateLabel(date)} is over.` : isToday ? (minutes(day.end) <= currentTime.minute ? `Your planning hours ended at ${day.end}.` : `From now until ${day.end}, around your events.`) : `Between ${day.start} and ${day.end} on ${dateLabel(date)}, around your events.`;
    productivity?.render();
    $('#undo-action').disabled = !model.canUndo();
    const unplaced = $('#day-unscheduled'); unplaced.replaceChildren();
    for (const item of model.getUnscheduled(date)) if (model.getTasks().some(task => task.id === item.taskId && !task.completed)) {
      const title = model.getTasks().find(task => task.id === item.taskId).title;
      const row = document.createElement('li'); row.textContent = `Last plan left ${title} unscheduled: ${item.reason} Generate a fresh preview after changing the day or task.`; unplaced.append(row);
    }
    renderReminders();
    assistant?.render();
  }
  function renderReminders() {
    const list = $('#reminder-list'); list.replaceChildren();
    const reminders = upcomingReminders(model, now());
    const settings = model.getSettings();
    const fallback = storage.getItem('day-compass.open-page-fallback.v1') === 'true';
    $('#reminder-mode').textContent = settings.remindersEnabled && fallback ? 'Page-open reminders are enabled on this browser. Keep this page open and the computer awake, outside quiet hours.' : account.user && settings.backgroundReminders ? 'Background reminders are enabled for this account. Check Notifications for this device’s subscription and delivery status.' : settings.remindersEnabled ? 'Open-page alerts are enabled while this page remains open, outside quiet hours.' : 'Notifications are off for this planner. Enable background reminders on this device in Notifications.';
    $('#reminder-mode-help').textContent = !fallback && account.user && settings.backgroundReminders ? 'The server must stay running. Device permission and subscription are checked in Notifications; this list alone does not confirm delivery.' : 'Page-open reminders cannot run after the page closes and browser suspension may delay them. Times use your configured timezone.';
    const validKeys = new Set(reminders.map(item => item.key));
    if (activeAlertKey && !validKeys.has(activeAlertKey)) { $('#reminder-alert').textContent = ''; activeAlertKey = null; }
    for (const [key, notification] of displayedNotifications) if (!validKeys.has(key)) { notification.close(); displayedNotifications.delete(key); }
    banner.forget(validKeys); banner.tick(validKeys);
    for (const reminder of reminders.slice(0, 20)) { const li = document.createElement('li'); li.textContent = `${reminder.title} · ${dateLabel(reminder.date)} at ${reminder.start}${reminder.lead ? ` — reminder at ${timeLabel(((reminder.due % 1440) + 1440) % 1440)} (${reminder.lead >= 60 && reminder.lead % 60 === 0 ? `${reminder.lead / 60} h` : `${reminder.lead} min`} before)` : ' — reminder when it starts'}`; list.append(li); }
    if (!reminders.length) { const li = document.createElement('li'); li.textContent = 'No upcoming reminders. Add an activity or apply a schedule to create them.'; list.append(li); }
  }
  function previewPlan() {
    const state = model.snapshot(), date = calendar.getSelectedDate();
    const day = model.getDay(date); day.commitments = day.commitments.filter(item => item.kind === 'fixed');
    const proposed = generatePlan({ date, day, tasks: state.tasks, existing: state.plans[date] || [], otherPlans: state.plans, settings: state.settings, now: now() });
    preview = { date, revision: state.revision, proposed };
    const body = $('#plan-preview'); body.replaceChildren();
    const heading = document.createElement('h3'); heading.textContent = dateLabel(date, { year: 'numeric' }); body.append(heading);
    const old = state.plans[date] || [];
    for (const entry of proposed.entries) {
      const li = document.createElement('p'); const previous = old.find(item => item.taskId && item.taskId === entry.taskId && item.kind === entry.kind);
      li.textContent = `${entry.start}–${entry.end} ${entry.title}${entry.locked ? ' [locked]' : ''}${entry.completed ? ' [completed]' : ''}${previous && (previous.start !== entry.start || previous.end !== entry.end) ? ` (was ${previous.start}–${previous.end})` : ''}${entry.reason ? ` — ${entry.reason}` : ''}`; body.append(li);
    }
    if (!proposed.entries.length) { const p = document.createElement('p'); p.textContent = 'No flexible tasks can be placed on this day.'; body.append(p); }
    for (const item of proposed.unscheduled) { const p = document.createElement('p'); p.textContent = `Not placed: ${item.title}. ${item.reason} Try another date, extend planning hours, or reduce the remaining duration if you have already done some work.`; body.append(p); }
    for (const warning of proposed.warnings) { const p = document.createElement('p'); p.textContent = warning; body.append(p); }
    $('#apply-plan').disabled = Boolean(proposed.warnings.length); $('#plan-error').hidden = true; $('#plan-dialog').showModal();
  }
  // Tapping an event shows a small card (like Google Calendar) with Edit and Delete right there.
  const card = document.createElement('dialog'); card.className = 'hub-sheet event-card'; card.setAttribute('aria-labelledby', 'event-card-title');
  document.body.append(card);
  card.addEventListener('click', event => { if (event.target === card) card.close(); });
  // All-day item (e.g. a test with no time): calendar-only, never a task.
  function showAllDayCard(item) {
    card.innerHTML = '<div class="event-card-bar"></div><div class="event-card-body"><div class="event-card-head"><h2 id="event-card-title"></h2><button type="button" class="hub-sheet-done" data-act="close">Close</button></div><p class="event-card-when"></p><p class="event-card-note"></p><form class="all-day-edit" hidden><label>Name<input name="title" maxlength="120" required></label><label>Date<input name="date" type="date" required></label><div class="all-day-edit-actions"><button class="hub-primary">Save</button><button type="button" class="secondary" data-act="cancel">Cancel</button></div></form><div class="event-card-actions"></div></div>';
    const bar = card.querySelector('.event-card-bar'), paint = color => { bar.style.background = colorOf({ ...item, color }); };
    paint(item.color);
    card.querySelector('h2').textContent = item.title;
    card.querySelector('.event-card-when').textContent = `📝 All day · ${dateLabel(item.date, { year: 'numeric' })}`;
    card.querySelector('.event-card-note').textContent = item.notes || '';
    card.querySelector('.event-card-note').after(colorRow({ current: item.color || '', auto: colorOf({ ...item, color: '' }), repeats: false, onPick: color => attempt(() => { model.setColor('allDay', item.id, color); paint(color); }) }));
    const edit = card.querySelector('.all-day-edit'), actions = card.querySelector('.event-card-actions');
    const add = (label, handler, style = 'secondary') => { const b = document.createElement('button'); b.type = 'button'; b.className = style; b.textContent = label; b.addEventListener('click', handler); actions.append(b); return b; };
    // Ticking it off counts it towards productivity today (it counts by itself once the day is over).
    add(item.done ? '✓ Done · undo' : 'Mark done', () => { if (attempt(() => model.toggleAllDay(item.id))) { card.close(); feedback(item.done ? 'Marked not done.' : 'Nice one! It counts towards your productivity.'); } }, item.done ? 'secondary' : 'hub-primary');
    add('Edit', () => { edit.hidden = false; actions.hidden = true; edit.elements.title.value = item.title; edit.elements.date.value = item.date; edit.elements.title.focus(); });
    // Turns it into a normal timed event; the all-day item goes once that event is saved.
    add('Add a time', () => { card.close(); openActivity({ date: item.date, title: item.title, start: 9 * 60, replaceAllDay: item.id }); });
    add('🗑 Delete', () => { if (attempt(() => model.removeAllDay(item.id))) { card.close(); feedback('Deleted. Undo is at the top.'); } }, 'danger');
    edit.addEventListener('submit', event => { event.preventDefault(); if (attempt(() => model.updateAllDay(item.id, { title: edit.elements.title.value, date: edit.elements.date.value }))) { card.close(); calendar.selectDate(edit.elements.date.value); feedback('Saved.'); } });
    edit.querySelector('[data-act=cancel]').addEventListener('click', () => { edit.hidden = true; actions.hidden = false; });
    card.querySelector('[data-act=close]').addEventListener('click', () => card.close());
    if (!card.open) card.showModal();
  }
  function showEventCard(args = {}) {
    const { item } = args, date = args.date || calendar.getSelectedDate();
    if (!item) { openActivity(args); return; }
    if (item.allDay) { showAllDayCard(item); return; }
    const isImport = Boolean(item.sourceImport), isRoutine = Boolean(item.sourceRoutine), isTask = item.kind === 'task';
    const task = isTask ? model.getTasks().find(t => t.id === item.taskId || t.id === item.id) : null;
    card.innerHTML = '<div class="event-card-bar"></div><div class="event-card-body"><div class="event-card-head"><h2 id="event-card-title"></h2><button type="button" class="hub-sheet-done" data-act="close">Close</button></div><p class="event-card-when"></p><p class="event-card-note"></p><div class="event-card-actions"></div></div>';
    card.querySelector('.event-card-bar').style.background = colorOf(item);
    card.querySelector('h2').textContent = item.title;
    card.querySelector('.event-card-when').textContent = isTask && !item.start ? `📝 Due ${dateLabel(item.deadline || date, { year: 'numeric' })}` : `${dateLabel(date, { year: 'numeric' })} · ${item.isReminder ? `🔔 Reminder at ${item.start}` : `${item.start}–${item.end}`}${item.seriesId ? ' · repeats' : ''}`;
    card.querySelector('.event-card-note').textContent = isImport ? 'From Google Calendar. Change or delete it in Google Calendar.' : isRoutine ? 'Part of your weekly routines.' : item.notes || '';
    const actions = card.querySelector('.event-card-actions');
    const add = (label, handler, style = 'secondary') => { const b = document.createElement('button'); b.type = 'button'; b.className = style; b.textContent = label; b.addEventListener('click', handler); actions.append(b); return b; };
    const remove = scope => { if (attempt(() => isTask ? model.remove('task', task.id, task.date) : model.remove('fixed', item.id, date, scope))) { card.close(); feedback(scope === 'series' ? 'All repeats deleted. Undo is at the top.' : 'Deleted. Undo is at the top.'); } };
    if (!isImport) add('Edit', () => { card.close(); openActivity({ ...args, date }); }, 'hub-primary');
    if (isTask && task) add(task.completed ? 'Mark not done' : 'Mark done', () => { if (attempt(() => model.toggle('task', task.id))) card.close(); });
    if (!isImport && !isRoutine) {
      if (item.seriesId && !isTask) { add('🗑 Delete this one', () => remove('one'), 'danger'); add('🗑 Delete all repeats', () => remove('series'), 'danger'); }
      else add('🗑 Delete', () => remove('one'), 'danger');
    }
    // Quick colour: tap a swatch to recolour this item straight away (your own events and tasks only).
    const colorTarget = isTask ? task : !isImport && !isRoutine && item.kind !== 'break' ? item : null;
    if (colorTarget) card.querySelector('.event-card-note').after(colorRow({
      current: colorTarget.color || '', auto: colorOf({ ...colorTarget, color: '' }), repeats: Boolean(colorTarget.seriesId),
      onPick: (color, allRepeats) => attempt(() => {
        model.setColor(isTask ? 'task' : 'fixed', colorTarget.id, color, allRepeats);
        card.querySelector('.event-card-bar').style.background = colorOf({ ...colorTarget, color });
        return true;
      })
    }));
    card.querySelector('[data-act=close]').addEventListener('click', () => card.close());
    if (!card.open) card.showModal();
  }
  calendar = initCalendar(model, { onActivity: showEventCard, onSelection: renderSummary, onHours: date => {
    const day = model.getDay(date); for (const name of ['start', 'end', 'color']) $('#hours-form').elements.namedItem(name).value = day[name]; $('#hours-error').hidden = true; $('#hours-dialog').showModal();
  } });
  model.subscribe(() => { renderTasks(); calendar.refresh(); renderSummary(); });
  document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  $('#activity-dialog').addEventListener('close', () => $('#calendar-add').focus());
  for (const name of ['kind', 'repeat']) field(name).addEventListener('change', configureForm);
  form.addEventListener('submit', event => {
    event.preventDefault(); if (saving) return; saving = true; $('#save-activity').disabled = true;
    const data = {};
    for (const name of ['kind', 'title', 'category', 'priority', 'date', 'start', 'end', 'deadline', 'notes', 'repeat', 'repeatUntil', 'reminder', 'color']) data[name] = field(name).value;
    data.title = data.title.trim(); data.duration = Number(field('duration').value); data.spent = Number(field('spent').value); data.id = original?.id || newId(); data.locked = false;
    if (data.kind === 'task' && field('deadlineAlertDate').value) data.deadlineReminder = { date: field('deadlineAlertDate').value, time: field('deadlineAlertTime').value };
    if (!['default', 'off'].includes(data.reminder)) data.reminder = Number(data.reminder);
    data.dstChoice = field('dstChoice').value;
    if (attempt(() => { if (data.kind === 'fixed') { wallToInstant(data.date, data.start, model.getSettings().timeZone, data.dstChoice); wallToInstant(data.date, data.end, model.getSettings().timeZone, data.dstChoice); } model.saveActivity(data, original, field('scope').value); if (replacingAllDay) { model.removeAllDay(replacingAllDay); replacingAllDay = null; } }, '#activity-error')) { calendar.selectDate(data.date); $('#activity-dialog').close(); feedback(data.kind === 'task' ? 'Task saved. Generate or replan your day to preview where it fits.' : 'Activity saved. Undo is available.'); }
    saving = false; $('#save-activity').disabled = false;
  });
  $('#complete-activity').addEventListener('click', () => { if (attempt(() => model.toggle(original.kind, original.id, original.date), '#activity-error')) $('#activity-dialog').close(); });
  $('#delete-activity').addEventListener('click', () => { if (attempt(() => model.remove(original.kind, original.id, original.date, field('scope').value), '#activity-error')) { $('#activity-dialog').close(); feedback('Activity deleted. Undo is available.'); } });
  $('#lock-activity').addEventListener('click', () => { if (attempt(() => model.lock(placement.date, placement.id), '#activity-error')) { $('#activity-dialog').close(); feedback('Scheduled-time lock updated.'); } });
  $('#unplan-activity').addEventListener('click', () => { if (attempt(() => model.unplan(placement.date, original.id), '#activity-error')) { $('#activity-dialog').close(); feedback('Task kept in your list and removed from this schedule. Choose another date and generate a new plan. Undo is available.'); } });
  $('#task-form').addEventListener('submit', event => { event.preventDefault(); const title = $('#task-title').value.trim(); if (!title) { $('#task-status').textContent = 'Enter a task title.'; return; } openActivity({ title, kind: 'task' }); $('#task-form').reset(); });
  $('#task-filter').addEventListener('change', renderTasks);
  $('#undo-action').addEventListener('click', () => { if (attempt(() => model.undo())) feedback('Last change undone.'); });
  for (const id of ['#generate-day', '#replan-day']) $(id).addEventListener('click', previewPlan);
  $('#apply-plan').addEventListener('click', () => { if (attempt(() => model.applyPlan(preview.date, preview.proposed, preview.revision), '#plan-error')) { $('#plan-dialog').close(); feedback('Plan applied. Undo is available.'); } });
  $('#open-planning-settings').addEventListener('click', () => { const settings = model.getSettings(); for (const [name, value] of Object.entries(settings)) { const input = $('#planning-form').elements.namedItem(name); if (!input) continue; if (typeof value === 'boolean') input.checked = value; else input.value = value; } $('#planning-error').hidden = true; $('#planning-dialog').showModal(); });
  $('#planning-form').addEventListener('submit', event => { event.preventDefault(); const settings = Object.fromEntries(new FormData(event.target)); for (const name of ['breakMinutes', 'reminderMinutes']) settings[name] = Number(settings[name]); settings.remindersEnabled = event.target.elements.namedItem('remindersEnabled').checked; if (attempt(() => model.saveSettings(settings), '#planning-error')) { $('#planning-dialog').close(); feedback('Preferences saved. Existing per-day hours remain; use Edit day hours to change them.'); } });
  $('#hours-form').addEventListener('submit', event => { event.preventDefault(); if (attempt(() => model.setHours(calendar.getSelectedDate(), Object.fromEntries(new FormData(event.target))), '#hours-error')) $('#hours-dialog').close(); });
  $('#enable-notifications').addEventListener('click', async () => { if (!('Notification' in window)) { $('#notification-status').textContent = 'Browser notifications are unavailable here. In-app reminders still work.'; return; } const permission = await Notification.requestPermission(); $('#notification-status').textContent = permission === 'granted' ? 'Permission granted. Enable reminders and save preferences to receive open-page alerts.' : 'Notifications not enabled. In-app reminders remain available.'; });
  async function tickReminders() {
    const settings = model.getSettings(), time = now();
    if (!settings.remindersEnabled || (account.user && settings.backgroundReminders && storage.getItem('day-compass.open-page-fallback.v1') !== 'true') || isQuiet(time.minute, settings)) return;
    const stamp = dayNumber(time.date) * 1440 + time.minute;
    const send = () => { for (const reminder of upcomingReminders(model, time).filter(item => item.due <= stamp && item.startStamp >= stamp)) {
      if (!model.claimReminder(reminder.key)) continue;
      $('#reminder-alert').textContent = `Reminder: ${reminder.title} starts at ${reminder.start}.`;
      activeAlertKey = reminder.key;
      banner.show(reminder);
      // A system pop-up only helps when the page isn't being looked at; otherwise the banner is enough.
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { displayedNotifications.set(reminder.key, new Notification('Day Compass', { body: `${reminder.title} starts at ${reminder.start}`, tag: reminder.key })); } catch { /* In-app alert stays available. */ }
      }
    } };
    try { if (navigator.locks) await navigator.locks.request(`day-compass-reminders-${isDemo}`, send); else send(); }
    catch (error) { $('#reminder-alert').textContent = `Reminder delivery paused: ${error.message}`; }
  }
  setInterval(() => { if (tasksRenderedOn !== now().date) renderTasks(); renderSummary(); tickReminders(); banner.tick(); }, 15000);
  // A cloud notification that arrives while this page is being looked at shows as a banner here instead.
  navigator.serviceWorker?.addEventListener('message', event => { const payload = event.data?.type === 'cloud-reminder' ? event.data.payload : null; if (payload) banner.show({ key: String(payload.tag || Date.now()), title: payload.title, body: payload.body, date: now().date, start: '' }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderSummary(); tickReminders(); } });
  window.addEventListener('storage', event => { if (event.key === PLANNER_KEY && !isDemo) attempt(() => model.reload()); });
  if (isDemo) { $('#planner-mode').textContent = 'Sample demo. Data and preferences stay separate from your personal planner.'; $('#task-help').textContent = 'Sample data saves only in this demo session.'; }
  productivity = initProductivity({ model, storage, selectedDate: calendar.getSelectedDate, now });
  assistant = initAssistant({ model, account, calendar, openActivity: showEventCard, now });
  // Holidays switch in Settings → Planning too.
  { const planning = document.querySelector('#settings-planning'); if (planning) { const block = document.createElement('div'); block.className = 'holiday-settings'; block.append(Object.assign(document.createElement('h4'), { textContent: 'Public holidays' }), holidayControls({ model, feedback })); planning.append(block); } }
  $('#open-reminder-settings').addEventListener('click', () => { $('[data-panel=settings]').click(); $('[data-settings-view=notifications]').click(); $('#settings-panel').scrollIntoView({ block: 'start' }); });
  if (account.user && new URLSearchParams(location.search).get('welcome') === '1') {
    const welcome = document.createElement('section'); welcome.className = 'welcome-connections'; welcome.setAttribute('aria-label', 'Optional calendar connection');
    welcome.innerHTML = '<div><strong>Your planner is ready.</strong><p>Want to bring your Google Calendar along?</p></div><a class="button secondary" href="dashboard.html#connections">Connect Google Calendar</a><button type="button" class="secondary">Not now</button>';
    welcome.querySelector('button').addEventListener('click', () => welcome.remove()); $('.dashboard-heading').after(welcome);
  }
  renderTasks(); renderSummary(); tickReminders(); initInterfaceMotion();
  initWorkspaceHub({ model, now, feedback, account, banner });
  // Tests added from photos before all-day items existed were saved as tasks; move them out of Tasks once.
  // Runs after account sync is connected so the change is saved to the account like any other edit.
  try { const moved = model.movePhotoDeadlinesToCalendar(); if (moved) feedback(`Moved ${moved} test${moved === 1 ? '' : 's'} from your photo out of Tasks. ${moved === 1 ? 'It stays' : 'They stay'} in the calendar for the whole day.`); } catch {}
}
