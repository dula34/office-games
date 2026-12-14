export type TokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'comment' | 'type';

export interface CodeToken {
  kind: TokenKind;
  text: string;
}

const KEYWORDS: Record<string, Set<string>> = {
  js: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default',
    'delete', 'else', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function',
    'if', 'import', 'in', 'instanceof', 'let', 'new', 'null', 'of', 'return', 'switch',
    'this', 'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while',
  ]),
  ts: new Set([
    'any', 'as', 'async', 'await', 'boolean', 'break', 'case', 'catch', 'class', 'const',
    'continue', 'default', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for',
    'from', 'function', 'if', 'implements', 'import', 'in', 'interface', 'keyof', 'let',
    'never', 'new', 'null', 'number', 'of', 'private', 'public', 'readonly', 'return',
    'string', 'switch', 'this', 'throw', 'true', 'try', 'type', 'typeof', 'undefined',
    'unknown', 'var', 'void', 'while',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
    'elif', 'else', 'except', 'False', 'finally', 'for', 'from', 'global', 'if', 'import',
    'in', 'is', 'lambda', 'None', 'not', 'or', 'pass', 'raise', 'return', 'True', 'try',
    'while', 'with', 'yield',
  ]),
  java: new Set([
    'abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'continue',
    'default', 'do', 'double', 'else', 'enum', 'extends', 'false', 'final', 'finally',
    'float', 'for', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long',
    'new', 'null', 'package', 'private', 'protected', 'public', 'return', 'short', 'static',
    'super', 'switch', 'this', 'throw', 'throws', 'true', 'try', 'var', 'void', 'while',
  ]),
  csharp: new Set([
    'abstract', 'as', 'async', 'await', 'bool', 'break', 'case', 'catch', 'char', 'class',
    'const', 'continue', 'decimal', 'default', 'do', 'double', 'else', 'enum', 'false',
    'finally', 'float', 'for', 'foreach', 'if', 'in', 'int', 'interface', 'is', 'long',
    'namespace', 'new', 'null', 'object', 'override', 'private', 'protected', 'public',
    'readonly', 'record', 'return', 'static', 'string', 'struct', 'switch', 'this', 'throw',
    'true', 'try', 'using', 'var', 'virtual', 'void', 'while',
  ]),
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else',
    'enum', 'extern', 'float', 'for', 'goto', 'if', 'int', 'long', 'NULL', 'return', 'short',
    'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
    'volatile', 'while',
  ]),
  sql: new Set([
    'ALL', 'ALTER', 'AND', 'AS', 'ASC', 'BETWEEN', 'BY', 'CASE', 'COUNT', 'CREATE', 'DELETE',
    'DESC', 'DISTINCT', 'DROP', 'ELSE', 'END', 'EXISTS', 'FROM', 'FULL', 'GROUP', 'HAVING',
    'IN', 'INNER', 'INSERT', 'INTO', 'IS', 'JOIN', 'LEFT', 'LIKE', 'LIMIT', 'NOT', 'NULL',
    'ON', 'OR', 'ORDER', 'OUTER', 'RIGHT', 'SELECT', 'SET', 'SUM', 'TABLE', 'THEN', 'UNION',
    'UPDATE', 'VALUES', 'WHEN', 'WHERE',
  ]),
  css: new Set([
    'auto', 'block', 'border-box', 'center', 'flex', 'grid', 'important', 'inherit', 'inline',
    'none', 'relative', 'absolute', 'fixed', 'sticky', 'static', 'solid', 'white', 'red', 'blue',
  ]),
  json: new Set(['true', 'false', 'null']),
  bash: new Set([
    'case', 'do', 'done', 'echo', 'elif', 'else', 'esac', 'export', 'false', 'fi', 'for',
    'function', 'git', 'chmod', 'if', 'in', 'local', 'ls', 'return', 'then', 'true', 'wc', 'while',
  ]),
};

function normalizeLang(language?: string): string {
  const key = (language ?? '').toLowerCase();
  if (key === 'javascript') return 'js';
  if (key === 'typescript') return 'ts';
  if (key === 'py') return 'python';
  if (key === 'cs') return 'csharp';
  return key;
}

/** Splits source code into lightweight syntax tokens whose texts always concatenate back identically. */
export function tokenizeCode(code: string, language?: string): CodeToken[] {
  const lang = normalizeLang(language);
  const words = KEYWORDS[lang];
  if (!code || !words) return code ? [{ kind: 'plain', text: code }] : [];

  const tokens: CodeToken[] = [];
  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) prev.text += text;
    else tokens.push({ kind, text });
  };

  let i = 0;
  while (i < code.length) {
    const ch = code[i] as string;
    const next = code[i + 1] ?? '';

    // Comments
    if ((lang === 'python' || lang === 'bash') && ch === '#') {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push('comment', slice);
      i += slice.length;
      continue;
    }
    if (lang === 'sql' && ch === '-' && next === '-') {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push('comment', slice);
      i += slice.length;
      continue;
    }
    if (ch === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push('comment', slice);
      i += slice.length;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      push('comment', slice);
      i += slice.length;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < code.length && code[j] !== ch) {
        if (code[j] === '\\' && j + 1 < code.length) j += 2;
        else j += 1;
      }
      if (j < code.length) j += 1;
      push('string', code.slice(i, j));
      i = j;
      continue;
    }

    // CSS hex colors and units / numbers
    if (lang === 'css' && ch === '#' && /[0-9a-fA-F]/.test(next)) {
      let j = i + 1;
      while (j < code.length && /[0-9a-fA-F]/.test(code[j] as string)) j += 1;
      push('number', code.slice(i, j));
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[0-9._xXa-fA-F]/.test(code[j] as string)) j += 1;
      if (lang === 'css') {
        while (j < code.length && /[a-zA-Z%]/.test(code[j] as string)) j += 1;
      }
      push('number', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / types
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (
        j < code.length &&
        (lang === 'css' ? /[a-zA-Z0-9_-]/.test(code[j] as string) : /[a-zA-Z0-9_$]/.test(code[j] as string))
      ) {
        j += 1;
      }
      const word = code.slice(i, j);
      const lookup = lang === 'sql' ? word.toUpperCase() : word;
      if (words.has(lookup)) {
        push('keyword', word);
      } else if (
        lang !== 'sql' &&
        lang !== 'css' &&
        lang !== 'bash' &&
        lang !== 'json' &&
        /^[A-Z][a-zA-Z0-9_]*$/.test(word)
      ) {
        push('type', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    push('plain', ch);
    i += 1;
  }

  return tokens;
}
