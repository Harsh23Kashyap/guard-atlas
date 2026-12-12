export function value(e, env) {
  switch (e.kind) {
    case "bool-literal":
      return e.literal;
    case "variable-reference":
      return env[e.qualified_name];
    case "negate-expr":
      return !value(e.subExpr, env);
    case "binary-expr": {
      const a = value(e.lhs, env),
        b = value(e.rhs, env);
      return e.operator === "&&"
        ? a && b
        : e.operator === "||"
          ? a || b
          : e.operator === "=="
            ? a === b
            : a !== b;
    }
    default:
      throw Error("Unsupported saved expression");
  }
}
export function formula(e) {
  switch (e.kind) {
    case "bool-literal":
      return String(e.literal);
    case "variable-reference":
      return e.qualified_name;
    case "negate-expr":
      return `¬(${formula(e.subExpr)})`;
    default:
      return `(${formula(e.lhs)} ${{ "&&": "∧", "||": "∨", "==": "=", "!=": "≠" }[e.operator]} ${formula(e.rhs)})`;
  }
}
export function inspect(c, state) {
  const hidden = c.all_names.filter((n) => !c.state_names.includes(n)).sort(),
    completions = [];
  for (let mask = 0; mask < 2 ** hidden.length; mask++) {
    const env = { ...state };
    hidden.forEach(
      (n, i) => (env[n] = Boolean(mask & (1 << (hidden.length - i - 1)))),
    );
    completions.push({
      env,
      original: value(c.expr, env),
      native: value(c.native_guard, env),
    });
  }
  return {
    completions,
    may: completions.some((r) => r.original),
    must: completions.every((r) => r.original),
    native_may: completions.some((r) => r.native),
    native_must: completions.every((r) => r.native),
  };
}
