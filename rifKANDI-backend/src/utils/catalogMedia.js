// Only paginated public lists use this helper. Identifiers are fixed here,
// never supplied by the HTTP query. Preserve each route's media projection.
const sources = {
  courses: ['course_media', 'course_id', '*'],
  services: ['service_media', 'service_id', 'id, media_type, media_url, display_order, is_primary'],
  findit: ['findit_request_media', 'request_id', 'media_url, display_order'],
};

function withCatalogMedia(db, kind, rows) {
  if (!rows.length) return Promise.resolve([]);
  const [table, owner, fields] = sources[kind];
  const ids = rows.map(row => row.id);
  const sql = `SELECT ${owner} AS parent_key, ${fields} FROM ${table}
    WHERE ${owner} IN (${ids.map(() => '?').join(',')})
    ORDER BY ${owner}, display_order, id`;
  return new Promise((resolve, reject) => {
    db.all(sql, ids, (error, media) => error ? reject(error) : resolve(media));
  }).then(media => {
    const groups = new Map(rows.map(row => [String(row.id), []]));
    for (const { parent_key, ...item } of media) {
      groups.get(String(parent_key)).push(item);
    }
    return rows.map(row => ({ ...row, media: groups.get(String(row.id)) }));
  });
}

module.exports = { withCatalogMedia };
