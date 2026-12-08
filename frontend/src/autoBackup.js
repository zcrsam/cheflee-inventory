const backupKey = 'lkg_autobackup_v1';

// Rolling local backup of every loaded store — latest changes always kept on-device.
export function persistBackup(data) {
  try {
    const stores = {};
    Object.entries(data).forEach(([k, p]) => {
      if (p && p.items) stores[k] = { items: p.items, cells: p.cells || {}, deliveries: p.deliveries || [] };
    });
    if (Object.keys(stores).length) {
      localStorage.setItem(backupKey, JSON.stringify({ savedAt: new Date().toISOString(), stores }));
    }
  } catch { /* storage full or unavailable — server data still safe */ }
}

export function readAutoBackup() {
  try {
    const b = JSON.parse(localStorage.getItem(backupKey) || 'null');
    return b && b.stores ? b : null;
  } catch { return null; }
}
