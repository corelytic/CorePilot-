window.CorePilotInsights = (function () {
  function daysUntil(dateValue) {
    if (!dateValue) {
      return 999;
    }
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var target = new Date(dateValue + 'T00:00:00');
    var diff = target.getTime() - today.getTime();
    return Math.round(diff / 86400000);
  }

  function leadTemperature(lead) {
    var score = Number(lead.score || 0);
    var followupDelta = daysUntil(lead.nextFollowUp);
    var inactivity = Math.abs(daysUntil(lead.lastContact));
    var total = score + (followupDelta <= 0 ? 8 : 0) - Math.min(inactivity * 2, 18) + (Number(lead.value || 0) >= 15000 ? 8 : 0);
    return Math.max(0, Math.min(100, total));
  }

  function projectRisk(project, tasks) {
    var score = 10;
    var relevantTasks = tasks.filter(function (task) { return task.projectId === project.id; });
    var overdueTasks = relevantTasks.filter(function (task) { return task.status !== 'done' && daysUntil(task.dueDate) < 0; }).length;
    var blockedTasks = relevantTasks.filter(function (task) { return task.blocked || task.status === 'blocked'; }).length;
    if (daysUntil(project.dueDate) <= 3 && Number(project.progress || 0) < 80) {
      score += 28;
    }
    if (Number(project.budget || 0) > 0 && Number(project.spent || 0) / Number(project.budget || 1) > 0.85) {
      score += 20;
    }
    score += overdueTasks * 14;
    score += blockedTasks * 12;
    if (project.status === 'planning' && daysUntil(project.startDate) < -5) {
      score += 10;
    }
    return Math.max(0, Math.min(100, score));
  }

  function followUpUrgency(item) {
    var delta = daysUntil(item.dueDate);
    if (delta < 0) {
      return 92;
    }
    if (delta === 0) {
      return 82;
    }
    if (delta <= 2) {
      return 68;
    }
    return 42;
  }

  function calculate(workspace) {
    var overdueTasks = workspace.tasks.filter(function (task) {
      return task.status !== 'done' && daysUntil(task.dueDate) < 0;
    });
    var blockedTasks = workspace.tasks.filter(function (task) {
      return task.blocked || task.status === 'blocked';
    });
    var unpaidInvoices = workspace.invoices.filter(function (invoice) {
      return invoice.status !== 'paid';
    });
    var overdueInvoices = workspace.invoices.filter(function (invoice) {
      return invoice.status === 'overdue' || (invoice.status !== 'paid' && daysUntil(invoice.dueDate) < 0);
    });
    var followupsDue = workspace.followUps.filter(function (item) {
      return item.status !== 'done' && daysUntil(item.dueDate) <= 0;
    });
    var followupQueue = workspace.followUps.map(function (item) {
      return Object.assign({}, item, { urgency: followUpUrgency(item) });
    }).filter(function (item) {
      return item.status !== 'done';
    }).sort(function (a, b) {
      return b.urgency - a.urgency;
    });
    var hotLeads = workspace.leads.map(function (lead) {
      return Object.assign({}, lead, { temperature: leadTemperature(lead) });
    }).filter(function (lead) {
      return lead.status !== 'converted';
    }).sort(function (a, b) {
      return b.temperature - a.temperature;
    });
    var projectRisks = workspace.projects.map(function (project) {
      return Object.assign({}, project, { riskScore: projectRisk(project, workspace.tasks) });
    }).sort(function (a, b) {
      return b.riskScore - a.riskScore;
    });
    var totalRevenue = workspace.invoices.reduce(function (sum, invoice) { return sum + Number(invoice.amount || 0); }, 0);
    var paidRevenue = workspace.payments.filter(function (payment) { return payment.status !== 'failed'; }).reduce(function (sum, payment) { return sum + Number(payment.amount || 0); }, 0);
    var pipelineValue = workspace.deals.filter(function (deal) { return deal.stage !== 'lost' && deal.stage !== 'won'; }).reduce(function (sum, deal) { return sum + Number(deal.value || 0); }, 0);
    var healthBase = 100 - (overdueTasks.length * 6) - (overdueInvoices.length * 9) - (blockedTasks.length * 7) - (followupsDue.length * 4) - (projectRisks.filter(function (project) { return project.riskScore >= 60; }).length * 8);
    var healthScore = Math.max(12, Math.min(100, healthBase));
    var alerts = [];

    overdueInvoices.forEach(function (invoice) {
      alerts.push({
        severity: 'danger',
        route: 'invoices',
        recordId: invoice.id,
        title: 'Overdue invoice ' + invoice.number,
        reason: 'Outstanding amount is still unpaid after the due date.',
        impact: 'Cash collection is slipping and operational health is being dragged down.',
        nextAction: 'Review the invoice, log any received payment, or schedule a follow-up today.',
        actionLabel: 'Open invoice'
      });
    });
    blockedTasks.forEach(function (task) {
      alerts.push({
        severity: 'warning',
        route: 'tasks',
        recordId: task.id,
        title: 'Blocked task: ' + task.title,
        reason: 'A blocked task is slowing down delivery progress.',
        impact: 'Project delivery can slip if the owner does not resolve this dependency.',
        nextAction: 'Open the task, update the blocker, and assign the next unblock step.',
        actionLabel: 'Review task'
      });
    });
    hotLeads.slice(0, 3).forEach(function (lead) {
      if (lead.temperature >= 80) {
        alerts.push({
          severity: 'brand',
          route: 'leads',
          recordId: lead.id,
          title: 'Hot lead: ' + lead.company,
          reason: 'Lead score and timing suggest strong momentum right now.',
          impact: 'A timely follow-up could move this opportunity into an active commercial conversation.',
          nextAction: 'Review the lead context and convert it into a deal when the next step is confirmed.',
          actionLabel: 'Follow up'
        });
      }
    });
    projectRisks.slice(0, 3).forEach(function (project) {
      if (project.riskScore >= 60) {
        alerts.push({
          severity: 'danger',
          route: 'projects',
          recordId: project.id,
          title: 'At-risk project: ' + project.name,
          reason: 'Deadline pressure, blocked tasks, or budget burn require attention.',
          impact: 'This delivery could miss its target date or burn too much budget without intervention.',
          nextAction: 'Open the project, review open tasks, and protect the next milestone.',
          actionLabel: 'Open project'
        });
      }
    });
    followupQueue.slice(0, 3).forEach(function (item) {
      if (item.urgency >= 82) {
        alerts.push({
          severity: 'accent',
          route: 'followups',
          recordId: item.id,
          title: 'Follow-up due: ' + item.title,
          reason: 'A scheduled outreach is due now or overdue.',
          impact: 'Commercial and client momentum weakens when follow-ups are missed.',
          nextAction: 'Open the follow-up, complete it, or reschedule it with a clear owner.',
          actionLabel: 'Open follow-up'
        });
      }
    });

    var priorityQueue = alerts.map(function (alert, index) {
      var weightMap = { danger: 90, warning: 72, brand: 65, accent: 60 };
      return Object.assign({ orderWeight: (weightMap[alert.severity] || 55) - index }, alert);
    }).sort(function (a, b) {
      return b.orderWeight - a.orderWeight;
    });

    var suggestions = [
      {
        title: 'Collect overdue cash faster',
        detail: overdueInvoices.length ? 'Focus on overdue invoices first to improve cash flow and health score.' : 'No overdue invoices right now. Keep payment reminders scheduled.',
        reason: overdueInvoices.length ? 'Late receivables are the clearest financial risk in the workspace.' : 'Cash collection is stable, so keep billing discipline in place.',
        impact: overdueInvoices.length ? 'Resolving overdue invoices lifts both liquidity and operational health.' : 'Consistent reminders help keep invoices from turning overdue.',
        nextAction: overdueInvoices.length ? 'Open the oldest overdue invoice and log the next collection step.' : 'Review sent invoices and keep follow-ups planned before due dates.',
        route: 'invoices',
        recordId: overdueInvoices[0] ? overdueInvoices[0].id : ''
      },
      {
        title: 'Protect delivery timelines',
        detail: blockedTasks.length ? 'Resolve blocked tasks and update project owners with next steps.' : 'Project delivery is stable. Keep follow-up reminders active.',
        reason: blockedTasks.length ? 'Blocked work is the fastest way for project risk to increase.' : 'Current delivery risk is moderate, so the goal is to keep it that way.',
        impact: blockedTasks.length ? 'Removing blockers prevents deadline slips and team thrash.' : 'Active monitoring helps maintain predictable delivery.',
        nextAction: blockedTasks.length ? 'Open the highest-risk blocked task and set the unblock owner.' : 'Review the next due project milestone and confirm readiness.',
        route: blockedTasks.length ? 'tasks' : 'projects',
        recordId: blockedTasks[0] ? blockedTasks[0].id : (projectRisks[0] ? projectRisks[0].id : '')
      },
      {
        title: 'Push warm pipeline forward',
        detail: hotLeads.length ? 'Your hottest lead is ' + hotLeads[0].company + '. Move it to the next commercial step today.' : 'Lead volume is low. Add new opportunities or reactivate old leads.',
        reason: hotLeads.length ? 'A high-temperature lead is more likely to progress with fast follow-up.' : 'A thin lead queue limits future deal flow.',
        impact: hotLeads.length ? 'A timely touchpoint can convert warm interest into forecastable pipeline.' : 'Reactivating outreach restores future revenue options.',
        nextAction: hotLeads.length ? 'Open the hottest lead and either schedule outreach or convert it into a deal.' : 'Create a new lead or revisit recent inactive opportunities.',
        route: 'leads',
        recordId: hotLeads[0] ? hotLeads[0].id : ''
      }
    ];

    return {
      healthScore: healthScore,
      overdueTasks: overdueTasks,
      blockedTasks: blockedTasks,
      unpaidInvoices: unpaidInvoices,
      overdueInvoices: overdueInvoices,
      followupsDue: followupsDue,
      followupQueue: followupQueue,
      hotLeads: hotLeads,
      projectRisks: projectRisks,
      totalRevenue: totalRevenue,
      paidRevenue: paidRevenue,
      pipelineValue: pipelineValue,
      alerts: alerts,
      priorityQueue: priorityQueue,
      suggestions: suggestions
    };
  }

  return {
    calculate: calculate,
    daysUntil: daysUntil,
    leadTemperature: leadTemperature,
    projectRisk: projectRisk
  };
}());
