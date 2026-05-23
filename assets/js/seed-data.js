window.CorePilotSeed = (function () {
  function isoDate(offset) {
    var date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return date.toISOString().slice(0, 10);
  }

  function isoDateTime(offsetDays, hour) {
    var date = new Date();
    date.setDate(date.getDate() + offsetDays);
    date.setHours(hour || 10, 15, 0, 0);
    return date.toISOString();
  }

  function createWorkspace() {
    return {
      version: '1.0.0',
      settings: {
        businessName: 'Northbridge Ops',
        currency: 'USD',
        theme: 'light',
        density: 'comfortable'
      },
      meta: {
        seededAt: new Date().toISOString(),
        lastSaved: new Date().toISOString(),
        lastId: 1310,
        onboardingDone: false
      },
      ui: {
        route: 'command-center',
        query: '',
        filters: {}
      },
      leads: [
        { id: 'lead-1201', name: 'Maya Chen', company: 'Harbor Retail Group', email: 'maya@harborretail.co', phone: '+1 202 555 0144', source: 'Referral', owner: 'Ava', value: 18000, status: 'qualified', lastContact: isoDate(-1), nextFollowUp: isoDate(0), notes: 'Needs rollout support for three stores.', createdAt: isoDate(-14), score: 88 },
        { id: 'lead-1202', name: 'Daniel Brooks', company: 'Summit Legal Partners', email: 'daniel@summitlegal.com', phone: '+1 202 555 0112', source: 'Website', owner: 'Nora', value: 9400, status: 'new', lastContact: isoDate(-5), nextFollowUp: isoDate(1), notes: 'Interested in weekly operations reporting.', createdAt: isoDate(-8), score: 63 },
        { id: 'lead-1203', name: 'Priya Patel', company: 'Atlas Wellness', email: 'priya@atlaswellness.io', phone: '+1 202 555 0197', source: 'Outbound', owner: 'Ava', value: 24000, status: 'proposal', lastContact: isoDate(-2), nextFollowUp: isoDate(-1), notes: 'Waiting on budget confirmation.', createdAt: isoDate(-18), score: 91 },
        { id: 'lead-1204', name: 'Leo Ramirez', company: 'Oakline Manufacturing', email: 'leo@oaklinemfg.com', phone: '+1 202 555 0163', source: 'Partner', owner: 'Omar', value: 31200, status: 'qualified', lastContact: isoDate(0), nextFollowUp: isoDate(2), notes: 'Requested plant operations scorecard and onboarding plan.', createdAt: isoDate(-11), score: 84 }
      ],
      deals: [
        { id: 'deal-2201', title: 'Harbor Multi-Store Rollout', leadId: 'lead-1201', company: 'Harbor Retail Group', owner: 'Ava', value: 18000, stage: 'proposal', closeDate: isoDate(5), probability: 72, notes: 'Scope shared. Pending contract review.', createdAt: isoDate(-10), clientId: '', projectId: '' },
        { id: 'deal-2202', title: 'Crescent Clinic Process Audit', leadId: '', company: 'Crescent Clinic', owner: 'Nora', value: 12800, stage: 'won', closeDate: isoDate(-6), probability: 100, notes: 'Won and moved into delivery.', createdAt: isoDate(-28), clientId: 'client-3201', projectId: 'project-4201' },
        { id: 'deal-2203', title: 'Atlas Wellness Operations Sprint', leadId: 'lead-1203', company: 'Atlas Wellness', owner: 'Ava', value: 24000, stage: 'negotiation', closeDate: isoDate(3), probability: 81, notes: 'Final budget review tomorrow with COO.', createdAt: isoDate(-7), clientId: '', projectId: '' },
        { id: 'deal-2204', title: 'Oakline Plant Handoff Program', leadId: 'lead-1204', company: 'Oakline Manufacturing', owner: 'Omar', value: 31200, stage: 'qualified', closeDate: isoDate(9), probability: 58, notes: 'Needs phased rollout plan before proposal.', createdAt: isoDate(-4), clientId: '', projectId: '' }
      ],
      clients: [
        { id: 'client-3201', name: 'Elena Torres', company: 'Crescent Clinic', email: 'elena@crescentclinic.org', phone: '+1 202 555 0108', status: 'active', segment: 'Healthcare', owner: 'Nora', billingAddress: '441 Riverfront Ave, Suite 300', notes: 'Primary sponsor for audit project.', createdAt: isoDate(-25) },
        { id: 'client-3202', name: 'Jon Mercer', company: 'Aster Logistics', email: 'jon@asterlogistics.com', phone: '+1 202 555 0155', status: 'active', segment: 'Operations', owner: 'Ava', billingAddress: '18 Mile Yard Road', notes: 'Monthly ops coaching retainer.', createdAt: isoDate(-40) },
        { id: 'client-3203', name: 'Rina Solis', company: 'BluePeak Interiors', email: 'rina@bluepeakinteriors.com', phone: '+1 202 555 0127', status: 'active', segment: 'Service Delivery', owner: 'Omar', billingAddress: '77 Meadow Court', notes: 'Q2 delivery reset engagement.', createdAt: isoDate(-19) }
      ],
      projects: [
        { id: 'project-4201', name: 'Clinic Intake Audit', clientId: 'client-3201', dealId: 'deal-2202', owner: 'Nora', status: 'active', priority: 'high', budget: 12800, spent: 9800, dueDate: isoDate(4), startDate: isoDate(-20), progress: 68, notes: 'Risk rising due to delayed stakeholder feedback.' },
        { id: 'project-4202', name: 'Aster Service Blueprint', clientId: 'client-3202', dealId: '', owner: 'Ava', status: 'planning', priority: 'medium', budget: 15600, spent: 4200, dueDate: isoDate(14), startDate: isoDate(-6), progress: 28, notes: 'Needs follow-up workshop scheduling.' },
        { id: 'project-4203', name: 'BluePeak Fulfillment Reset', clientId: 'client-3203', dealId: '', owner: 'Omar', status: 'active', priority: 'high', budget: 22100, spent: 14100, dueDate: isoDate(8), startDate: isoDate(-16), progress: 61, notes: 'Delivery is stable but invoicing for phase two is still pending.' }
      ],
      tasks: [
        { id: 'task-5201', title: 'Finalize intake bottleneck summary', projectId: 'project-4201', owner: 'Nora', status: 'in-progress', priority: 'high', dueDate: isoDate(0), blocked: false, notes: 'Draft is 80% complete.', createdAt: isoDate(-4) },
        { id: 'task-5202', title: 'Collect missing clinic shift data', projectId: 'project-4201', owner: 'Omar', status: 'blocked', priority: 'high', dueDate: isoDate(-1), blocked: true, notes: 'Client still missing two departments.', createdAt: isoDate(-6) },
        { id: 'task-5203', title: 'Prepare blueprint workshop agenda', projectId: 'project-4202', owner: 'Ava', status: 'todo', priority: 'medium', dueDate: isoDate(2), blocked: false, notes: 'Use the latest shipping handoff draft.', createdAt: isoDate(-2) },
        { id: 'task-5204', title: 'Confirm Aster workshop attendees', projectId: 'project-4202', owner: 'Ava', status: 'in-progress', priority: 'medium', dueDate: isoDate(1), blocked: false, notes: 'Need final attendee list before slide build.', createdAt: isoDate(-3) },
        { id: 'task-5205', title: 'Review BluePeak floor routing draft', projectId: 'project-4203', owner: 'Omar', status: 'in-progress', priority: 'high', dueDate: isoDate(1), blocked: false, notes: 'Ops director requested final routing pass before sign-off.', createdAt: isoDate(-5) },
        { id: 'task-5206', title: 'Log change requests from warehouse leads', projectId: 'project-4203', owner: 'Mina', status: 'todo', priority: 'medium', dueDate: isoDate(3), blocked: false, notes: 'Needed before phase two invoicing packet.', createdAt: isoDate(-2) }
      ],
      invoices: [
        { id: 'invoice-6201', clientId: 'client-3201', projectId: 'project-4201', number: 'INV-6201', issueDate: isoDate(-12), dueDate: isoDate(-2), amount: 6400, status: 'overdue', notes: 'Phase two billing milestone.', paidAmount: 2000 },
        { id: 'invoice-6202', clientId: 'client-3202', projectId: 'project-4202', number: 'INV-6202', issueDate: isoDate(-5), dueDate: isoDate(7), amount: 4200, status: 'sent', notes: 'Kickoff payment for blueprint work.', paidAmount: 0 },
        { id: 'invoice-6203', clientId: 'client-3203', projectId: 'project-4203', number: 'INV-6203', issueDate: isoDate(-8), dueDate: isoDate(2), amount: 7800, status: 'partial', notes: 'Phase two implementation billing.', paidAmount: 3200 }
      ],
      payments: [
        { id: 'payment-7201', invoiceId: 'invoice-6201', clientId: 'client-3201', amount: 2000, date: isoDate(-6), method: 'Bank Transfer', status: 'cleared', notes: 'Partial payment received.' },
        { id: 'payment-7202', invoiceId: 'invoice-6203', clientId: 'client-3203', amount: 3200, date: isoDate(-3), method: 'Card', status: 'cleared', notes: 'Client paid the first half immediately after review call.' }
      ],
      followUps: [
        { id: 'followup-8201', relatedType: 'lead', relatedId: 'lead-1203', title: 'Proposal budget check-in', owner: 'Ava', dueDate: isoDate(0), status: 'due', priority: 'high', notes: 'Call before 2 PM.' },
        { id: 'followup-8202', relatedType: 'client', relatedId: 'client-3202', title: 'Confirm workshop attendees', owner: 'Ava', dueDate: isoDate(1), status: 'planned', priority: 'medium', notes: 'Need final attendee count.' },
        { id: 'followup-8203', relatedType: 'invoice', relatedId: 'invoice-6201', title: 'Escalate overdue payment follow-up', owner: 'Nora', dueDate: isoDate(0), status: 'due', priority: 'high', notes: 'Send payment summary and request reply by end of day.' },
        { id: 'followup-8204', relatedType: 'client', relatedId: 'client-3203', title: 'Schedule BluePeak phase-two billing review', owner: 'Omar', dueDate: isoDate(2), status: 'planned', priority: 'medium', notes: 'Tie review call to warehouse routing sign-off.' }
      ],
      tickets: [
        { id: 'ticket-9201', clientId: 'client-3201', subject: 'Need revised workshop timeline', owner: 'Nora', status: 'open', priority: 'high', category: 'Delivery', lastReplyAt: isoDate(-1), notes: 'Client wants adjusted presentation slot.' },
        { id: 'ticket-9202', clientId: 'client-3202', subject: 'Invoice format request', owner: 'Ava', status: 'pending', priority: 'medium', category: 'Billing', lastReplyAt: isoDate(-3), notes: 'Asked for PO number on next invoice.' },
        { id: 'ticket-9203', clientId: 'client-3203', subject: 'Need revised warehouse cutover checklist', owner: 'Omar', status: 'open', priority: 'medium', category: 'Delivery', lastReplyAt: isoDate(0), notes: 'Operations manager flagged three late-stage packaging exceptions.' }
      ],
      activities: [
        { id: 'activity-101', type: 'deal', title: 'Crescent Clinic deal marked won', description: 'Delivery workspace created for Clinic Intake Audit.', route: 'deals', recordId: 'deal-2202', createdAt: isoDateTime(-6, 13) },
        { id: 'activity-102', type: 'invoice', title: 'Partial payment received', description: 'Invoice INV-6201 received a partial bank transfer.', route: 'payments', recordId: 'payment-7201', createdAt: isoDateTime(-5, 9) },
        { id: 'activity-103', type: 'task', title: 'Blocked task detected', description: 'Collect missing clinic shift data is blocking project progress.', route: 'tasks', recordId: 'task-5202', createdAt: isoDateTime(-1, 11) },
        { id: 'activity-104', type: 'followup', title: 'Budget follow-up scheduled', description: 'Proposal follow-up set for Atlas Wellness.', route: 'followups', recordId: 'followup-8201', createdAt: isoDateTime(-1, 15) },
        { id: 'activity-105', type: 'invoice', title: 'BluePeak invoice sent for phase two', description: 'Invoice INV-6203 was shared with the client and finance contact.', route: 'invoices', recordId: 'invoice-6203', createdAt: isoDateTime(-7, 12) },
        { id: 'activity-106', type: 'ticket', title: 'Warehouse cutover ticket opened', description: 'BluePeak raised a delivery clarification request tied to phase-two rollout.', route: 'tickets', recordId: 'ticket-9203', createdAt: isoDateTime(0, 10) },
        { id: 'activity-107', type: 'payment', title: 'BluePeak partial payment cleared', description: 'Card payment logged against INV-6203.', route: 'payments', recordId: 'payment-7202', createdAt: isoDateTime(-3, 14) }
      ],
      snapshots: []
    };
  }

  return {
    createWorkspace: createWorkspace
  };
}());
