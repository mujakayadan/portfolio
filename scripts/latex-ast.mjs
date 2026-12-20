const COMMAND_ARITY = new Map([
  ["author", 1],
  ["bibliography", 1],
  ["bibliographystyle", 1],
  ["caption", 1],
  ["cite", 1],
  ["citep", 1],
  ["citet", 1],
  ["cline", 1],
  ["cmidrule", 1],
  ["date", 1],
  ["emph", 1],
  ["eqref", 1],
  ["href", 2],
  ["hspace", 1],
  ["includegraphics", 1],
  ["input", 1],
  ["label", 1],
  ["multicolumn", 3],
  ["newcommand", 2],
  ["paragraph", 1],
  ["ref", 1],
  ["renewcommand", 2],
  ["section", 1],
  ["setlength", 2],
  ["subparagraph", 1],
  ["subsection", 1],
  ["subsubsection", 1],
  ["text", 1],
  ["textbf", 1],
  ["textit", 1],
  ["texorpdfstring", 2],
  ["textsc", 1],
  ["texttt", 1],
  ["thanks", 1],
  ["title", 1],
  ["url", 1],
  ["vspace", 1],
]);

const ENV_ARITY = new Map([
  ["tabular", 1],
  ["tabular*", 2],
  ["tabularx", 2],
]);

const RAW_ENVS = new Set([
  "align",
  "align*",
  "equation",
  "equation*",
  "forest",
  "gather",
  "gather*",
  "multline",
  "multline*",
  "verbatim",
]);

const ACCENT_SYMBOLS = new Set(["'", "`", "^", '"', "~", "=", "."]);
const ACCENT_LETTERS = new Set(["H", "c", "r", "u", "v"]);

export function findMatchingDelimiter(str, openIdx, openCh, closeCh) {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === "\\" && i + 1 < str.length) {
      i++;
      continue;
    }
    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function skipHorizontalSpace(str, idx) {
  let i = idx;
  while (i < str.length && (str[i] === " " || str[i] === "\t")) i++;
  return i;
}

function readOptionalArgs(str, idx) {
  const optArgs = [];
  let cursor = idx;
  while (true) {
    const next = skipHorizontalSpace(str, cursor);
    if (str[next] !== "[") break;
    const close = findMatchingDelimiter(str, next, "[", "]");
    if (close === -1) break;
    const raw = str.slice(next + 1, close);
    optArgs.push({ raw, children: parseLatex(raw) });
    cursor = close + 1;
  }
  return { optArgs, cursor };
}

function readRequiredArgs(str, idx, count) {
  const args = [];
  let cursor = idx;
  for (let n = 0; n < count; n++) {
    const next = skipHorizontalSpace(str, cursor);
    if (str[next] !== "{") break;
    const close = findMatchingDelimiter(str, next, "{", "}");
    if (close === -1) break;
    const raw = str.slice(next + 1, close);
    args.push({ raw, children: parseLatex(raw) });
    cursor = close + 1;
  }
  return { args, cursor };
}

function findMatchingEndEnv(str, startIdx, envName) {
  const beginToken = `\\begin{${envName}}`;
  const endToken = `\\end{${envName}}`;
  let depth = 1;
  let i = startIdx;
  while (i < str.length) {
    const nextBegin = str.indexOf(beginToken, i);
    const nextEnd = str.indexOf(endToken, i);
    if (nextEnd === -1) return -1;
    if (nextBegin !== -1 && nextBegin < nextEnd) {
      depth++;
      i = nextBegin + beginToken.length;
    } else {
      depth--;
      if (depth === 0) return nextEnd;
      i = nextEnd + endToken.length;
    }
  }
  return -1;
}

export function parseLatex(str) {
  const nodes = [];
  let textBuf = "";
  let i = 0;

  const flushText = () => {
    if (textBuf.length > 0) {
      nodes.push({ type: "text", value: textBuf });
      textBuf = "";
    }
  };

  while (i < str.length) {
    const ch = str[i];

    // Escaped newline or comment
    if (ch === "%") {
      while (i < str.length && str[i] !== "\n") i++;
      continue;
    }

    // Display math $$ ... $$
    if (ch === "$" && str[i + 1] === "$") {
      flushText();
      let close = i + 2;
      while (close < str.length) {
        if (str[close] === "\\" && close + 1 < str.length) {
          close += 2;
          continue;
        }
        if (str[close] === "$" && str[close + 1] === "$") break;
        close++;
      }
      if (close < str.length) {
        nodes.push({ type: "math", display: true, raw: str.slice(i + 2, close) });
        i = close + 2;
        continue;
      }
    }

    // Inline math $ ... $
    if (ch === "$") {
      let close = i + 1;
      while (close < str.length && str[close] !== "\n") {
        if (str[close] === "\\" && close + 1 < str.length) {
          close += 2;
          continue;
        }
        if (str[close] === "$") break;
        close++;
      }
      if (close < str.length && str[close] === "$") {
        flushText();
        nodes.push({ type: "math", display: false, raw: str.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    // Brace group {...}
    if (ch === "{") {
      const close = findMatchingDelimiter(str, i, "{", "}");
      if (close !== -1) {
        flushText();
        const raw = str.slice(i + 1, close);
        nodes.push({ type: "group", raw, children: parseLatex(raw) });
        i = close + 1;
        continue;
      }
    }

    // Commands & environments starting with backslash
    if (ch === "\\") {
      const next = str[i + 1];
      if (next === undefined) {
        textBuf += ch;
        i++;
        continue;
      }

      // Line break \\ or \\[dim]
      if (next === "\\") {
        flushText();
        let cursor = i + 2;
        if (str[cursor] === "[") {
          const close = findMatchingDelimiter(str, cursor, "[", "]");
          if (close !== -1) cursor = close + 1;
        }
        nodes.push({ type: "linebreak", raw: str.slice(i, cursor) });
        i = cursor;
        continue;
      }

      // Display math \[ ... \] or inline \( ... \)
      if (next === "[" || next === "(") {
        const closeToken = next === "[" ? "\\]" : "\\)";
        const close = str.indexOf(closeToken, i + 2);
        if (close !== -1) {
          flushText();
          nodes.push({ type: "math", display: next === "[", raw: str.slice(i + 2, close) });
          i = close + 2;
          continue;
        }
      }

      // Symbol accents like \'e or \'{e}
      if (ACCENT_SYMBOLS.has(next)) {
        const cursor = i + 2;
        if (str[cursor] === "{") {
          const close = findMatchingDelimiter(str, cursor, "{", "}");
          if (close !== -1) {
            flushText();
            nodes.push({ type: "accent", accent: next, char: str.slice(cursor + 1, close) });
            i = close + 1;
            continue;
          }
        } else if (/[A-Za-z]/.test(str[cursor] ?? "")) {
          flushText();
          nodes.push({ type: "accent", accent: next, char: str[cursor] });
          i = cursor + 1;
          continue;
        }
      }

      // Escaped punctuation: \%, \$, \&, \_, \#, \{, \}, \, \; \! \space
      if (!/[A-Za-z@]/.test(next)) {
        flushText();
        nodes.push({ type: "escape", char: next });
        i += 2;
        continue;
      }

      // Named command \[A-Za-z@]+
      let endName = i + 1;
      while (endName < str.length && /[A-Za-z@]/.test(str[endName])) endName++;
      const name = str.slice(i + 1, endName);

      // Letter accent like \v{r}, \c{c}
      if (ACCENT_LETTERS.has(name) && str[endName] === "{") {
        const close = findMatchingDelimiter(str, endName, "{", "}");
        if (close !== -1) {
          flushText();
          nodes.push({ type: "accent", accent: name, char: str.slice(endName + 1, close) });
          i = close + 1;
          continue;
        }
      }

      // Environment \begin{name} ... \end{name}
      if (name === "begin" && str[endName] === "{") {
        const envClose = findMatchingDelimiter(str, endName, "{", "}");
        if (envClose !== -1) {
          const envName = str.slice(endName + 1, envClose).trim();
          let cursor = envClose + 1;

          const firstOpts = readOptionalArgs(str, cursor);
          cursor = firstOpts.cursor;

          const reqCount = ENV_ARITY.get(envName) ?? 0;
          const reqArgs = readRequiredArgs(str, cursor, reqCount);
          cursor = reqArgs.cursor;

          const secondOpts = readOptionalArgs(str, cursor);
          cursor = secondOpts.cursor;

          const endIdx = findMatchingEndEnv(str, cursor, envName);
          if (endIdx !== -1) {
            flushText();
            const rawBody = str.slice(cursor, endIdx);
            const children = RAW_ENVS.has(envName) ? [] : parseLatex(rawBody);
            nodes.push({
              type: "environment",
              name: envName,
              optArgs: [...firstOpts.optArgs, ...secondOpts.optArgs],
              args: reqArgs.args,
              rawBody,
              children,
            });
            i = endIdx + `\\end{${envName}}`.length;
            continue;
          }
        }
      }

      let cursor = endName;
      let star = false;
      if (str[cursor] === "*") {
        star = true;
        cursor++;
      }

      // Optional [...] before required args (e.g. \cmidrule(lr){3-5} or \includegraphics[width=...]{...} or \twocolumn[...])
      const optArgs = [];
      if (name === "cmidrule" && str[cursor] === "(") {
        const parenClose = findMatchingDelimiter(str, cursor, "(", ")");
        if (parenClose !== -1) cursor = parenClose + 1;
      }
      const hasKnownArity = COMMAND_ARITY.has(name);
      if (hasKnownArity || name === "twocolumn") {
        const opts = readOptionalArgs(str, cursor);
        optArgs.push(...opts.optArgs);
        cursor = opts.cursor;
      }

      const arity = COMMAND_ARITY.get(name) ?? 0;
      const req = readRequiredArgs(str, cursor, arity);
      cursor = req.cursor;

      flushText();
      nodes.push({
        type: "command",
        name,
        star,
        optArgs,
        args: req.args,
        raw: str.slice(i, cursor),
      });
      i = cursor;
      continue;
    }

    textBuf += ch;
    i++;
  }

  flushText();
  return nodes;
}
