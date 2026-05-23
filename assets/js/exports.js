window.CorePilotExports = (function () {
  function downloadFile(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 0);
  }

  function exportCsv(rows, filename) {
    var csv = rows.map(function (row) {
      return row.map(function (cell) {
        return '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\n');
    downloadFile(filename, csv, 'text/csv;charset=utf-8');
  }

  function exportJson(data, filename) {
    downloadFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
  }

  function printHtml(title, contentHtml) {
    var popup = window.open('', '_blank', 'width=1100,height=800');
    if (!popup) {
      CorePilotUI.toast('Popup blocked. Please allow popups to print reports.', 'warning');
      return;
    }
    popup.document.write('<!doctype html><html><head><title>' + title + '</title><style>body{font-family:Segoe UI,Arial,sans-serif;padding:32px;color:#0f172a}h1{margin-bottom:20px}table{width:100%;border-collapse:collapse}th,td{padding:10px;border:1px solid #cbd5e1;text-align:left}th{background:#e2e8f0}.metric{display:inline-block;margin:0 24px 24px 0;padding:16px;border:1px solid #cbd5e1;border-radius:12px;min-width:180px}</style></head><body>' + contentHtml + '</body></html>');
    popup.document.close();
    popup.focus();
    popup.print();
  }

  return {
    exportCsv: exportCsv,
    exportJson: exportJson,
    printHtml: printHtml
  };
}());
