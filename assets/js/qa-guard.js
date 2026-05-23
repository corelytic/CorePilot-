window.CorePilotQAGuard = (function () {
  if (window.__corePilotQAGuard) {
    return window.__corePilotQAGuard;
  }
  var api = { errors: [] };
  window.addEventListener('error', function (event) {
    api.errors.push({
      message: event.message || 'Unknown error',
      source: event.filename || 'window',
      line: event.lineno || 0,
      createdAt: new Date().toISOString()
    });
  });
  window.addEventListener('unhandledrejection', function (event) {
    api.errors.push({
      message: event.reason && event.reason.message ? event.reason.message : String(event.reason),
      source: 'promise',
      line: 0,
      createdAt: new Date().toISOString()
    });
  });
  window.__corePilotQAGuard = api;
  return api;
}());
