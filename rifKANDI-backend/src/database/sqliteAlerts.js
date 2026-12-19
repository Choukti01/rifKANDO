const ddl = `CREATE TABLE IF NOT EXISTS alert_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id,kind,target)
);
CREATE INDEX IF NOT EXISTS alert_rules_by_kind ON alert_rules(kind,user_id);
CREATE TABLE IF NOT EXISTS alert_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  old_price NUMERIC(14,2),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS alert_favorites ON favorites(item_type,item_id,user_id);
CREATE INDEX IF NOT EXISTS alert_notifications ON notifications(user_id,kind,created_at);
`;
function installAlerts(db, done) {
  const statements = [ddl];
  function trigger(table, action, when, reason) {
    statements.push(`CREATE TRIGGER IF NOT EXISTS alert_${table}_${reason}_${action.toLowerCase()}
      AFTER ${action} ON ${table} WHEN ${when}
      BEGIN INSERT INTO alert_events(entity,item_id,reason,old_price)
        VALUES('${table}',NEW.id,'${reason}',${reason==='price'?'OLD.price':'NULL'}); END;`);
  }
  for (const table of ['products','services','courses']) {
    trigger(table,'INSERT',"NEW.status='published'",'published');
    trigger(table,'UPDATE',"NEW.status='published' AND OLD.status IS NOT 'published'",'published');
    trigger(table,'UPDATE',"NEW.status='published' AND OLD.status='published' AND NEW.price<OLD.price",'price');
  }
  trigger('products','UPDATE',"NEW.status='published' AND OLD.status='published' AND OLD.stock<=0 AND NEW.stock>0",'stock');
  trigger('findit_requests','INSERT',"NEW.status='active'",'published');
  db.exec(statements.join('\n'),done);
}
module.exports = installAlerts;
