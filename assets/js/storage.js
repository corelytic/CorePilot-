window.CorePilotStorage = (function () {
  var STORAGE_KEY = 'corepilot.workspace.v1';

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeWorkspace(data) {
    var workspace = data || {};
    var normalized = {
      version: workspace.version || '1.0.0',
      settings: Object.assign({
        businessName: 'CorePilot Studio',
        currency: 'USD',
        theme: 'light',
        density: 'comfortable'
      }, workspace.settings || {}),
      meta: Object.assign({
        seededAt: new Date().toISOString(),
        lastSaved: new Date().toISOString(),
        lastId: 1000,
        onboardingDone: false
      }, workspace.meta || {}),
      ui: Object.assign({
        route: 'command-center',
        query: '',
        filters: {}
      }, workspace.ui || {}),
      leads: Array.isArray(workspace.leads) ? workspace.leads : [],
      deals: Array.isArray(workspace.deals) ? workspace.deals : [],
      clients: Array.isArray(workspace.clients) ? workspace.clients : [],
      projects: Array.isArray(workspace.projects) ? workspace.projects : [],
      tasks: Array.isArray(workspace.tasks) ? workspace.tasks : [],
      invoices: Array.isArray(workspace.invoices) ? workspace.invoices : [],
      payments: Array.isArray(workspace.payments) ? workspace.payments : [],
      followUps: Array.isArray(workspace.followUps) ? workspace.followUps : [],
      tickets: Array.isArray(workspace.tickets) ? workspace.tickets : [],
      activities: Array.isArray(workspace.activities) ? workspace.activities : [],
      snapshots: Array.isArray(workspace.snapshots) ? workspace.snapshots : []
    };
    return normalized;
  }

  function validateWorkspace(data) {
    if (!data || typeof data !== 'object') {
      return false;
    }
    var requiredArrays = ['leads', 'deals', 'clients', 'projects', 'tasks', 'invoices', 'payments', 'followUps', 'tickets', 'activities', 'snapshots'];
    for (var i = 0; i < requiredArrays.length; i += 1) {
      if (!Array.isArray(data[requiredArrays[i]])) {
        return false;
      }
    }
    return !!data.settings && !!data.meta && !!data.ui;
  }

  function loadWorkspace() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      var parsed = JSON.parse(raw);
      if (!validateWorkspace(parsed)) {
        return null;
      }
      return normalizeWorkspace(parsed);
    } catch (error) {
      return null;
    }
  }

  function saveWorkspace(workspace) {
    var normalized = normalizeWorkspace(workspace);
    normalized.meta.lastSaved = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function clearWorkspace() {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  function parseImport(text) {
    var parsed = JSON.parse(text);
    if (!validateWorkspace(parsed)) {
      throw new Error('The selected file is not a valid CorePilot workspace export.');
    }
    return normalizeWorkspace(parsed);
  }

  return {
    deepClone: deepClone,
    normalizeWorkspace: normalizeWorkspace,
    validateWorkspace: validateWorkspace,
    loadWorkspace: loadWorkspace,
    saveWorkspace: saveWorkspace,
    clearWorkspace: clearWorkspace,
    parseImport: parseImport
  };
}());
