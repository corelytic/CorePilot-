window.CorePilotRouter = (function () {
  var initialized = false;
  var currentRoute = 'command-center';
  var validRoutes = [
    'command-center', 'leads', 'deals', 'clients', 'projects', 'tasks', 'invoices', 'payments',
    'followups', 'tickets', 'timeline', 'insights', 'reports', 'settings'
  ];

  function normalizeRoute(hashValue) {
    var cleaned = String(hashValue || '').replace(/^#\/?/, '').trim();
    if (!cleaned) {
      return 'command-center';
    }
    return validRoutes.indexOf(cleaned) > -1 ? cleaned : 'command-center';
  }

  function handleRouteChange() {
    currentRoute = normalizeRoute(window.location.hash);
    CorePilotState.setRoute(currentRoute);
    CorePilotUI.render();
  }

  function init() {
    if (initialized) {
      return;
    }
    initialized = true;
    window.addEventListener('hashchange', handleRouteChange);
    if (!window.location.hash) {
      window.location.hash = '#/command-center';
      return;
    }
    handleRouteChange();
  }

  function go(route) {
    var normalized = normalizeRoute(route);
    window.location.hash = '#/' + normalized;
  }

  return {
    init: init,
    go: go,
    current: function () {
      return currentRoute;
    }
  };
}());
