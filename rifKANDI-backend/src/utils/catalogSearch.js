'use strict';

// Keep the SQL and JavaScript (saved-search) normalizers driven by one map.
// These folds are orthographic, not a translation or fuzzy spell-check.
const folds = [
  ['àâäÀÂÄ', 'a'], ['çÇ', 'c'], ['éèêëÉÈÊË', 'e'], ['îïÎÏ', 'i'],
  ['ôöÔÖ', 'o'], ['ùûüÙÛÜ', 'u'], ['ÿŸ', 'y'],
  ['أإآٱ', 'ا'], ['ى', 'ي'],
  ["'’‘ʼ-–—", ' '],
  ['\u0300\u0301\u0302\u0308\u0327\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670\u0640', ''],
];
const entries = folds.flatMap(([from, to]) => [...from].map(character => [character, to]));
const characterMap = new Map(entries);
const MAX_TERMS = 10;
const literal = value => "'" + value.replaceAll("'", "''") + "'";

const normalizeSearchText = value => [...String(value ?? '')]
  .map(character => characterMap.get(character) ?? character)
  .join('').toLowerCase();

const searchTerms = value => [...new Set(normalizeSearchText(value).trim().split(/\s+/).filter(Boolean))].slice(0, MAX_TERMS);

function sqlNormalize(expression, dialect) {
  const base = `COALESCE(${expression}, '')`;
  if (dialect === 'postgres') {
    const mapped = entries.filter(([, to]) => to);
    const deleted = entries.filter(([, to]) => !to);
    return `LOWER(TRANSLATE(${base}, ${literal([...mapped, ...deleted].map(([from]) => from).join(''))}, ${literal(mapped.map(([, to]) => to).join(''))}))`;
  }
  return `LOWER(${entries.reduce((sql, [from, to]) => `REPLACE(${sql}, ${literal(from)}, ${literal(to)})`, base)})`;
}

const position = (expression, dialect) => `${dialect === 'postgres' ? 'STRPOS' : 'INSTR'}(${expression}, ?)`;

// Only hard-coded route expressions reach sqlNormalize; user terms remain
// bound SQL parameters. Position matching keeps % and _ literal.
function buildSearchFilter(expression, search, dialect) {
  const values = searchTerms(search);
  if (!values.length) return { sql: '1 = 0', values };
  return {
    sql: `EXISTS (SELECT 1 FROM (SELECT ${sqlNormalize(expression, dialect)} AS search_text) AS normalized_catalog
       WHERE ${values.map(() => `${position('normalized_catalog.search_text', dialect)} > 0`).join(' AND ')})`,
    values,
  };
}

function buildTitleRelevance(expression, search, dialect) {
  const phrase = searchTerms(search).join(' ');
  if (!phrase) return { sql: '', values: [] };
  const title = sqlNormalize(expression, dialect);
  return {
    sql: `CASE WHEN TRIM(${title}) = ? THEN 0 WHEN ${position(title, dialect)} > 0 THEN 1 ELSE 2 END, `,
    values: [phrase, phrase],
  };
}

const cityGroups = [
  ['Nador', 'الناظور', 'ناظور'], ['Driouch', 'Drioûch', 'الدريوش', 'دريوش'],
  ['Al Hoceima', 'El Hoceima', 'الحسيمة', 'حسيمة'],
  ['Tangier', 'Tanger', 'طنجة'], ['Casablanca', 'الدار البيضاء'],
  ['Fès', 'Fez', 'فاس'], ['Marrakech', 'Marrakesh', 'مراكش'],
  ['Rabat', 'الرباط', 'رباط'], ['Oujda', 'وجدة'], ['Midar', 'ميضار', 'ميدار'],
];
const cleanCity = value => normalizeSearchText(value).trim();
function cityVariants(city) {
  const key = cleanCity(city);
  const group = cityGroups.find(cities => cities.some(value => cleanCity(value) === key));
  return group ? [...new Set(group.map(cleanCity))] : [key];
}
function buildCityFilter(expression, city, dialect) {
  const values = cityVariants(city);
  return { sql: `TRIM(${sqlNormalize(expression, dialect)}) IN (${values.map(() => '?').join(', ')})`, values };
}
function matchesSearch(search, ...fields) {
  const terms = searchTerms(search);
  const haystack = normalizeSearchText(fields.join(' '));
  return terms.length > 0 && terms.every(term => haystack.includes(term));
}
const matchesCity = (wanted, actual) => cityVariants(wanted).includes(cleanCity(actual));

module.exports = { buildSearchFilter, buildTitleRelevance, buildCityFilter, matchesSearch, matchesCity, normalizeSearchText, sqlNormalize };
