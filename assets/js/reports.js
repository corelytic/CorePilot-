window.CorePilotReports = (function () {
  function money(amount) {
    var currency = CorePilotState.get().settings.currency || 'USD';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency, maximumFractionDigits: 0 }).format(Number(amount || 0));
  }

  function getCatalog(workspace, insights) {
    return [
      {
        id: 'revenue',
        title: 'Revenue Report',
        summary: 'Track invoiced, collected, and outstanding revenue.',
        focus: 'Use this report during billing reviews to see what has been billed, what has been collected, and which invoices still need action.',
        metrics: [
          ['Invoiced', money(insights.totalRevenue)],
          ['Collected', money(insights.paidRevenue)],
          ['Outstanding', money(insights.totalRevenue - insights.paidRevenue)]
        ],
        route: 'invoices',
        rows: [['Invoice', 'Client', 'Project', 'Due Date', 'Amount', 'Status']].concat(workspace.invoices.map(function (invoice) {
          return [invoice.number, CorePilotState.getClientName(invoice.clientId), CorePilotState.getProjectName(invoice.projectId), invoice.dueDate, money(invoice.amount), invoice.status];
        }))
      },
      {
        id: 'pipeline',
        title: 'Pipeline Report',
        summary: 'Review commercial momentum across active deals and lead volume.',
        focus: 'Use this report in weekly sales reviews to compare weighted pipeline strength against hot lead activity.',
        metrics: [
          ['Open Pipeline', money(insights.pipelineValue)],
          ['Active Deals', workspace.deals.filter(function (deal) { return deal.stage !== 'won' && deal.stage !== 'lost'; }).length],
          ['Hot Leads', insights.hotLeads.filter(function (lead) { return lead.temperature >= 80; }).length]
        ],
        route: 'deals',
        rows: [['Deal', 'Company', 'Owner', 'Stage', 'Value', 'Close Date']].concat(workspace.deals.map(function (deal) {
          return [deal.title, deal.company, deal.owner, deal.stage, money(deal.value), deal.closeDate];
        }))
      },
      {
        id: 'risk',
        title: 'Project Risk Report',
        summary: 'Surface projects that need intervention before they slip.',
        focus: 'Use this report in delivery standups to see where deadlines, blockers, or budget burn need management attention.',
        metrics: [
          ['At-Risk Projects', insights.projectRisks.filter(function (project) { return project.riskScore >= 60; }).length],
          ['Blocked Tasks', insights.blockedTasks.length],
          ['Overdue Tasks', insights.overdueTasks.length]
        ],
        route: 'projects',
        rows: [['Project', 'Owner', 'Due Date', 'Progress', 'Budget Burn', 'Risk Score']].concat(insights.projectRisks.map(function (project) {
          var burn = Number(project.budget || 0) ? Math.round((Number(project.spent || 0) / Number(project.budget || 1)) * 100) + '%' : '0%';
          return [project.name, project.owner, project.dueDate, project.progress + '%', burn, project.riskScore];
        }))
      },
      {
        id: 'productivity',
        title: 'Task Productivity Report',
        summary: 'Measure completion load, blockers, and upcoming work.',
        focus: 'Use this report during team check-ins to balance workload, remove blockers, and protect due dates.',
        metrics: [
          ['Open Tasks', workspace.tasks.filter(function (task) { return task.status !== 'done'; }).length],
          ['Done Tasks', workspace.tasks.filter(function (task) { return task.status === 'done'; }).length],
          ['Blocked Tasks', insights.blockedTasks.length]
        ],
        route: 'tasks',
        rows: [['Task', 'Project', 'Owner', 'Status', 'Priority', 'Due Date']].concat(workspace.tasks.map(function (task) {
          return [task.title, CorePilotState.getProjectName(task.projectId), task.owner, task.status, task.priority, task.dueDate];
        }))
      },
      {
        id: 'followups',
        title: 'Client Follow-up Report',
        summary: 'Keep account momentum high with timely follow-up actions.',
        focus: 'Use this report in daily outreach reviews to keep client and sales follow-ups from slipping.',
        metrics: [
          ['Due Today', insights.followupsDue.length],
          ['Planned', workspace.followUps.filter(function (item) { return item.status === 'planned'; }).length],
          ['Completed', workspace.followUps.filter(function (item) { return item.status === 'done'; }).length]
        ],
        route: 'followups',
        rows: [['Title', 'Related Type', 'Owner', 'Due Date', 'Priority', 'Status']].concat(workspace.followUps.map(function (item) {
          return [item.title, item.relatedType, item.owner, item.dueDate, item.priority, item.status];
        }))
      }
    ];
  }

  function printContent(report) {
    var metricsHtml = report.metrics.map(function (metric) {
      return '<div class="metric"><strong>' + metric[1] + '</strong><div>' + metric[0] + '</div></div>';
    }).join('');
    var rowsHtml = report.rows.map(function (row, index) {
      var tag = index === 0 ? 'th' : 'td';
      return '<tr>' + row.map(function (cell) { return '<' + tag + '>' + cell + '</' + tag + '>'; }).join('') + '</tr>';
    }).join('');
    return '<h1>' + report.title + '</h1><p>' + report.summary + '</p>' + metricsHtml + '<table>' + rowsHtml + '</table>';
  }

  return {
    getCatalog: getCatalog,
    printContent: printContent
  };
}());
