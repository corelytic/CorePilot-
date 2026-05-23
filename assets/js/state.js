window.CorePilotState = (function () {
  var workspace = null;
  var typeMap = {
    lead: 'leads',
    deal: 'deals',
    client: 'clients',
    project: 'projects',
    task: 'tasks',
    invoice: 'invoices',
    payment: 'payments',
    followup: 'followUps',
    ticket: 'tickets'
  };

  function nowIso() {
    return new Date().toISOString();
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function deepClone(value) {
    return CorePilotStorage.deepClone(value);
  }

  function init(initialWorkspace) {
    workspace = CorePilotStorage.normalizeWorkspace(initialWorkspace);
  }

  function get() {
    return workspace;
  }

  function persist() {
    workspace = CorePilotStorage.saveWorkspace(workspace);
  }

  function setRoute(route) {
    workspace.ui.route = route;
    persist();
  }

  function setQuery(query) {
    workspace.ui.query = query;
    persist();
  }

  function setFilter(route, key, value) {
    if (!workspace.ui.filters[route]) {
      workspace.ui.filters[route] = {};
    }
    workspace.ui.filters[route][key] = value;
    persist();
  }

  function nextId(prefix) {
    workspace.meta.lastId += 1;
    return prefix + '-' + workspace.meta.lastId;
  }

  function collectionFor(type) {
    return typeMap[type];
  }

  function findById(collectionName, id) {
    return workspace[collectionName].find(function (item) { return item.id === id; }) || null;
  }

  function upsert(collectionName, record) {
    var index = workspace[collectionName].findIndex(function (item) { return item.id === record.id; });
    if (index > -1) {
      workspace[collectionName][index] = record;
    } else {
      workspace[collectionName].unshift(record);
    }
  }

  function removeByPredicate(collectionName, predicate) {
    workspace[collectionName] = workspace[collectionName].filter(function (item) {
      return !predicate(item);
    });
  }

  function cascadeDeleteProject(projectId) {
    var invoiceIds = workspace.invoices
      .filter(function (invoice) { return invoice.projectId === projectId; })
      .map(function (invoice) { return invoice.id; });
    removeByPredicate('tasks', function (task) { return task.projectId === projectId; });
    removeByPredicate('followUps', function (followup) {
      return followup.relatedType === 'project' && followup.relatedId === projectId;
    });
    removeByPredicate('payments', function (payment) {
      return invoiceIds.indexOf(payment.invoiceId) > -1;
    });
    removeByPredicate('invoices', function (invoice) { return invoice.projectId === projectId; });
  }

  function cascadeDeleteClient(clientId) {
    var projectIds = workspace.projects
      .filter(function (project) { return project.clientId === clientId; })
      .map(function (project) { return project.id; });
    projectIds.forEach(function (projectId) {
      cascadeDeleteProject(projectId);
    });
    removeByPredicate('projects', function (project) { return project.clientId === clientId; });
    removeByPredicate('tickets', function (ticket) { return ticket.clientId === clientId; });
    removeByPredicate('followUps', function (followup) {
      return followup.relatedType === 'client' && followup.relatedId === clientId;
    });
    removeByPredicate('payments', function (payment) { return payment.clientId === clientId; });
    removeByPredicate('invoices', function (invoice) { return invoice.clientId === clientId; });
  }

  function cascadeDeleteInvoice(invoiceId) {
    removeByPredicate('payments', function (payment) { return payment.invoiceId === invoiceId; });
  }

  function cascadeDeleteDeal(dealId) {
    removeByPredicate('followUps', function (followup) {
      return followup.relatedType === 'deal' && followup.relatedId === dealId;
    });
  }

  function removeRecord(type, id) {
    var collectionName = collectionFor(type);
    if (!collectionName) {
      return false;
    }
    if (type === 'client') {
      cascadeDeleteClient(id);
    }
    if (type === 'project') {
      cascadeDeleteProject(id);
    }
    if (type === 'invoice') {
      cascadeDeleteInvoice(id);
    }
    if (type === 'deal') {
      cascadeDeleteDeal(id);
    }
    workspace[collectionName] = workspace[collectionName].filter(function (item) {
      return item.id !== id;
    });
    if (type === 'payment') {
      syncAllInvoices();
    }
    logActivity(type, 'Record deleted', type.charAt(0).toUpperCase() + type.slice(1) + ' removed from workspace.', workspace.ui.route, id);
    persist();
    return true;
  }

  function logActivity(type, title, description, route, recordId) {
    workspace.activities.unshift({
      id: nextId('activity'),
      type: type,
      title: title,
      description: description,
      route: route,
      recordId: recordId || '',
      createdAt: nowIso()
    });
    workspace.activities = workspace.activities.slice(0, 60);
  }

  function getClientName(clientId) {
    var client = findById('clients', clientId);
    return client ? client.company : 'Unknown client';
  }

  function getProjectName(projectId) {
    var project = findById('projects', projectId);
    return project ? project.name : 'Unassigned project';
  }

  function syncInvoice(invoiceId) {
    var invoice = findById('invoices', invoiceId);
    if (!invoice) {
      return;
    }
    var paid = workspace.payments
      .filter(function (payment) { return payment.invoiceId === invoiceId && payment.status !== 'failed'; })
      .reduce(function (sum, payment) { return sum + Number(payment.amount || 0); }, 0);
    invoice.paidAmount = paid;
    if (paid >= Number(invoice.amount || 0)) {
      invoice.status = 'paid';
    } else if (invoice.dueDate < today()) {
      invoice.status = paid > 0 ? 'overdue' : 'overdue';
    } else if (paid > 0) {
      invoice.status = 'partial';
    } else if (invoice.status === 'paid') {
      invoice.status = 'sent';
    }
    upsert('invoices', invoice);
  }

  function syncAllInvoices() {
    workspace.invoices.forEach(function (invoice) {
      syncInvoice(invoice.id);
    });
  }

  function normalizePayload(type, payload, existingRecord) {
    var source = existingRecord ? deepClone(existingRecord) : { id: nextId(type) };
    Object.keys(payload).forEach(function (key) {
      source[key] = payload[key];
    });
    if (!source.createdAt) {
      source.createdAt = today();
    }
    if (type === 'invoice' && !source.number) {
      source.number = 'INV-' + String(workspace.meta.lastId).slice(-4);
    }
    if (type === 'invoice' && !source.status) {
      source.status = 'sent';
    }
    if (type === 'payment' && !source.status) {
      source.status = 'cleared';
    }
    if (type === 'task') {
      source.blocked = source.blocked === true || source.blocked === 'true';
    }
    if (type === 'project') {
      source.budget = Number(source.budget || 0);
      source.spent = Number(source.spent || 0);
      source.progress = Number(source.progress || 0);
    }
    if (type === 'lead' || type === 'deal' || type === 'invoice' || type === 'payment') {
      if (source.value != null) {
        source.value = Number(source.value || 0);
      }
      if (source.amount != null) {
        source.amount = Number(source.amount || 0);
      }
      if (source.paidAmount != null) {
        source.paidAmount = Number(source.paidAmount || 0);
      }
    }
    if (type === 'deal') {
      source.value = Number(source.value || 0);
      source.probability = Number(source.probability || 0);
    }
    if (type === 'lead') {
      source.value = Number(source.value || 0);
      source.score = Number(source.score || 0);
    }
    return source;
  }

  function saveEntity(type, payload, id) {
    var collectionName = collectionFor(type);
    if (!collectionName) {
      return null;
    }
    var existing = id ? findById(collectionName, id) : null;
    var record = normalizePayload(type, payload, existing);
    if (existing) {
      record.id = existing.id;
    }
    upsert(collectionName, record);
    if (type === 'payment' && record.invoiceId) {
      syncInvoice(record.invoiceId);
    }
    if (type === 'invoice') {
      syncInvoice(record.id);
    }
    var activityTitle = existing ? 'Record updated' : 'Record created';
    logActivity(type, activityTitle, (record.title || record.name || record.subject || record.number || record.company) + ' saved successfully.', workspace.ui.route, record.id);
    persist();
    return record;
  }

  function toggleField(type, id, field, value) {
    var collectionName = collectionFor(type);
    var record = findById(collectionName, id);
    if (!record) {
      return;
    }
    record[field] = value;
    if (type === 'task' && field === 'status') {
      record.blocked = value === 'blocked';
    }
    if (type === 'invoice' && field === 'status' && value === 'paid') {
      record.paidAmount = Number(record.amount || 0);
    }
    if (type === 'invoice' && field === 'status' && value !== 'paid' && Number(record.paidAmount || 0) >= Number(record.amount || 0)) {
      record.paidAmount = 0;
    }
    if (type === 'payment' && field === 'status' && record.invoiceId) {
      syncInvoice(record.invoiceId);
    }
    logActivity(type, 'Inline update', (record.title || record.name || record.subject || record.number || record.company) + ' changed ' + field + ' to ' + value + '.', workspace.ui.route, record.id);
    persist();
  }

  function convertLeadToDeal(leadId) {
    var lead = findById('leads', leadId);
    if (!lead || lead.status === 'converted') {
      return null;
    }
    var deal = {
      id: nextId('deal'),
      title: lead.company + ' Engagement',
      leadId: lead.id,
      company: lead.company,
      owner: lead.owner,
      value: Number(lead.value || 0),
      stage: 'qualified',
      closeDate: lead.nextFollowUp || today(),
      probability: Math.max(40, Number(lead.score || 0) - 10),
      notes: lead.notes || '',
      createdAt: today(),
      clientId: '',
      projectId: ''
    };
    workspace.deals.unshift(deal);
    lead.status = 'converted';
    logActivity('lead', 'Lead converted', lead.company + ' was converted into a live deal.', 'deals', deal.id);
    persist();
    return deal;
  }

  function convertDealToDelivery(dealId) {
    var deal = findById('deals', dealId);
    if (!deal) {
      return null;
    }
    if (deal.stage !== 'won' && !(deal.clientId && deal.projectId)) {
      return { error: 'Deal must be marked won before delivery can be created.' };
    }
    if (deal.clientId && deal.projectId) {
      return {
        client: findById('clients', deal.clientId),
        project: findById('projects', deal.projectId),
        existing: true
      };
    }
    var client = {
      id: nextId('client'),
      name: deal.owner + ' Sponsor',
      company: deal.company,
      email: 'operations@' + deal.company.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.com',
      phone: '+1 202 555 0100',
      status: 'active',
      segment: 'Strategic',
      owner: deal.owner,
      billingAddress: '',
      notes: deal.notes || '',
      createdAt: today()
    };
    var project = {
      id: nextId('project'),
      name: deal.title,
      clientId: client.id,
      dealId: deal.id,
      owner: deal.owner,
      status: 'planning',
      priority: deal.value > 15000 ? 'high' : 'medium',
      budget: Number(deal.value || 0),
      spent: 0,
      dueDate: deal.closeDate || today(),
      startDate: today(),
      progress: 12,
      notes: 'Created automatically from won deal.'
    };
    workspace.clients.unshift(client);
    workspace.projects.unshift(project);
    deal.stage = 'won';
    deal.probability = 100;
    deal.clientId = client.id;
    deal.projectId = project.id;
    workspace.tasks.unshift({
      id: nextId('task'),
      title: 'Launch project kickoff plan',
      projectId: project.id,
      owner: deal.owner,
      status: 'todo',
      priority: 'high',
      dueDate: today(),
      blocked: false,
      notes: 'Created from won deal conversion.',
      createdAt: today()
    });
    workspace.followUps.unshift({
      id: nextId('followup'),
      relatedType: 'client',
      relatedId: client.id,
      title: 'Welcome client and confirm kickoff',
      owner: deal.owner,
      dueDate: today(),
      status: 'due',
      priority: 'high',
      notes: 'Auto-created from won deal.'
    });
    logActivity('deal', 'Deal converted to delivery', deal.title + ' created a client and project workspace.', 'projects', project.id);
    persist();
    return { client: client, project: project };
  }

  function addSnapshot(name) {
    var snapshot = {
      id: nextId('snapshot'),
      name: name || ('Snapshot ' + new Date().toLocaleString()),
      createdAt: nowIso(),
      data: deepClone(workspace)
    };
    workspace.snapshots.unshift(snapshot);
    workspace.snapshots = workspace.snapshots.slice(0, 12);
    logActivity('settings', 'Snapshot saved', snapshot.name + ' captured the current workspace.', 'settings', snapshot.id);
    persist();
    return snapshot;
  }

  function restoreSnapshot(snapshotId) {
    var snapshot = workspace.snapshots.find(function (item) { return item.id === snapshotId; });
    if (!snapshot) {
      return false;
    }
    var nextWorkspace = CorePilotStorage.normalizeWorkspace(snapshot.data);
    nextWorkspace.snapshots = workspace.snapshots;
    workspace = nextWorkspace;
    logActivity('settings', 'Snapshot restored', snapshot.name + ' was restored successfully.', 'settings', snapshot.id);
    persist();
    return true;
  }

  function deleteSnapshot(snapshotId) {
    var beforeLength = workspace.snapshots.length;
    workspace.snapshots = workspace.snapshots.filter(function (snapshot) {
      return snapshot.id !== snapshotId;
    });
    if (workspace.snapshots.length === beforeLength) {
      return false;
    }
    logActivity('settings', 'Snapshot deleted', 'A saved snapshot was removed from the workspace.', 'settings', snapshotId);
    persist();
    return true;
  }

  function resetWorkspace() {
    workspace = CorePilotSeed.createWorkspace();
    logActivity('settings', 'Workspace reset', 'CorePilot was reset back to the seeded demo state.', 'settings', '');
    persist();
  }

  function importWorkspace(nextWorkspace) {
    workspace = CorePilotStorage.normalizeWorkspace(nextWorkspace);
    logActivity('settings', 'Workspace imported', 'A validated JSON backup replaced the current workspace.', 'settings', '');
    persist();
  }

  return {
    init: init,
    get: get,
    persist: persist,
    setRoute: setRoute,
    setQuery: setQuery,
    setFilter: setFilter,
    saveEntity: saveEntity,
    removeRecord: removeRecord,
    toggleField: toggleField,
    convertLeadToDeal: convertLeadToDeal,
    convertDealToDelivery: convertDealToDelivery,
    addSnapshot: addSnapshot,
    restoreSnapshot: restoreSnapshot,
    deleteSnapshot: deleteSnapshot,
    resetWorkspace: resetWorkspace,
    importWorkspace: importWorkspace,
    findById: findById,
    getClientName: getClientName,
    getProjectName: getProjectName,
    collectionFor: collectionFor,
    today: today
  };
}());
