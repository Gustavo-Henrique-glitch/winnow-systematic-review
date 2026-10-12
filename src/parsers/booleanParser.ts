/**
 * Boolean Query Parser using Shunting-Yard algorithm.
 * Supports: AND, OR, NOT, parentheses, and quoted phrases.
 * Precedence: NOT > AND > OR.
 * Does NOT use eval or new Function.
 */

export type BooleanToken =
  | { type: 'TERM'; value: string }
  | { type: 'AND' }
  | { type: 'OR' }
  | { type: 'NOT' }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' };

export type BooleanNode =
  | { type: 'TERM'; value: string }
  | { type: 'AND'; left: BooleanNode; right: BooleanNode }
  | { type: 'OR'; left: BooleanNode; right: BooleanNode }
  | { type: 'NOT'; child: BooleanNode };

export interface ParseResult {
  isValid: boolean;
  error?: string;
  ast?: BooleanNode | null;
}

/**
 * Normalizes text for case- and accent-insensitive matching.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Tokenizes a boolean query string.
 */
export function tokenizeQuery(query: string): { tokens: BooleanToken[]; error?: string } {
  const tokens: BooleanToken[] = [];
  let i = 0;
  const n = query.length;

  while (i < n) {
    const ch = query[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Parentheses
    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }

    // Quoted phrase
    if (ch === '"' || ch === "'") {
      const quoteChar = ch;
      let phrase = '';
      i++; // Skip opening quote
      let closed = false;
      while (i < n) {
        if (query[i] === quoteChar) {
          closed = true;
          i++; // Skip closing quote
          break;
        }
        phrase += query[i];
        i++;
      }
      if (!closed) {
        return { tokens: [], error: 'Aspas não fechadas na expressão' };
      }
      const trimmed = phrase.trim();
      if (trimmed) {
        tokens.push({ type: 'TERM', value: trimmed });
      }
      continue;
    }

    // Unquoted term or keyword (AND, OR, NOT)
    let term = '';
    while (i < n && !/\s/.test(query[i]) && query[i] !== '(' && query[i] !== ')' && query[i] !== '"' && query[i] !== "'") {
      term += query[i];
      i++;
    }

    const upper = term.toUpperCase();
    if (upper === 'AND') {
      tokens.push({ type: 'AND' });
    } else if (upper === 'OR') {
      tokens.push({ type: 'OR' });
    } else if (upper === 'NOT') {
      tokens.push({ type: 'NOT' });
    } else if (term.length > 0) {
      tokens.push({ type: 'TERM', value: term });
    }
  }

  return { tokens };
}

/**
 * Parses tokens into an Abstract Syntax Tree (AST) using Shunting-Yard.
 */
export function parseTokensToAst(tokens: BooleanToken[]): { ast: BooleanNode | null; error?: string } {
  if (tokens.length === 0) {
    return { ast: null };
  }

  const outputStack: BooleanNode[] = [];
  const operatorStack: BooleanToken[] = [];

  const precedence: Record<string, number> = {
    NOT: 3,
    AND: 2,
    OR: 1,
  };

  const applyOperator = (): string | undefined => {
    const op = operatorStack.pop();
    if (!op) return 'Operador inesperado';

    if (op.type === 'NOT') {
      if (outputStack.length < 1) {
        return 'Operador NOT precisa de um operando';
      }
      const child = outputStack.pop()!;
      outputStack.push({ type: 'NOT', child });
    } else if (op.type === 'AND' || op.type === 'OR') {
      if (outputStack.length < 2) {
        return `Operador ${op.type} precisa de dois operandos`;
      }
      const right = outputStack.pop()!;
      const left = outputStack.pop()!;
      outputStack.push({ type: op.type, left, right });
    }
    return undefined;
  };

  // Check for consecutive terms/operands without operator
  for (let j = 0; j < tokens.length; j++) {
    const curr = tokens[j];
    const prev = j > 0 ? tokens[j - 1] : null;

    if (
      prev &&
      (prev.type === 'TERM' || prev.type === 'RPAREN') &&
      (curr.type === 'TERM' || curr.type === 'LPAREN' || curr.type === 'NOT')
    ) {
      return { ast: null, error: 'Operador ausente entre termos (use AND ou OR explicitamente)' };
    }
  }

  for (const token of tokens) {
    if (token.type === 'TERM') {
      outputStack.push({ type: 'TERM', value: token.value });
    } else if (token.type === 'NOT') {
      // Unary prefix operator
      operatorStack.push(token);
    } else if (token.type === 'AND' || token.type === 'OR') {
      while (
        operatorStack.length > 0 &&
        operatorStack[operatorStack.length - 1].type !== 'LPAREN' &&
        precedence[operatorStack[operatorStack.length - 1].type] >= precedence[token.type]
      ) {
        const err = applyOperator();
        if (err) return { ast: null, error: err };
      }
      operatorStack.push(token);
    } else if (token.type === 'LPAREN') {
      operatorStack.push(token);
    } else if (token.type === 'RPAREN') {
      let foundMatchingLparen = false;
      while (operatorStack.length > 0) {
        const top = operatorStack[operatorStack.length - 1];
        if (top.type === 'LPAREN') {
          operatorStack.pop();
          foundMatchingLparen = true;
          break;
        }
        const err = applyOperator();
        if (err) return { ast: null, error: err };
      }
      if (!foundMatchingLparen) {
        return { ast: null, error: 'Parêntese de fechamento ")" sem par correspondente' };
      }
    }
  }

  while (operatorStack.length > 0) {
    const top = operatorStack[operatorStack.length - 1];
    if (top.type === 'LPAREN') {
      return { ast: null, error: 'Parêntese de abertura "(" não fechado' };
    }
    const err = applyOperator();
    if (err) return { ast: null, error: err };
  }

  if (outputStack.length !== 1) {
    return { ast: null, error: 'Expressão booleana malformada' };
  }

  return { ast: outputStack[0] };
}

/**
 * Parses a query string into a validated ParseResult.
 */
export function parseBooleanQuery(query: string): ParseResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { isValid: true, ast: null };
  }

  const { tokens, error: tokenError } = tokenizeQuery(trimmed);
  if (tokenError) {
    return { isValid: false, error: tokenError };
  }

  const { ast, error: parseError } = parseTokensToAst(tokens);
  if (parseError) {
    return { isValid: false, error: parseError };
  }

  return { isValid: true, ast };
}

/**
 * Evaluates an AST against target normalized text.
 */
export function evaluateAst(node: BooleanNode | null, targetNormalizedText: string): boolean {
  if (!node) return true;

  switch (node.type) {
    case 'TERM': {
      const normalizedTerm = normalizeSearchText(node.value);
      return targetNormalizedText.includes(normalizedTerm);
    }
    case 'AND':
      return evaluateAst(node.left, targetNormalizedText) && evaluateAst(node.right, targetNormalizedText);
    case 'OR':
      return evaluateAst(node.left, targetNormalizedText) || evaluateAst(node.right, targetNormalizedText);
    case 'NOT':
      return !evaluateAst(node.child, targetNormalizedText);
  }
}
