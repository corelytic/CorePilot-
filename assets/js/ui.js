window.CorePilotUI = (function () {
  var initialized = false;
  var appElement = null;
  var modalState = null;
  var confirmState = null;
  var toastItems = [];
  var routeLabels = {
    'command-center': 'Command Center',
    leads: 'Leads',
    deals: 'Deals Pipeline',
    clients: 'Clients',
    projects: 'Projects',
    tasks: 'Tasks',
    invoices: 'Invoices',
    payments: 'Payments',
    followups: 'Follow-up Queue',
    tickets: 'Support Tickets',
    timeline: 'Activity Timeline',
    insights: 'Smart Insights',
    reports: 'Reports',
    settings: 'Settings'
  };
  var routeToType = {
    leads: 'lead', deals: 'deal', clients: 'client', projects: 'project', tasks: 'task',
    invoices: 'invoice', payments: 'payment', followups: 'followup', tickets: 'ticket'
  };

  function init() {
    if (initialized) { return; }
    initialized = true;
    appElement = document.getElementById('app');
    bindEvents();
    render();
  }

  function bindEvents() {
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('change', handleChange);
    document.addEventListener('input', handleInput);
  }

  function state() { return CorePilotState.get(); }
  function insights() { return CorePilotInsights.calculate(state()); }
  function money(amount) {
    var currency = state().settings.currency || 'USD';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency, maximumFractionDigits: 0 }).format(Number(amount || 0));
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatDate(value) {
    if (!value) { return 'Not set'; }
    return new Date(value.length > 10 ? value : value + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function routeFilter(route, key, fallback) {
    return (state().ui.filters[route] && state().ui.filters[route][key]) || fallback;
  }
  function statusBadge(status) {
    var map = { active: 'badge-success', planning: 'badge-neutral', qualified: 'badge-brand', proposal: 'badge-accent', won: 'badge-success', lost: 'badge-danger', overdue: 'badge-danger', paid: 'badge-success', partial: 'badge-warning', sent: 'badge-accent', todo: 'badge-neutral', 'in-progress': 'badge-brand', blocked: 'badge-danger', done: 'badge-success', due: 'badge-warning', open: 'badge-brand', pending: 'badge-warning', closed: 'badge-success', converted: 'badge-success', new: 'badge-neutral', planned: 'badge-accent', cleared: 'badge-success', failed: 'badge-danger' };
    var cls = map[status] || 'badge-neutral';
    return '<span class="badge ' + cls + '">' + escapeHtml(status) + '</span>';
  }
  function priorityBadge(priority) {
    var map = { high: 'badge-danger', medium: 'badge-warning', low: 'badge-neutral' };
    return '<span class="badge ' + (map[priority] || 'badge-neutral') + '">' + escapeHtml(priority || 'normal') + '</span>';
  }
  function relatedName(type, id) {
    var workspace = state();
    var collection = { lead: workspace.leads, deal: workspace.deals, client: workspace.clients, project: workspace.projects, invoice: workspace.invoices, task: workspace.tasks }[type] || [];
    var match = collection.find(function (item) { return item.id === id; });
    return match ? (match.company || match.title || match.name || match.subject || match.number || match.id) : 'Unknown record';
  }
  function routeForRelatedType(type) {
    return { lead: 'leads', deal: 'deals', client: 'clients', project: 'projects', invoice: 'invoices', task: 'tasks', payment: 'payments', followup: 'followups', ticket: 'tickets' }[type] || 'command-center';
  }
  function dateDelta(value) {
    return CorePilotInsights.daysUntil(value);
  }
  function dueState(value, completed) {
    var delta = dateDelta(value);
    if (completed) { return '<span class="badge badge-success">done</span>'; }
    if (delta < 0) { return '<span class="badge badge-danger">' + Math.abs(delta) + 'd overdue</span>'; }
    if (delta === 0) { return '<span class="badge badge-warning">due today</span>'; }
    if (delta <= 2) { return '<span class="badge badge-warning">due soon</span>'; }
    return '<span class="badge badge-neutral">scheduled</span>';
  }
  function temperatureBadge(score) {
    var cls = score >= 80 ? 'badge-danger' : (score >= 65 ? 'badge-warning' : 'badge-neutral');
    return '<span class="badge ' + cls + '">temperature ' + score + '/100</span>';
  }
  function riskScoreBadge(score) {
    var cls = score >= 60 ? 'badge-danger' : (score >= 35 ? 'badge-warning' : 'badge-success');
    return '<span class="badge ' + cls + '">risk ' + score + '/100</span>';
  }
  function invoiceOutstanding(invoice) {
    return Math.max(0, Number(invoice.amount || 0) - Number(invoice.paidAmount || 0));
  }
  function clientProjects(clientId) {
    return state().projects.filter(function (project) { return project.clientId === clientId; });
  }
  function clientBalance(clientId) {
    return state().invoices.filter(function (invoice) {
      return invoice.clientId === clientId && invoice.status !== 'paid';
    }).reduce(function (sum, invoice) {
      return sum + invoiceOutstanding(invoice);
    }, 0);
  }
  function projectOpenTasks(projectId) {
    return state().tasks.filter(function (task) {
      return task.projectId === projectId && task.status !== 'done';
    });
  }
  function projectInvoices(projectId) {
    return state().invoices.filter(function (invoice) { return invoice.projectId === projectId; });
  }
  function clientLastActivity(clientId) {
    return state().activities.find(function (activity) {
      return activity.recordId === clientId || state().projects.some(function (project) {
        return project.clientId === clientId && activity.recordId === project.id;
      }) || state().invoices.some(function (invoice) {
        return invoice.clientId === clientId && activity.recordId === invoice.id;
      });
    });
  }
  function dealExpectedValue(deal) {
    return Number(deal.value || 0) * (Number(deal.probability || 0) / 100);
  }
  function dealCloseRiskBadge(deal) {
    var delta = dateDelta(deal.closeDate);
    var probability = Number(deal.probability || 0);
    if (deal.stage === 'won') { return '<span class="badge badge-success">delivery ready</span>'; }
    if (deal.stage === 'lost') { return '<span class="badge badge-danger">closed lost</span>'; }
    if (delta < 0 || probability < 45) { return '<span class="badge badge-danger">close risk high</span>'; }
    if (delta <= 3 || probability < 70) { return '<span class="badge badge-warning">close risk medium</span>'; }
    return '<span class="badge badge-success">close risk low</span>';
  }
  function recordActionButton(route, recordId, label) {
    return '<button class="table-link-btn" data-action="open-linked-record" data-route="' + route + '" data-record-id="' + recordId + '">' + label + '</button>';
  }
  function applyFilters(items, route, config) {
    var filtered = items.slice();
    var query = (state().ui.query || '').trim().toLowerCase();
    var statusValue = routeFilter(route, 'status', 'all');
    var sortValue = routeFilter(route, 'sort', config.defaultSort || 'recent');
    if (query) {
      filtered = filtered.filter(function (item) {
        return (config.searchFields || []).some(function (field) { return String(item[field] || '').toLowerCase().indexOf(query) > -1; });
      });
    }
    if (statusValue !== 'all' && config.statusField) {
      filtered = filtered.filter(function (item) { return String(item[config.statusField] || '') === statusValue; });
    }
    filtered.sort(function (a, b) {
      if (sortValue === 'name') { return String(a[config.primaryField] || '').localeCompare(String(b[config.primaryField] || '')); }
      if (sortValue === 'value') { return Number(b.value || b.amount || 0) - Number(a.value || a.amount || 0); }
      if (sortValue === 'due') { return String(a.dueDate || a.closeDate || '').localeCompare(String(b.dueDate || b.closeDate || '')); }
      return String(b.createdAt || b.issueDate || '').localeCompare(String(a.createdAt || a.issueDate || ''));
    });
    return filtered;
  }
  function toast(message, tone) {
    var item = { id: Date.now() + Math.random(), message: message, tone: tone || 'success' };
    toastItems.push(item);
    render();
    window.setTimeout(function () { toastItems = toastItems.filter(function (entry) { return entry.id !== item.id; }); render(); }, 2600);
  }
  function openModal(mode, type, id, preset) { modalState = { mode: mode, type: type, id: id || '', preset: preset || {} }; render(); }
  function closeModal() { modalState = null; confirmState = null; render(); }
  function openConfirm(copy, onConfirm) { confirmState = { copy: copy, onConfirm: onConfirm }; render(); }
  function topbarTitle(route) {
    var titles = {
      'command-center': ['Today\'s operations at a glance', 'See risks, priorities, revenue, and follow-up workload in one view.'],
      insights: ['Rule-based business intelligence', 'Local scoring engine for risk, urgency, and next actions.'],
      reports: ['Operational reporting and exports', 'CSV exports and print-friendly summaries for real business reviews.']
    };
    return titles[route] || [routeLabels[route], 'Manage records, update status, and keep work moving.'];
  }
  function render() {
    if (!appElement || !state()) { return; }
    var workspace = state();
    var currentRoute = workspace.ui.route || 'command-center';
    var insightData = insights();
      document.body.dataset.theme = workspace.settings.theme;
      document.body.dataset.density = workspace.settings.density;
      document.body.dataset.route = currentRoute;
    var titleCopy = topbarTitle(currentRoute);
    appElement.innerHTML = [
      '<div class="app-shell">', renderSidebar(currentRoute, insightData), '<div class="content-shell">',
      '<header class="topbar"><div class="topbar-left"><div class="topbar-title"><h2>' + escapeHtml(titleCopy[0]) + '</h2><p>' + escapeHtml(titleCopy[1]) + '</p></div></div>',
      '<div class="topbar-right"><div class="search-wrap"><span class="search-icon" aria-hidden="true">&#9906;</span><input type="search" id="globalSearch" value="' + escapeHtml(workspace.ui.query || '') + '" placeholder="Search the current workspace"></div>',
      '<div class="quick-actions"><button class="top-action" data-action="toggle-theme">' + (workspace.settings.theme === 'dark' ? 'Light mode' : 'Dark mode') + '</button><button class="top-action" data-action="toggle-density">' + (workspace.settings.density === 'compact' ? 'Comfortable density' : 'Compact density') + '</button><button class="btn btn-primary" data-action="open-quick-add">Quick add</button></div></div></header>',
      '<main class="main-content">', renderRoute(currentRoute, workspace, insightData), '</main><input id="backupImport" type="file" accept="application/json" class="hidden" data-role="import-file"></div></div>', renderModal(), renderToasts()
    ].join('');
  }
  function renderSidebar(route, insightData) {
    var counts = {
      leads: state().leads.filter(function (lead) { return lead.status !== 'converted'; }).length,
      deals: state().deals.filter(function (deal) { return deal.stage !== 'won' && deal.stage !== 'lost'; }).length,
      projects: insightData.projectRisks.filter(function (project) { return project.riskScore >= 60; }).length,
      invoices: insightData.overdueInvoices.length,
      followups: insightData.followupsDue.length,
      tickets: state().tickets.filter(function (ticket) { return ticket.status !== 'closed'; }).length
    };
    return [
      '<aside class="sidebar"><div class="brand-block"><div class="brand-row"><div class="brand-mark">CP</div><div class="brand-copy"><h1>CorePilot</h1><p>Smart Business Operations Workspace</p></div></div><p class="sidebar-note">Lead to deal to delivery to billing to reporting, all from one offline-first workspace.</p></div><nav class="sidebar-nav">',
      Object.keys(routeLabels).map(function (key) {
        return '<a href="#/' + key + '" class="nav-link ' + (route === key ? 'active' : '') + '" data-route="' + key + '"><span>' + routeLabels[key] + '</span>' + (counts[key] != null ? '<span class="nav-badge">' + counts[key] + '</span>' : '') + '</a>';
      }).join(''),
      '</nav><div class="sidebar-foot">Health score: ' + insightData.healthScore + '/100<br>Business: ' + escapeHtml(state().settings.businessName) + '</div></aside>'
    ].join('');
  }
  function renderRoute(route, workspace, insightData) {
    if (route === 'command-center') { return renderCommandCenter(workspace, insightData); }
    if (route === 'leads') { return renderLeads(); }
    if (route === 'deals') { return renderDeals(); }
    if (route === 'clients') { return renderClients(); }
    if (route === 'projects') { return renderProjects(insightData); }
    if (route === 'tasks') { return renderTasks(); }
    if (route === 'invoices') { return renderInvoices(); }
    if (route === 'payments') { return renderPayments(); }
    if (route === 'followups') { return renderFollowUps(); }
    if (route === 'tickets') { return renderTickets(); }
    if (route === 'timeline') { return renderTimeline(); }
    if (route === 'insights') { return renderInsights(insightData); }
    if (route === 'reports') { return renderReports(insightData); }
    return renderSettings();
  }
  function renderHeader(title, description, actionLabel, actionType) {
    return '<section class="page-header"><div><h1>' + title + '</h1><p>' + description + '</p></div><div class="header-actions">' + (actionLabel ? '<button class="btn btn-primary" data-action="add-record" data-type="' + actionType + '">' + actionLabel + '</button>' : '') + '</div></section>';
  }
  function renderControls(route, statusOptions) {
    var status = routeFilter(route, 'status', 'all');
    var sort = routeFilter(route, 'sort', 'recent');
    return ['<div class="control-bar"><div class="control-row"><div class="field-inline"><label>Status</label><select data-filter-route="' + route + '" data-filter-key="status"><option value="all">All statuses</option>', statusOptions.map(function (option) { return '<option value="' + option + '" ' + (status === option ? 'selected' : '') + '>' + option + '</option>'; }).join(''), '</select></div><div class="field-inline"><label>Sort</label><select data-filter-route="' + route + '" data-filter-key="sort"><option value="recent" ' + (sort === 'recent' ? 'selected' : '') + '>Most recent</option><option value="name" ' + (sort === 'name' ? 'selected' : '') + '>Name A-Z</option><option value="value" ' + (sort === 'value' ? 'selected' : '') + '>Highest value</option><option value="due" ' + (sort === 'due' ? 'selected' : '') + '>Nearest date</option></select></div></div><div class="kpi-trend">Current search: ' + escapeHtml(state().ui.query || 'none') + '</div></div>'].join('');
  }
  function renderEmpty(title, copy, type) { return '<div class="empty-state"><h3>' + title + '</h3><p>' + copy + '</p><button class="btn btn-primary" data-action="add-record" data-type="' + type + '">Create ' + type + '</button></div>'; }
  function metricCard(label, value, pill, note) { return '<article class="metric-card"><div class="metric-copy"><span class="metric-pill">' + escapeHtml(pill) + '</span><strong>' + escapeHtml(value) + '</strong><p>' + escapeHtml(label) + '</p></div><div class="kpi-trend">' + escapeHtml(note) + '</div></article>'; }
  function panel(title, body, className) { return '<section class="panel ' + escapeHtml(className || '') + '"><div class="panel-header"><div><h3>' + title + '</h3></div></div>' + body + '</section>'; }
  function summaryList(items) { return '<ul class="summary-list">' + items.map(function (item) { return '<li><span>' + escapeHtml(String(item[0])) + '</span><strong>' + escapeHtml(String(item[1])) + '</strong></li>'; }).join('') + '</ul>'; }
  function priorityList(items) {
    return '<div class="priority-list">' + items.map(function (item) {
      return '<div class="priority-item"><div class="context-stack"><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.reason) + '</p><span class="kpi-trend">' + escapeHtml(item.impact || item.nextAction || '') + '</span></div><button class="btn btn-secondary" data-action="open-linked-record" data-route="' + item.route + '" data-record-id="' + item.recordId + '">' + escapeHtml(item.actionLabel) + '</button></div>';
    }).join('') + '</div>';
  }
  function alertList(items) {
    return '<div class="alert-list">' + items.map(function (item) {
      return '<div class="alert-item"><div class="context-stack"><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.reason) + '</p><span class="kpi-trend">Why it matters: ' + escapeHtml(item.impact || '') + '</span><span class="kpi-trend">Next action: ' + escapeHtml(item.nextAction || '') + '</span></div><button class="btn btn-secondary" data-action="open-linked-record" data-route="' + item.route + '" data-record-id="' + item.recordId + '">' + escapeHtml(item.actionLabel || 'Open') + '</button></div>';
    }).join('') + '</div>';
  }
  function hotLeadsList(items) {
    if (!items.length) { return '<p>No hot leads right now.</p>'; }
    return '<div class="priority-list">' + items.map(function (lead) { return '<div class="priority-item"><div class="context-stack"><strong>' + escapeHtml(lead.company) + '</strong><div class="badge-row">' + temperatureBadge(lead.temperature) + dueState(lead.nextFollowUp, false) + '</div><p>' + escapeHtml(lead.name) + ' • Owner ' + escapeHtml(lead.owner) + ' • Next follow-up ' + formatDate(lead.nextFollowUp) + '</p></div><button class="btn btn-secondary" data-action="open-edit" data-route="leads" data-type="lead" data-id="' + lead.id + '">Review</button></div>'; }).join('') + '</div>';
  }
  function projectRiskList(items) {
    if (!items.length) { return '<p>No at-risk projects right now.</p>'; }
    return '<div class="priority-list">' + items.map(function (project) { return '<div class="priority-item"><div class="context-stack"><strong>' + escapeHtml(project.name) + '</strong><div class="badge-row">' + riskScoreBadge(project.riskScore) + dueState(project.dueDate, false) + '</div><p>Due ' + formatDate(project.dueDate) + ' • Progress ' + project.progress + '% • Open tasks ' + projectOpenTasks(project.id).length + '</p></div><button class="btn btn-secondary" data-action="open-edit" data-route="projects" data-type="project" data-id="' + project.id + '">Open</button></div>'; }).join('') + '</div>';
  }
  function timelineList(items) {
    if (!items.length) { return '<p>No activity yet.</p>'; }
    return '<div class="timeline-list">' + items.map(function (item) { return '<div class="timeline-item"><div class="timeline-dot"></div><div class="context-stack"><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.description) + '</p><div class="action-row"><span class="kpi-trend">' + formatDate(item.createdAt) + ' • ' + escapeHtml(item.type) + '</span>' + (item.route && item.recordId ? recordActionButton(item.route, item.recordId, 'Open related') : '') + '</div></div></div>'; }).join('') + '</div>';
  }
  function renderCommandCenter(workspace, insightData) {
    var outstanding = insightData.totalRevenue - insightData.paidRevenue;
    return [
      renderHeader('Command Center', 'This is the daily control room for cash, follow-up, delivery risk, and the next actions that keep the business moving.', '', ''),
      workspace.meta.onboardingDone ? '' : '<section class="panel"><div class="panel-header"><div><h3>Welcome to CorePilot</h3><p>Start with a lead, deal, project, or backup import. This onboarding panel disappears after your first record update.</p></div><div class="inline-actions"><button class="btn btn-secondary" data-action="add-record" data-type="lead">Add lead</button><button class="btn btn-secondary" data-action="add-record" data-type="deal">Add deal</button><button class="btn btn-secondary" data-action="trigger-import">Import backup</button></div></div></section>',
      '<section class="metric-grid">',
      metricCard('Operational health', insightData.healthScore + '/100', 'Rule-based health score', 'Keep overdue work low to lift the score.'),
      metricCard('Revenue outstanding', money(outstanding), 'Needs collection', insightData.overdueInvoices.length + ' overdue invoices need attention.'),
      metricCard('Open pipeline', money(insightData.pipelineValue), 'Potential revenue', workspace.deals.filter(function (deal) { return deal.stage !== 'won' && deal.stage !== 'lost'; }).length + ' active deals are still moving.'),
      metricCard('Follow-ups due', insightData.followupsDue.length, 'Urgency queue', 'Today\'s outreach and reminder load.'),
      '</section>',
      '<section class="card-grid">',
      panel('What should you do today?', '<div class="insight-grid"><div class="insight-card"><h4>Protect cash first</h4><p>' + (insightData.overdueInvoices[0] ? 'Invoice ' + escapeHtml(insightData.overdueInvoices[0].number) + ' is overdue and should be worked first.' : 'No overdue invoices today. Keep an eye on sent invoices before they slip.') + '</p><span class="kpi-trend">Why it matters: cash collection directly affects business health.</span><div class="inline-actions"><button class="btn btn-secondary" data-route="invoices">Open invoices</button></div></div><div class="insight-card"><h4>Unblock delivery</h4><p>' + (insightData.blockedTasks[0] ? escapeHtml(insightData.blockedTasks[0].title) + ' is currently blocking progress.' : 'No blocked tasks right now, so keep the next due work moving.') + '</p><span class="kpi-trend">Why it matters: delivery blockers quickly turn into project risk.</span><div class="inline-actions"><button class="btn btn-secondary" data-route="' + (insightData.blockedTasks[0] ? 'tasks' : 'projects') + '">Review delivery</button></div></div></div>', 'panel-hero'),
      panel('Today\'s priority queue', insightData.priorityQueue.length ? priorityList(insightData.priorityQueue.slice(0, 6)) : '<p>No urgent items right now.</p>', 'panel-priority'),
      panel('Smart alerts', insightData.alerts.length ? alertList(insightData.alerts.slice(0, 6)) : '<p>All major alerts are clear.</p>', 'panel-alerts'),
      panel('Hot leads to progress', hotLeadsList(insightData.hotLeads.slice(0, 5))),
      panel('Follow-up cockpit', '<div class="micro-stat-grid"><div class="micro-stat"><strong>' + insightData.followupsDue.length + '</strong><p>due now</p></div><div class="micro-stat"><strong>' + insightData.followupQueue.filter(function (item) { return dateDelta(item.dueDate) < 0; }).length + '</strong><p>overdue</p></div><div class="micro-stat"><strong>' + insightData.followupQueue.length + '</strong><p>active queue</p></div></div>' + (insightData.followupQueue.length ? '<div class="priority-list">' + insightData.followupQueue.slice(0, 3).map(function (item) { return '<div class="priority-item"><div class="context-stack"><strong>' + escapeHtml(item.title) + '</strong><div class="badge-row">' + priorityBadge(item.priority) + dueState(item.dueDate, false) + '</div><p>' + escapeHtml(item.relatedType) + ': ' + escapeHtml(relatedName(item.relatedType, item.relatedId)) + '</p></div><div class="inline-actions"><button class="btn btn-secondary" data-action="open-linked-record" data-route="followups" data-record-id="' + item.id + '">Open</button><button class="btn btn-secondary" data-action="mark-followup-done" data-id="' + item.id + '">Mark done</button></div></div>'; }).join('') + '</div>' : '<p>No active follow-ups in the queue.</p>'), 'panel-followups'),
      panel('Revenue summary', summaryList([['Total invoiced', money(insightData.totalRevenue)], ['Collected payments', money(insightData.paidRevenue)], ['Outstanding balance', money(outstanding)], ['Unpaid invoices', insightData.unpaidInvoices.length]])),
      panel('Recent activity timeline', timelineList(workspace.activities.slice(0, 6)), 'panel-timeline'),
      panel('Delivery risk watch', projectRiskList(insightData.projectRisks.slice(0, 5)), 'panel-risk'),
      '</section>'
    ].join('');
  }
  function tablePanel(title, content) { return '<section class="panel"><div class="panel-header"><div><h3>' + title + '</h3></div></div>' + content + '</section>'; }
  function optionList(options, selected) { return options.map(function (option) { return '<option value="' + option + '" ' + (String(selected) === String(option) ? 'selected' : '') + '>' + option + '</option>'; }).join(''); }
  function renderLeads() {
    var items = applyFilters(state().leads, 'leads', { searchFields: ['name', 'company', 'email', 'owner', 'notes'], statusField: 'status', primaryField: 'company' });
    var hotLeadCount = items.filter(function (lead) { return CorePilotInsights.leadTemperature(lead) >= 80; }).length;
    return [renderHeader('Leads', 'Capture, qualify, and convert live opportunities into a managed deal pipeline.', 'Add lead', 'lead'), '<section class="detail-grid"><div class="detail-card"><h4>Lead urgency</h4><p>' + hotLeadCount + ' lead(s) are currently hot enough to deserve same-day attention.</p><span class="kpi-trend">Why it matters: timely follow-up is what turns interest into forecastable pipeline.</span></div><div class="detail-card"><h4>Workflow continuity</h4><p>Every lead should move toward a real next step: follow-up, proposal, or deal conversion.</p><span class="kpi-trend">Quick action: open the warmest lead and either schedule outreach or convert it.</span></div></section>', renderControls('leads', ['new', 'qualified', 'proposal', 'converted']), items.length ? tablePanel('Lead pipeline', renderLeadsTable(items)) : renderEmpty('No leads yet', 'Start by adding a real prospect with an owner, value, and next follow-up so the pipeline can begin to move.', 'lead')].join('');
  }
  function renderLeadsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Lead</th><th>Status</th><th>Commercial value</th><th>Owner</th><th>Next follow-up</th><th>Actions</th></tr></thead><tbody>' + items.map(function (lead) { var temperature = CorePilotInsights.leadTemperature(lead); return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(lead.company) + '</strong><span>' + escapeHtml(lead.name) + '</span><span class="kpi-trend">' + escapeHtml(lead.email) + '</span><div class="badge-row">' + temperatureBadge(temperature) + '</div></div></td><td><div class="table-cell-stack">' + statusBadge(lead.status) + '<span class="kpi-trend">Source ' + escapeHtml(lead.source) + '</span></div></td><td><div class="table-cell-stack"><strong>' + money(lead.value) + '</strong><span class="kpi-trend">Why this matters: this lead becomes a deal forecast once the next step is confirmed.</span></div></td><td>' + escapeHtml(lead.owner) + '</td><td><div class="table-cell-stack"><span>' + formatDate(lead.nextFollowUp) + '</span>' + dueState(lead.nextFollowUp, false) + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="lead" data-id="' + lead.id + '">Edit</button><button class="chip-btn" data-action="add-followup-related" data-related-type="lead" data-related-id="' + lead.id + '" data-owner="' + escapeHtml(lead.owner) + '">Add follow-up</button><button class="chip-btn" data-action="convert-lead" data-id="' + lead.id + '" ' + (lead.status === 'converted' ? 'disabled' : '') + '>Convert</button><button class="chip-btn" data-action="delete-record" data-type="lead" data-id="' + lead.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderDeals() {
    var items = applyFilters(state().deals, 'deals', { searchFields: ['title', 'company', 'owner', 'notes'], statusField: 'stage', primaryField: 'title' });
    var weightedPipeline = items.reduce(function (sum, deal) { return sum + dealExpectedValue(deal); }, 0);
    return [renderHeader('Deals Pipeline', 'Track deal stages, value, close timing, and handoff into delivery when business is won.', 'Add deal', 'deal'), '<section class="detail-grid"><div class="detail-card"><h4>Weighted pipeline</h4><p>' + money(weightedPipeline) + ' in expected value is currently in motion.</p><span class="kpi-trend">Why it matters: expected value tells you what today\'s pipeline is realistically worth, not just the headline total.</span></div><div class="detail-card"><h4>Commercial handoff</h4><p>Deals become delivery workspaces only after they are truly won.</p><span class="kpi-trend">Quick action: update deal stage first, then create the client and project workspace.</span></div></section>', renderControls('deals', ['qualified', 'proposal', 'negotiation', 'won', 'lost']), items.length ? tablePanel('Commercial pipeline', renderDealsTable(items)) : renderEmpty('No deals yet', 'Create a deal directly or convert a qualified lead so you can track stage, close risk, and expected value.', 'deal')].join('');
  }
  function renderDealsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Deal</th><th>Stage</th><th>Owner</th><th>Expected value</th><th>Close timing</th><th>Actions</th></tr></thead><tbody>' + items.map(function (deal) { var canConvert = deal.stage === 'won' || (deal.clientId && deal.projectId); var convertLabel = deal.clientId && deal.projectId ? 'Open delivery' : 'Create client/project'; return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(deal.title) + '</strong><span>' + escapeHtml(deal.company) + '</span><div class="badge-row">' + dealCloseRiskBadge(deal) + '</div><span class="kpi-trend">Why this matters: closing this deal creates a delivery workspace and future billing.</span></div></td><td><div class="table-cell-stack"><select class="inline-select" data-inline-type="deal" data-id="' + deal.id + '" data-field="stage">' + optionList(['qualified', 'proposal', 'negotiation', 'won', 'lost'], deal.stage) + '</select><span class="kpi-trend">Probability ' + deal.probability + '%</span></div></td><td>' + escapeHtml(deal.owner) + '</td><td><div class="table-cell-stack"><strong>' + money(dealExpectedValue(deal)) + '</strong><span class="kpi-trend">Headline ' + money(deal.value) + '</span></div></td><td><div class="table-cell-stack"><span>' + formatDate(deal.closeDate) + '</span>' + dueState(deal.closeDate, deal.stage === 'won' || deal.stage === 'lost') + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="deal" data-id="' + deal.id + '">Edit</button><button class="chip-btn" data-action="add-followup-related" data-related-type="deal" data-related-id="' + deal.id + '" data-owner="' + escapeHtml(deal.owner) + '">Add follow-up</button><button class="chip-btn" data-action="convert-deal" data-id="' + deal.id + '" ' + (canConvert ? '' : 'disabled') + '>' + convertLabel + '</button><button class="chip-btn" data-action="delete-record" data-type="deal" data-id="' + deal.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderClients() {
    var items = applyFilters(state().clients, 'clients', { searchFields: ['name', 'company', 'email', 'owner', 'segment'], statusField: 'status', primaryField: 'company' });
    return [renderHeader('Clients', 'Manage active accounts, primary contacts, segmentation, and billing relationships.', 'Add client', 'client'), '<section class="detail-grid"><div class="detail-card"><h4>Account health</h4><p>Clients should connect service load, outstanding balance, and the most recent operational activity.</p><span class="kpi-trend">Why it matters: account visibility helps the team decide who needs delivery attention and who needs billing follow-up.</span></div><div class="detail-card"><h4>Workflow continuity</h4><p>Clients sit between won deals and delivery, tasks, tickets, invoices, and follow-ups.</p><span class="kpi-trend">Quick action: open any client with open work and review the linked project and billing status together.</span></div></section>', renderControls('clients', ['active', 'paused', 'archived']), items.length ? tablePanel('Client accounts', renderClientsTable(items)) : renderEmpty('No clients yet', 'Won deals create clients automatically. Add one manually only when you are starting from an existing account relationship.', 'client')].join('');
  }
  function renderClientsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Client</th><th>Status</th><th>Owner</th><th>Balance + projects</th><th>Last activity</th><th>Actions</th></tr></thead><tbody>' + items.map(function (client) { var projects = clientProjects(client.id); var lastActivity = clientLastActivity(client.id); return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(client.company) + '</strong><span>' + escapeHtml(client.name) + '</span><span class="kpi-trend">' + escapeHtml(client.email) + '</span><span class="kpi-trend">' + escapeHtml(client.segment) + '</span></div></td><td>' + statusBadge(client.status) + '</td><td>' + escapeHtml(client.owner) + '</td><td><div class="table-cell-stack"><strong>' + money(clientBalance(client.id)) + '</strong><div class="badge-row"><span class="badge badge-neutral">' + projects.length + ' project(s)</span><span class="badge badge-neutral">' + state().tickets.filter(function (ticket) { return ticket.clientId === client.id && ticket.status !== 'closed'; }).length + ' open ticket(s)</span></div></div></td><td><div class="table-cell-stack"><span>' + (lastActivity ? escapeHtml(lastActivity.title) : 'No recent activity') + '</span><span class="kpi-trend">' + (lastActivity ? formatDate(lastActivity.createdAt) : 'Use tickets, invoices, and project updates to build client history.') + '</span></div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="client" data-id="' + client.id + '">Edit</button>' + (projects[0] ? '<button class="chip-btn" data-action="open-linked-record" data-route="projects" data-record-id="' + projects[0].id + '">Open project</button>' : '') + '<button class="chip-btn" data-action="add-followup-related" data-related-type="client" data-related-id="' + client.id + '" data-owner="' + escapeHtml(client.owner) + '">Follow-up</button><button class="chip-btn" data-action="delete-record" data-type="client" data-id="' + client.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderProjects(insightData) {
    var items = applyFilters(insightData.projectRisks, 'projects', { searchFields: ['name', 'owner', 'notes'], statusField: 'status', primaryField: 'name' });
    return [renderHeader('Projects', 'Move delivery forward with visibility into budget burn, progress, risk, and next actions.', 'Add project', 'project'), '<section class="detail-grid"><div class="detail-card"><h4>Delivery depth</h4><p>Every project should connect deadline risk, open tasks, progress, and linked billing.</p><span class="kpi-trend">Why it matters: delivery health is not just progress percentage, it is progress plus unblockers plus cash readiness.</span></div><div class="detail-card"><h4>Cash continuity</h4><p>Projects should make it obvious whether delivery work is already invoiced or still waiting on billing.</p><span class="kpi-trend">Quick action: add tasks when work expands, and add invoices when milestones are ready to bill.</span></div></section>', renderControls('projects', ['planning', 'active', 'on-hold', 'completed']), items.length ? tablePanel('Delivery portfolio', renderProjectsTable(items)) : renderEmpty('No projects yet', 'Convert a won deal to generate the client, project, kickoff task, and first follow-up automatically.', 'project')].join('');
  }
  function renderProjectsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Project</th><th>Status</th><th>Budget + billing</th><th>Progress</th><th>Deadline risk</th><th>Actions</th></tr></thead><tbody>' + items.map(function (project) { var openTasks = projectOpenTasks(project.id); var invoices = projectInvoices(project.id); return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(project.name) + '</strong><span>' + escapeHtml(CorePilotState.getClientName(project.clientId)) + '</span><div class="badge-row"><span class="badge badge-neutral">' + openTasks.length + ' open task(s)</span><span class="badge badge-neutral">' + invoices.length + ' invoice(s)</span></div></div></td><td><div class="table-cell-stack"><select class="inline-select" data-inline-type="project" data-id="' + project.id + '" data-field="status">' + optionList(['planning', 'active', 'on-hold', 'completed'], project.status) + '</select><span class="kpi-trend">Owner ' + escapeHtml(project.owner) + '</span></div></td><td><div class="table-cell-stack"><strong>' + money(project.budget) + '</strong><span class="kpi-trend">Spent ' + money(project.spent) + ' • Outstanding invoices ' + money(invoices.reduce(function (sum, invoice) { return sum + invoiceOutstanding(invoice); }, 0)) + '</span></div></td><td><div class="table-cell-stack"><input class="inline-input" type="number" min="0" max="100" value="' + escapeHtml(project.progress) + '" data-inline-type="project" data-id="' + project.id + '" data-field="progress"><span class="kpi-trend">Why it matters: progress only counts when open tasks and invoice milestones are aligned.</span></div></td><td><div class="table-cell-stack">' + riskScoreBadge(project.riskScore) + dueState(project.dueDate, project.status === 'completed') + '<span class="kpi-trend">Due ' + formatDate(project.dueDate) + '</span></div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="project" data-id="' + project.id + '">Edit</button><button class="chip-btn" data-action="add-task-for-project" data-id="' + project.id + '">Add task</button><button class="chip-btn" data-action="add-invoice-for-project" data-id="' + project.id + '">Add invoice</button><button class="chip-btn" data-action="delete-record" data-type="project" data-id="' + project.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderTasks() {
    var items = applyFilters(state().tasks, 'tasks', { searchFields: ['title', 'owner', 'notes'], statusField: 'status', primaryField: 'title' });
    return [renderHeader('Tasks', 'Manage execution, blockers, deadlines, and owner accountability across all projects.', 'Add task', 'task'), '<section class="detail-grid"><div class="detail-card"><h4>Execution discipline</h4><p>Tasks should show not just status, but due pressure and whether a blocker exists right now.</p><span class="kpi-trend">Why it matters: delivery slips usually start with a blocked or overdue task, not with the project itself.</span></div><div class="detail-card"><h4>Workflow continuity</h4><p>Each task belongs to a project, so task review should always stay connected to delivery context.</p><span class="kpi-trend">Quick action: mark finished work done and open the related project when the blocker sits outside the task itself.</span></div></section>', renderControls('tasks', ['todo', 'in-progress', 'blocked', 'done']), items.length ? tablePanel('Task board', renderTasksTable(items)) : renderEmpty('No tasks yet', 'Add the first real task under a project so delivery execution can be tracked day by day.', 'task')].join('');
  }
  function renderTasksTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Task</th><th>Status</th><th>Priority + blocker</th><th>Owner</th><th>Due status</th><th>Actions</th></tr></thead><tbody>' + items.map(function (task) { return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(task.title) + '</strong><span>' + escapeHtml(CorePilotState.getProjectName(task.projectId)) + '</span><span class="kpi-trend">' + escapeHtml(task.notes || 'Use notes to capture unblock details or acceptance context.') + '</span></div></td><td><select class="inline-select" data-inline-type="task" data-id="' + task.id + '" data-field="status">' + optionList(['todo', 'in-progress', 'blocked', 'done'], task.status) + '</select></td><td><div class="table-cell-stack"><div class="badge-row">' + priorityBadge(task.priority) + (task.blocked || task.status === 'blocked' ? '<span class="badge badge-danger">blocked</span>' : '<span class="badge badge-success">clear path</span>') + '</div><span class="kpi-trend">Why it matters: blocked work raises project risk quickly.</span></div></td><td>' + escapeHtml(task.owner) + '</td><td><div class="table-cell-stack"><span>' + formatDate(task.dueDate) + '</span>' + dueState(task.dueDate, task.status === 'done') + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="task" data-id="' + task.id + '">Edit</button><button class="chip-btn" data-action="mark-task-done" data-id="' + task.id + '" ' + (task.status === 'done' ? 'disabled' : '') + '>Mark done</button><button class="chip-btn" data-action="open-linked-record" data-route="projects" data-record-id="' + task.projectId + '">Open project</button><button class="chip-btn" data-action="delete-record" data-type="task" data-id="' + task.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderInvoices() {
    var items = applyFilters(state().invoices, 'invoices', { searchFields: ['number', 'notes'], statusField: 'status', primaryField: 'number' });
    return [renderHeader('Invoices', 'Issue invoices, track payment status, and keep outstanding cash visible every day.', 'Add invoice', 'invoice'), '<section class="detail-grid"><div class="detail-card"><h4>Cash visibility</h4><p>Invoices should make it obvious what is paid, what is partially paid, and what is now overdue.</p><span class="kpi-trend">Why it matters: invoicing only has value when the team can act on balances that still need collection.</span></div><div class="detail-card"><h4>Workflow continuity</h4><p>Invoices sit between project delivery and payment collection.</p><span class="kpi-trend">Quick action: add payments when money arrives and use follow-ups for anything still unpaid.</span></div></section>', renderControls('invoices', ['sent', 'partial', 'paid', 'overdue']), items.length ? tablePanel('Billing ledger', renderInvoicesTable(items)) : renderEmpty('No invoices yet', 'Create the first invoice against a client and project milestone so cash collection can be tracked in the same workspace.', 'invoice')].join('');
  }
  function renderInvoicesTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Invoice</th><th>Status</th><th>Client</th><th>Amount + balance</th><th>Due</th><th>Actions</th></tr></thead><tbody>' + items.map(function (invoice) { var outstanding = invoiceOutstanding(invoice); return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(invoice.number) + '</strong><span>' + escapeHtml(CorePilotState.getProjectName(invoice.projectId)) + '</span><span class="kpi-trend">Issued ' + formatDate(invoice.issueDate) + '</span></div></td><td><div class="table-cell-stack"><select class="inline-select" data-inline-type="invoice" data-id="' + invoice.id + '" data-field="status">' + optionList(['sent', 'partial', 'paid', 'overdue'], invoice.status) + '</select><div class="badge-row">' + (invoice.status === 'paid' ? '<span class="badge badge-success">fully paid</span>' : invoice.status === 'partial' ? '<span class="badge badge-warning">partially paid</span>' : invoice.status === 'overdue' ? '<span class="badge badge-danger">overdue</span>' : '<span class="badge badge-accent">awaiting payment</span>') + '</div></div></td><td><div class="table-cell-stack"><span>' + escapeHtml(CorePilotState.getClientName(invoice.clientId)) + '</span>' + recordActionButton('projects', invoice.projectId, 'Open project') + '</div></td><td><div class="table-cell-stack"><strong>' + money(invoice.amount) + '</strong><span class="kpi-trend">Paid ' + money(invoice.paidAmount || 0) + ' • Outstanding ' + money(outstanding) + '</span></div></td><td><div class="table-cell-stack"><span>' + formatDate(invoice.dueDate) + '</span>' + dueState(invoice.dueDate, invoice.status === 'paid') + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="invoice" data-id="' + invoice.id + '">Edit</button><button class="chip-btn" data-action="create-payment" data-id="' + invoice.id + '" ' + (outstanding > 0 ? '' : 'disabled') + '>Add payment</button><button class="chip-btn" data-action="add-followup-related" data-related-type="client" data-related-id="' + invoice.clientId + '" data-owner="' + escapeHtml((getRecord('client', invoice.clientId) || {}).owner || '') + '">Follow-up</button><button class="chip-btn" data-action="delete-record" data-type="invoice" data-id="' + invoice.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderPayments() {
    var items = applyFilters(state().payments, 'payments', { searchFields: ['method', 'notes'], statusField: 'status', primaryField: 'id' });
    return [renderHeader('Payments', 'Record incoming payments and keep invoice balances accurate without leaving the workspace.', 'Add payment', 'payment'), '<section class="detail-grid"><div class="detail-card"><h4>Cash received</h4><p>Payments are the operational proof that invoiced work has turned into collected cash.</p><span class="kpi-trend">Why it matters: clearing payments should immediately change invoice balance and workspace health.</span></div><div class="detail-card"><h4>Workflow continuity</h4><p>Most payments should start from an invoice so balances stay accurate by default.</p><span class="kpi-trend">Quick action: log payments from the invoice view whenever possible.</span></div></section>', renderControls('payments', ['cleared', 'pending', 'failed']), items.length ? tablePanel('Payment records', renderPaymentsTable(items)) : renderEmpty('No payments yet', 'Create a payment from an invoice when cash arrives so outstanding balances update immediately.', 'payment')].join('');
  }
  function renderPaymentsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Payment</th><th>Status</th><th>Client</th><th>Amount</th><th>Date</th><th>Actions</th></tr></thead><tbody>' + items.map(function (payment) { return '<tr><td><strong>' + escapeHtml(payment.method) + '</strong>' + escapeHtml(relatedName('invoice', payment.invoiceId)) + '<br><span class="kpi-trend">' + escapeHtml(payment.notes || '') + '</span></td><td><select class="inline-select" data-inline-type="payment" data-id="' + payment.id + '" data-field="status">' + optionList(['cleared', 'pending', 'failed'], payment.status) + '</select></td><td>' + escapeHtml(CorePilotState.getClientName(payment.clientId)) + '</td><td>' + money(payment.amount) + '</td><td>' + formatDate(payment.date) + '</td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="payment" data-id="' + payment.id + '">Edit</button><button class="chip-btn" data-action="delete-record" data-type="payment" data-id="' + payment.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderFollowUps() {
    var items = applyFilters(state().followUps, 'followups', { searchFields: ['title', 'owner', 'notes'], statusField: 'status', primaryField: 'title' });
    var activeItems = items.filter(function (item) { return item.status !== 'done'; });
    return [renderHeader('Follow-up Queue', 'Make sure no lead, client, or project conversation falls through the cracks.', 'Add follow-up', 'followup'), '<section class="detail-grid"><div class="detail-card"><h4>Follow-up cockpit</h4><p>' + activeItems.length + ' active follow-up item(s) are currently in the queue.</p><span class="kpi-trend">Why it matters: missed follow-ups hurt both sales momentum and client confidence.</span></div><div class="detail-card"><h4>Daily use pattern</h4><p>Use this screen to work what is due now, complete it, or reschedule with a clear owner.</p><span class="kpi-trend">Quick action: finish due items first, then plan the next two days.</span></div></section>', renderControls('followups', ['due', 'planned', 'done']), items.length ? tablePanel('Follow-up reminders', renderFollowUpsTable(items)) : renderEmpty('No follow-ups yet', 'Create follow-ups from leads, deals, clients, or projects so the queue becomes your daily outreach cockpit.', 'followup')].join('');
  }
  function renderFollowUpsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Follow-up</th><th>Status</th><th>Priority</th><th>Owner</th><th>Due</th><th>Actions</th></tr></thead><tbody>' + items.map(function (item) { return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(item.title) + '</strong><span>' + escapeHtml(item.relatedType + ': ' + relatedName(item.relatedType, item.relatedId)) + '</span><span class="kpi-trend">' + escapeHtml(item.notes || 'Use notes to capture what should happen in the next outreach.') + '</span></div></td><td><div class="table-cell-stack"><select class="inline-select" data-inline-type="followup" data-id="' + item.id + '" data-field="status">' + optionList(['due', 'planned', 'done'], item.status) + '</select><span class="kpi-trend">Next step should always be explicit.</span></div></td><td>' + priorityBadge(item.priority) + '</td><td>' + escapeHtml(item.owner) + '</td><td><div class="table-cell-stack"><span>' + formatDate(item.dueDate) + '</span>' + dueState(item.dueDate, item.status === 'done') + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="followup" data-id="' + item.id + '">Edit</button><button class="chip-btn" data-action="open-linked-record" data-route="' + routeForRelatedType(item.relatedType) + '" data-record-id="' + item.relatedId + '">Open related</button><button class="chip-btn" data-action="mark-followup-done" data-id="' + item.id + '" ' + (item.status === 'done' ? 'disabled' : '') + '>Mark done</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderTickets() {
    var items = applyFilters(state().tickets, 'tickets', { searchFields: ['subject', 'owner', 'notes', 'category'], statusField: 'status', primaryField: 'subject' });
    return [renderHeader('Support Tickets', 'Track service issues, billing questions, and delivery escalations inside the same workspace.', 'Add ticket', 'ticket'), '<section class="detail-grid"><div class="detail-card"><h4>Client support continuity</h4><p>Tickets should stay visibly connected to the client account and the owner handling the issue.</p><span class="kpi-trend">Why it matters: support work changes account health and often affects delivery or billing next.</span></div><div class="detail-card"><h4>Daily use pattern</h4><p>Use this queue to resolve urgent requests, then follow up on pending items before they age out.</p><span class="kpi-trend">Quick action: open the client behind each ticket when you need full relationship context.</span></div></section>', renderControls('tickets', ['open', 'pending', 'closed']), items.length ? tablePanel('Support queue', renderTicketsTable(items)) : renderEmpty('No support tickets yet', 'Create a ticket when a client issue, billing request, or delivery escalation needs an owner and a tracked status.', 'ticket')].join('');
  }
  function renderTicketsTable(items) {
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Ticket</th><th>Status</th><th>Priority</th><th>Owner</th><th>Client</th><th>Actions</th></tr></thead><tbody>' + items.map(function (ticket) { return '<tr><td><div class="table-cell-stack"><strong>' + escapeHtml(ticket.subject) + '</strong><span>' + escapeHtml(ticket.category) + '</span><span class="kpi-trend">Last reply ' + formatDate(ticket.lastReplyAt) + '</span></div></td><td><select class="inline-select" data-inline-type="ticket" data-id="' + ticket.id + '" data-field="status">' + optionList(['open', 'pending', 'closed'], ticket.status) + '</select></td><td>' + priorityBadge(ticket.priority) + '</td><td>' + escapeHtml(ticket.owner) + '</td><td><div class="table-cell-stack"><span>' + escapeHtml(CorePilotState.getClientName(ticket.clientId)) + '</span>' + recordActionButton('clients', ticket.clientId, 'Open client') + '</div></td><td><div class="inline-actions"><button class="chip-btn" data-action="open-edit" data-type="ticket" data-id="' + ticket.id + '">Edit</button><button class="chip-btn" data-action="add-followup-related" data-related-type="client" data-related-id="' + ticket.clientId + '" data-owner="' + escapeHtml(ticket.owner) + '">Follow-up</button><button class="chip-btn" data-action="delete-record" data-type="ticket" data-id="' + ticket.id + '">Delete</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderTimeline() { return [renderHeader('Activity Timeline', 'A chronological view of changes, conversions, alerts, and operational updates.', '', ''), '<section class="detail-grid"><div class="detail-card"><h4>Operational memory</h4><p>The timeline shows what changed, when it changed, and where to jump back into the workflow.</p><span class="kpi-trend">Why it matters: teams need an audit trail for context, especially when multiple modules affect the same account.</span></div><div class="detail-card"><h4>Use it daily</h4><p>Review this feed when you need to reconnect recent edits to the current state of work.</p><span class="kpi-trend">Quick action: use the related record links to jump from history back into action.</span></div></section>', panel('Recent activity', timelineList(state().activities))].join(''); }
  function renderInsights(insightData) {
    return [renderHeader('Smart Insights', 'A local rules engine highlights risk, urgency, business health, and the best next action.', '', ''), '<section class="metric-grid">', metricCard('Health score', insightData.healthScore + '/100', 'Operations signal', 'Derived from overdue work, blockers, and delivery risk.'), metricCard('Blocked tasks', insightData.blockedTasks.length, 'Delivery drag', 'Blocked execution items need owner attention.'), metricCard('Overdue invoices', insightData.overdueInvoices.length, 'Cash risk', 'Late receivables are lowering health.'), metricCard('Hot leads', insightData.hotLeads.filter(function (lead) { return lead.temperature >= 80; }).length, 'Commercial momentum', 'High-intent leads worth contacting now.'), '</section><section class="card-grid">', panel('Suggested next actions', '<div class="alert-list">' + insightData.suggestions.map(function (item) { return '<div class="alert-item"><div class="context-stack"><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.detail) + '</p><span class="kpi-trend">Reason: ' + escapeHtml(item.reason) + '</span><span class="kpi-trend">Impact: ' + escapeHtml(item.impact) + '</span><span class="kpi-trend">Next action: ' + escapeHtml(item.nextAction) + '</span></div><button class="btn btn-secondary" ' + (item.recordId ? 'data-action="open-linked-record" data-route="' + item.route + '" data-record-id="' + item.recordId + '"' : 'data-route="' + item.route + '"') + '>Open</button></div>'; }).join('') + '</div>'), panel('Priority queue', priorityList(insightData.priorityQueue.slice(0, 8))), panel('Alert feed', alertList(insightData.alerts.slice(0, 8))), panel('Lead temperature view', hotLeadsList(insightData.hotLeads.slice(0, 6))), '</section>'].join('');
  }
  function renderReports(insightData) {
    var catalog = CorePilotReports.getCatalog(state(), insightData);
    return [renderHeader('Reports', 'Review revenue, pipeline, project risk, productivity, and follow-up coverage with export-ready outputs.', '', ''), '<section class="report-grid">', catalog.map(function (report) { return '<article class="panel"><div class="panel-header"><div><h3>' + escapeHtml(report.title) + '</h3><p>' + escapeHtml(report.summary) + '</p></div></div><div class="context-stack"><span class="kpi-trend">' + escapeHtml(report.focus) + '</span><span class="kpi-trend">Contains ' + Math.max(0, report.rows.length - 1) + ' record row(s) for export and review.</span></div>' + summaryList(report.metrics) + '<div class="inline-actions"><button class="btn btn-secondary" data-action="export-report" data-report-id="' + report.id + '">Export CSV</button><button class="btn btn-secondary" data-action="print-report" data-report-id="' + report.id + '">Print view</button><button class="btn btn-secondary" data-route="' + report.route + '">Open source data</button></div></article>'; }).join(''), '</section>'].join('');
  }
  function totalRecords() {
    var workspace = state();
    return workspace.leads.length + workspace.deals.length + workspace.clients.length + workspace.projects.length + workspace.tasks.length + workspace.invoices.length + workspace.payments.length + workspace.followUps.length + workspace.tickets.length;
  }
  function renderSnapshots() {
    if (!state().snapshots.length) { return '<p>No snapshots saved yet.</p>'; }
    return '<div class="snapshot-list">' + state().snapshots.map(function (snapshot) { return '<div class="snapshot-item"><div><strong>' + escapeHtml(snapshot.name) + '</strong><p>' + formatDate(snapshot.createdAt) + '</p></div><div class="inline-actions"><button class="btn btn-secondary" data-action="restore-snapshot" data-id="' + snapshot.id + '">Restore</button><button class="btn btn-danger" data-action="delete-snapshot" data-id="' + snapshot.id + '">Delete</button></div></div>'; }).join('') + '</div>';
  }
  function renderSettings() {
    var workspace = state();
    return [renderHeader('Settings, Backup, and Restore', 'Control workspace preferences, JSON backup safety, snapshot recovery, and reset tools.', '', ''), '<section class="settings-grid">', '<article class="setting-card"><h3>Workspace preferences</h3><form data-form="preferences"><div class="form-grid"><div class="field"><label>Business name</label><input name="businessName" value="' + escapeHtml(workspace.settings.businessName) + '"></div><div class="field"><label>Currency</label><select name="currency">' + optionList(['USD', 'EUR', 'GBP', 'AED'], workspace.settings.currency) + '</select></div></div><div class="inline-actions"><button class="btn btn-primary" type="submit">Save preferences</button></div></form></article>', '<article class="setting-card"><h3>Backup and restore</h3><p>Export a full JSON backup, import a validated backup, or reset to seeded demo data.</p><div class="inline-actions"><button class="btn btn-secondary" data-action="export-backup">Export JSON backup</button><button class="btn btn-secondary" data-action="trigger-import">Import JSON backup</button><button class="btn btn-danger" data-action="reset-workspace">Reset workspace</button></div><span class="kpi-trend">Why it matters: this is the operational safety net before major cleanup, imports, or demo resets.</span></article>', '<article class="setting-card"><h3>Snapshots</h3><p>Create restore points before major edits or imports.</p><div class="inline-actions"><button class="btn btn-secondary" data-action="save-snapshot">Save snapshot</button></div>' + renderSnapshots() + '</article>', '<article class="setting-card"><h3>Quality guard</h3><p>CorePilot stores everything locally, avoids external requests, and keeps UI actions route-safe for direct file:// usage.</p><ul class="summary-list"><li><span>Last saved</span><strong>' + formatDate(workspace.meta.lastSaved) + '</strong></li><li><span>Stored records</span><strong>' + totalRecords() + '</strong></li><li><span>Tracked activities</span><strong>' + workspace.activities.length + '</strong></li></ul><span class="kpi-trend">Use this screen to keep the workspace safe before resets, imports, or handoff to another teammate.</span></article>', '</section>'].join('');
  }
  function getRecord(type, id) {
    var collection = CorePilotState.collectionFor(type);
    return collection ? CorePilotState.findById(collection, id) : null;
  }
  function field(name, label, inputType) { return { name: name, label: label, type: inputType || 'text' }; }
  function numberField(name, label) { return { name: name, label: label, type: 'number' }; }
  function dateField(name, label) { return { name: name, label: label, type: 'date' }; }
  function textareaField(name, label, span) { return { name: name, label: label, type: 'textarea', span: !!span }; }
  function selectField(name, label, options) { return { name: name, label: label, type: 'select', options: options.map(function (option) { return [option, option]; }) }; }
  function selectOptionsField(name, label, options) { return { name: name, label: label, type: 'select', options: options.length ? options : [['', 'No records available']] }; }
  function formSchema(type, values) {
    var workspace = state();
    var projectOptions = workspace.projects.map(function (project) { return [project.id, project.name]; });
    var clientOptions = workspace.clients.map(function (client) { return [client.id, client.company]; });
    var invoiceOptions = workspace.invoices.map(function (invoice) { return [invoice.id, invoice.number]; });
    var relatedType = values.relatedType || 'lead';
    var relatedCollection = { lead: workspace.leads, client: workspace.clients, project: workspace.projects, deal: workspace.deals, invoice: workspace.invoices }[relatedType] || workspace.leads;
    var relatedOptions = relatedCollection.map(function (item) { return [item.id, item.company || item.title || item.name]; });
    return {
      lead: [field('name', 'Contact name'), field('company', 'Company'), field('email', 'Email', 'email'), field('phone', 'Phone'), selectField('source', 'Lead source', ['Referral', 'Website', 'Outbound', 'Partner']), field('owner', 'Owner'), numberField('value', 'Potential value'), selectField('status', 'Status', ['new', 'qualified', 'proposal', 'converted']), dateField('lastContact', 'Last contact'), dateField('nextFollowUp', 'Next follow-up'), numberField('score', 'Lead score'), textareaField('notes', 'Notes', true)],
      deal: [field('title', 'Deal title'), field('company', 'Company'), field('owner', 'Owner'), numberField('value', 'Deal value'), selectField('stage', 'Stage', ['qualified', 'proposal', 'negotiation', 'won', 'lost']), dateField('closeDate', 'Close date'), numberField('probability', 'Probability %'), textareaField('notes', 'Notes', true)],
      client: [field('name', 'Primary contact'), field('company', 'Company'), field('email', 'Email', 'email'), field('phone', 'Phone'), selectField('status', 'Status', ['active', 'paused', 'archived']), field('segment', 'Segment'), field('owner', 'Owner'), textareaField('billingAddress', 'Billing address'), textareaField('notes', 'Notes', true)],
      project: [field('name', 'Project name'), selectOptionsField('clientId', 'Client', clientOptions), field('owner', 'Owner'), selectField('status', 'Status', ['planning', 'active', 'on-hold', 'completed']), selectField('priority', 'Priority', ['high', 'medium', 'low']), numberField('budget', 'Budget'), numberField('spent', 'Spent to date'), dateField('startDate', 'Start date'), dateField('dueDate', 'Due date'), numberField('progress', 'Progress %'), textareaField('notes', 'Notes', true)],
      task: [field('title', 'Task title'), selectOptionsField('projectId', 'Project', projectOptions), field('owner', 'Owner'), selectField('status', 'Status', ['todo', 'in-progress', 'blocked', 'done']), selectField('priority', 'Priority', ['high', 'medium', 'low']), dateField('dueDate', 'Due date'), selectField('blocked', 'Blocked', ['false', 'true']), textareaField('notes', 'Notes', true)],
      invoice: [field('number', 'Invoice number'), selectOptionsField('clientId', 'Client', clientOptions), selectOptionsField('projectId', 'Project', projectOptions), dateField('issueDate', 'Issue date'), dateField('dueDate', 'Due date'), numberField('amount', 'Amount'), selectField('status', 'Status', ['sent', 'partial', 'paid', 'overdue']), textareaField('notes', 'Notes', true)],
      payment: [selectOptionsField('invoiceId', 'Invoice', invoiceOptions), selectOptionsField('clientId', 'Client', clientOptions), numberField('amount', 'Amount'), dateField('date', 'Payment date'), selectField('method', 'Method', ['Bank Transfer', 'Card', 'Cash', 'Wire']), selectField('status', 'Status', ['cleared', 'pending', 'failed']), textareaField('notes', 'Notes', true)],
      followup: [field('title', 'Reminder title'), selectField('relatedType', 'Related type', ['lead', 'client', 'project', 'deal', 'invoice']), selectOptionsField('relatedId', 'Related record', relatedOptions), field('owner', 'Owner'), dateField('dueDate', 'Due date'), selectField('status', 'Status', ['due', 'planned', 'done']), selectField('priority', 'Priority', ['high', 'medium', 'low']), textareaField('notes', 'Notes', true)],
      ticket: [selectOptionsField('clientId', 'Client', clientOptions), field('subject', 'Subject'), field('owner', 'Owner'), selectField('status', 'Status', ['open', 'pending', 'closed']), selectField('priority', 'Priority', ['high', 'medium', 'low']), field('category', 'Category'), dateField('lastReplyAt', 'Last reply date'), textareaField('notes', 'Notes', true)]
    }[type] || [];
  }
  function renderField(item, value) {
    if (item.type === 'textarea') { return '<textarea name="' + item.name + '">' + escapeHtml(value) + '</textarea>'; }
    if (item.type === 'select') { return '<select name="' + item.name + '">' + item.options.map(function (option) { return '<option value="' + escapeHtml(option[0]) + '" ' + (String(value) === String(option[0]) ? 'selected' : '') + '>' + escapeHtml(option[1]) + '</option>'; }).join('') + '</select>'; }
    var attrs = item.type === 'number' ? 'step="any"' : '';
    return '<input type="' + item.type + '" name="' + item.name + '" value="' + escapeHtml(value) + '" ' + attrs + '>';
  }
  function renderModal() {
    if (!modalState && !confirmState) { return ''; }
    if (confirmState) {
      return '<div class="modal-backdrop"><div class="modal-card"><div class="modal-header"><div><h2>' + escapeHtml(confirmState.copy.title) + '</h2><p>' + escapeHtml(confirmState.copy.body) + '</p></div><button class="icon-btn" data-action="close-modal">Close</button></div><div class="inline-actions"><button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-danger" data-action="confirm-yes">Confirm</button></div></div></div>';
    }
    var record = modalState.id ? getRecord(modalState.type, modalState.id) : null;
    var values = Object.assign({}, modalState.preset || {}, record || {});
    var schema = formSchema(modalState.type, values);
    return '<div class="modal-backdrop"><div class="modal-card"><div class="modal-header"><div><h2>' + escapeHtml((modalState.mode === 'edit' ? 'Edit ' : 'Add ') + modalState.type) + '</h2><p>Every form is wired to real local state and persists after refresh.</p></div><button class="icon-btn" data-action="close-modal">Close</button></div><form data-form="record" data-type="' + modalState.type + '" data-id="' + escapeHtml(modalState.id || '') + '"><div class="form-grid">' + schema.map(function (item) { var value = values[item.name] != null ? values[item.name] : ''; return '<div class="field ' + (item.span ? 'field-span' : '') + '"><label>' + escapeHtml(item.label) + '</label>' + renderField(item, value) + '</div>'; }).join('') + '</div><div class="inline-actions"><button type="submit" class="btn btn-primary">Save</button><button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button></div></form></div></div>';
  }
  function renderToasts() {
    if (!toastItems.length) { return ''; }
    return '<div class="toast-stack">' + toastItems.map(function (item) { return '<div class="toast ' + escapeHtml(item.tone) + '">' + escapeHtml(item.message) + '</div>'; }).join('') + '</div>';
  }
  function gatherFormData(form) {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (element) { if (element.name) { data[element.name] = element.value; } });
    return data;
  }
  function validatePayload(type, payload) {
    if ((type === 'lead' || type === 'deal' || type === 'client' || type === 'project') && !payload.owner) { toast('Owner is required for this record.', 'warning'); return false; }
    if (type === 'invoice' && (!payload.clientId || !payload.projectId)) { toast('Invoice requires both a client and a project.', 'warning'); return false; }
    if (type === 'payment' && !payload.invoiceId) { toast('Payment must be linked to an invoice.', 'warning'); return false; }
    if (type === 'followup' && !payload.relatedId) { toast('Follow-up requires a related record.', 'warning'); return false; }
    return true;
  }
  function handleSubmit(event) {
    if (event.target.matches('[data-form="record"]')) {
      event.preventDefault();
      var type = event.target.getAttribute('data-type');
      var id = event.target.getAttribute('data-id') || '';
      var payload = gatherFormData(event.target);
      if (!validatePayload(type, payload)) { return; }
      CorePilotState.saveEntity(type, payload, id || '');
      state().meta.onboardingDone = true;
      CorePilotState.persist();
      closeModal();
      toast(capitalize(type) + ' saved successfully.', 'success');
      return;
    }
    if (event.target.matches('[data-form="preferences"]')) {
      event.preventDefault();
      var prefData = gatherFormData(event.target);
      state().settings.businessName = prefData.businessName;
      state().settings.currency = prefData.currency;
      CorePilotState.persist();
      toast('Preferences saved.', 'success');
    }
  }
  function handleInput(event) {
    if (event.target.id === 'globalSearch') { CorePilotState.setQuery(event.target.value); render(); }
  }
  function handleChange(event) {
    if (event.target.matches('[data-filter-route]')) {
      CorePilotState.setFilter(event.target.getAttribute('data-filter-route'), event.target.getAttribute('data-filter-key'), event.target.value); render(); return;
    }
    if (event.target.matches('[data-inline-type]')) {
      CorePilotState.toggleField(event.target.getAttribute('data-inline-type'), event.target.getAttribute('data-id'), event.target.getAttribute('data-field'), event.target.value); toast('Record updated.', 'success'); render(); return;
    }
    if (event.target.matches('select[name="relatedType"]')) {
      var selectedType = event.target.value;
      var collections = {
        lead: state().leads,
        client: state().clients,
        project: state().projects,
        deal: state().deals,
        invoice: state().invoices
      };
      modalState.preset.relatedType = selectedType;
      modalState.preset.relatedId = collections[selectedType] && collections[selectedType][0] ? collections[selectedType][0].id : '';
      render();
      return;
    }
    if (event.target.matches('[data-role="import-file"]')) {
      var file = event.target.files[0];
      if (!file) { return; }
      var reader = new FileReader();
      reader.onload = function (loadEvent) {
        try {
          var imported = CorePilotStorage.parseImport(loadEvent.target.result);
          CorePilotState.importWorkspace(imported);
          toast('Backup imported successfully.', 'success');
          render();
        } catch (error) {
          toast(error.message, 'error');
        }
      };
      reader.readAsText(file);
    }
  }
  function handleClick(event) {
    var routeTrigger = event.target.closest('[data-route]');
    if (routeTrigger && !routeTrigger.dataset.action) { event.preventDefault(); CorePilotRouter.go(routeTrigger.getAttribute('data-route')); return; }
    var actionTrigger = event.target.closest('[data-action]');
    if (!actionTrigger) { return; }
    event.preventDefault();
    var action = actionTrigger.getAttribute('data-action');
    if (action === 'toggle-theme') { state().settings.theme = state().settings.theme === 'dark' ? 'light' : 'dark'; CorePilotState.persist(); render(); return; }
    if (action === 'toggle-density') { state().settings.density = state().settings.density === 'compact' ? 'comfortable' : 'compact'; CorePilotState.persist(); render(); return; }
    if (action === 'open-quick-add') { openModal('add', routeToType[state().ui.route] || 'lead', '', {}); return; }
    if (action === 'add-record') { openModal('add', actionTrigger.getAttribute('data-type'), '', {}); return; }
    if (action === 'open-edit') { var targetRoute = actionTrigger.getAttribute('data-route'); if (targetRoute && targetRoute !== state().ui.route) { CorePilotRouter.go(targetRoute); } openModal('edit', actionTrigger.getAttribute('data-type'), actionTrigger.getAttribute('data-id'), {}); return; }
    if (action === 'delete-record') { var type = actionTrigger.getAttribute('data-type'); var id = actionTrigger.getAttribute('data-id'); openConfirm({ title: 'Delete record', body: 'This action removes the selected ' + type + ' from the workspace.' }, function () { CorePilotState.removeRecord(type, id); toast(capitalize(type) + ' deleted.', 'success'); }); return; }
    if (action === 'convert-lead') { var convertedDeal = CorePilotState.convertLeadToDeal(actionTrigger.getAttribute('data-id')); if (convertedDeal) { toast('Lead converted into a live deal.', 'success'); CorePilotRouter.go('deals'); } else { toast('This lead was already converted.', 'warning'); } render(); return; }
    if (action === 'convert-deal') { var result = CorePilotState.convertDealToDelivery(actionTrigger.getAttribute('data-id')); if (result && result.error) { toast(result.error, 'warning'); return; } if (result && result.existing) { toast('Delivery workspace already exists for this won deal.', 'warning'); CorePilotRouter.go('projects'); render(); return; } if (result) { toast('Client and project workspace created from won deal.', 'success'); CorePilotRouter.go('projects'); } render(); return; }
    if (action === 'add-task-for-project') { openModal('add', 'task', '', { projectId: actionTrigger.getAttribute('data-id'), status: 'todo', priority: 'medium', blocked: 'false' }); return; }
    if (action === 'add-invoice-for-project') { var project = getRecord('project', actionTrigger.getAttribute('data-id')); openModal('add', 'invoice', '', { clientId: project.clientId, projectId: project.id, issueDate: CorePilotState.today(), dueDate: CorePilotState.today(), status: 'sent' }); return; }
    if (action === 'add-followup-related') { openModal('add', 'followup', '', { relatedType: actionTrigger.getAttribute('data-related-type'), relatedId: actionTrigger.getAttribute('data-related-id'), owner: actionTrigger.getAttribute('data-owner') || '', dueDate: CorePilotState.today(), status: 'due', priority: 'medium' }); return; }
    if (action === 'create-payment') { var invoice = getRecord('invoice', actionTrigger.getAttribute('data-id')); var outstandingAmount = Number(invoice.amount || 0) - Number(invoice.paidAmount || 0); if (outstandingAmount <= 0) { toast('This invoice is already fully paid.', 'warning'); return; } openModal('add', 'payment', '', { invoiceId: invoice.id, clientId: invoice.clientId, amount: outstandingAmount, date: CorePilotState.today(), status: 'cleared', method: 'Bank Transfer' }); return; }
    if (action === 'mark-followup-done') { CorePilotState.toggleField('followup', actionTrigger.getAttribute('data-id'), 'status', 'done'); toast('Follow-up marked done.', 'success'); render(); return; }
    if (action === 'mark-task-done') { CorePilotState.toggleField('task', actionTrigger.getAttribute('data-id'), 'status', 'done'); toast('Task marked done.', 'success'); render(); return; }
    if (action === 'open-linked-record') { var route = actionTrigger.getAttribute('data-route'); var recordId = actionTrigger.getAttribute('data-record-id'); CorePilotRouter.go(route); var linkedType = routeToType[route] || route.replace(/s$/, ''); window.setTimeout(function () { openModal('edit', linkedType, recordId, {}); }, 20); return; }
    if (action === 'export-report' || action === 'print-report') { var catalog = CorePilotReports.getCatalog(state(), insights()); var report = catalog.find(function (item) { return item.id === actionTrigger.getAttribute('data-report-id'); }); if (!report) { return; } if (action === 'export-report') { CorePilotExports.exportCsv(report.rows, report.id + '-report.csv'); toast(report.title + ' exported to CSV.', 'success'); } else { CorePilotExports.printHtml(report.title, CorePilotReports.printContent(report)); } return; }
    if (action === 'export-backup') { CorePilotExports.exportJson(state(), 'corepilot-workspace-backup.json'); toast('Workspace backup exported.', 'success'); return; }
    if (action === 'trigger-import') { var input = document.getElementById('backupImport'); if (input) { input.click(); } return; }
    if (action === 'save-snapshot') { CorePilotState.addSnapshot('Snapshot ' + new Date().toLocaleString()); toast('Snapshot saved.', 'success'); render(); return; }
    if (action === 'restore-snapshot') { var snapshotId = actionTrigger.getAttribute('data-id'); openConfirm({ title: 'Restore snapshot', body: 'This will replace the current workspace with the selected snapshot.' }, function () { CorePilotState.restoreSnapshot(snapshotId); toast('Snapshot restored.', 'success'); }); return; }
    if (action === 'delete-snapshot') { var deleteSnapshotId = actionTrigger.getAttribute('data-id'); openConfirm({ title: 'Delete snapshot', body: 'This removes the selected snapshot permanently from the workspace.' }, function () { CorePilotState.deleteSnapshot(deleteSnapshotId); toast('Snapshot deleted.', 'success'); }); return; }
    if (action === 'reset-workspace') { openConfirm({ title: 'Reset workspace', body: 'This resets CorePilot back to the seeded demo data.' }, function () { CorePilotState.resetWorkspace(); toast('Workspace reset to seeded demo state.', 'success'); }); return; }
    if (action === 'confirm-yes') { if (confirmState && typeof confirmState.onConfirm === 'function') { confirmState.onConfirm(); } closeModal(); return; }
    if (action === 'close-modal') { closeModal(); }
  }
  function capitalize(text) { return text.charAt(0).toUpperCase() + text.slice(1); }
  return { init: init, render: render, toast: toast, openModal: openModal, closeModal: closeModal };
}());
