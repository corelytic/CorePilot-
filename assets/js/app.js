(function () {
  var workspace = CorePilotStorage.loadWorkspace();
  if (!workspace) {
    workspace = CorePilotSeed.createWorkspace();
  }
  CorePilotState.init(workspace);
  CorePilotUI.init();
  CorePilotRouter.init();
  CorePilotState.persist({ silent: true });
}());
