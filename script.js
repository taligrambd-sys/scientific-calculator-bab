(function () {
  "use strict";

  const exprEl = document.getElementById("expression");
  const resEl = document.getElementById("result");
  const indicators = {
    shift: document.getElementById("ind-shift"),
    alpha: document.getElementById("ind-alpha"),
    deg: document.getElementById("ind-deg"),
    rad: document.getElementById("ind-rad"),
    gra: document.getElementById("ind-gra"),
    m: document.getElementById("ind-m"),
    s: document.getElementById("ind-s"),
    a: document.getElementById("ind-a")
  };

  const state = {
    expr: "",
    result: "0",
    angle: "DEG",
    shift: false,
    alpha: false,
    memory: 0,
    ans: 0,
    history: [],
    histIndex: -1,
    justEvaluated: false,
    error: false
  };

  const KEY_MAP = {
    "0": "0", "1": "1", "2": "2", "3": "3", "4": "4",
    "5": "5", "6": "6", "7": "7", "8": "8", "9": "9",
    ".": ".", "+": "+", "-": "-", "*": "*", "/": "/",
    "(": "(", ")": ")", "^": "^", "Enter": "=", "=": "=",
    "Backspace": "del", "Escape": "ac", "p": "pi", "s": "sin", "c": "cos", "t": "tan", "l": "log", "n": "ln", "q": "sqrt"
  };

  function toRad(x) {
    if (state.angle === "DEG") return x * Math.PI / 180;
    if (state.angle === "GRA") return x * Math.PI / 200;
    return x;
  }
  function fromRad(x) {
    if (state.angle === "DEG") return x * 180 / Math.PI;
    if (state.angle === "GRA") return x * 200 / Math.PI;
    return x;
  }

  function formatNumber(n) {
    if (!isFinite(n)) return "Math ERROR";
    if (Number.isNaN(n)) return "Math ERROR";
    const abs = Math.abs(n);
    if (abs !== 0 && (abs >= 1e10 || abs < 1e-9)) {
      return n.toExponential(9).replace(/\.?0+e/, "e").replace("e+", "e");
    }
    let s = parseFloat(n.toPrecision(12)).toString();
    return s;
  }

  function prepareExpression(raw) {
    let s = raw
      .replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
      .replace(/π/g, "(" + Math.PI + ")")
      .replace(/√/g, "sqrt")
      .replace(/Ans/g, "(" + state.ans + ")")
      .replace(/M/g, "(" + state.memory + ")");

    s = s.replace(/(\d|\))\s*(sin|cos|tan|log|ln|sqrt|\()/g, "$1*$2");
    s = s.replace(/(\d|\))(\()/g, "$1*$2");
    return s;
  }

  function evaluate(raw) {
    let s = prepareExpression(raw);
    s = s.replace(/\bsin\(/g, "__sin(")
         .replace(/\bcos\(/g, "__cos(")
         .replace(/\btan\(/g, "__tan(")
         .replace(/\blog\(/g, "__log(")
         .replace(/\bln\(/g, "__ln(")
         .replace(/\bsqrt\(/g, "__sqrt(")
         .replace(/\bcbrt\(/g, "__cbrt(")
         .replace(/\^/g, "**");

    const env = {
      __sin: x => Math.sin(toRad(x)),
      __cos: x => Math.cos(toRad(x)),
      __tan: x => Math.tan(toRad(x)),
      __log: x => Math.log10(x),
      __ln: x => Math.log(x),
      __sqrt: x => Math.sqrt(x),
      __cbrt: x => Math.cbrt(x)
    };
    const names = Object.keys(env);
    const values = names.map(k => env[k]);
    if (/[^0-9+\-*/().\s_a-zA-Z]/.test(s)) throw new Error("Invalid");
    return new Function(...names, "return (" + s + ");")(...values);
  }

  function render() {
    exprEl.textContent = state.expr;
    resEl.textContent = state.result;
    indicators.shift.classList.toggle("on", state.shift);
    indicators.alpha.classList.toggle("on", state.alpha);
    indicators.deg.classList.toggle("active", state.angle === "DEG");
    indicators.rad.classList.toggle("active", state.angle === "RAD");
    indicators.gra.classList.toggle("active", state.angle === "GRA");
    indicators.m.classList.toggle("on", state.memory !== 0);
    indicators.s.classList.toggle("on", state.shift);
    indicators.a.classList.toggle("on", state.alpha);
    document.querySelectorAll('[data-action="shift"]').forEach(b => b.classList.toggle("active-mod", state.shift));
    document.querySelectorAll('[data-action="alpha"]').forEach(b => b.classList.toggle("active-mod", state.alpha));
  }

  function clearShiftAlpha() {
    state.shift = false;
    state.alpha = false;
  }

  function appendToken(tok) {
    if (state.error || state.justEvaluated) {
      if (/^[0-9.]$/.test(tok) || tok === "(" || /^(sin|cos|tan|log|ln|sqrt)$/.test(tok)) {
        state.expr = "";
      } else {
        state.expr = state.justEvaluated && !state.error ? String(state.result) : "";
      }
      state.error = false;
      state.justEvaluated = false;
    }
    state.expr += tok;
  }

  function doEquals() {
    if (state.expr === "") return;
    try {
      const v = evaluate(state.expr);
      if (typeof v !== "number" || !isFinite(v)) throw new Error("Math");
      state.ans = v;
      state.history.push({ expr: state.expr, result: v });
      if (state.history.length > 50) state.history.shift();
      state.histIndex = state.history.length;
      state.result = formatNumber(v);
      state.justEvaluated = true;
    } catch (e) {
      state.result = "Syntax ERROR";
      state.error = true;
    }
  }

  function applyUnaryFn(name) {
    if (state.justEvaluated && !state.error) {
      state.expr = String(state.ans);
      state.justEvaluated = false;
    }
    state.expr += name + "(";
  }

  function handleAction(action) {
    const act = action;

    if (act === "shift") { state.shift = !state.shift; state.alpha = false; render(); return; }
    if (act === "alpha") { state.alpha = !state.alpha; state.shift = false; render(); return; }

    if (act === "mode-deg") state.angle = "DEG";
    else if (act === "mode-rad") state.angle = "RAD";
    else if (act === "mode-gra") state.angle = "GRA";
    else if (act === "mode-toggle") {
      state.angle = state.angle === "DEG" ? "RAD" : state.angle === "RAD" ? "GRA" : "DEG";
    }

    if (act === "ac") {
      state.expr = ""; state.result = "0"; state.error = false; state.justEvaluated = false;
      clearShiftAlpha(); render(); return;
    }
    if (act === "del") {
      if (state.justEvaluated) { state.expr = ""; state.justEvaluated = false; }
      state.expr = state.expr.replace(/(sin|cos|tan|log|ln|sqrt|Ans|π)$/, "").slice(0, -1);
      if (state.expr === "" ) state.result = "0";
      state.shift = false; state.alpha = false; render(); return;
    }
    if (act === "hist-prev") {
      if (state.history.length) {
        state.histIndex = Math.max(0, state.histIndex - 1);
        state.expr = state.history[state.histIndex].expr;
        state.justEvaluated = false;
      }
      render(); return;
    }
    if (act === "hist-next") {
      if (state.history.length) {
        state.histIndex = Math.min(state.history.length, state.histIndex + 1);
        if (state.histIndex < state.history.length) {
          state.expr = state.history[state.histIndex].expr;
        } else { state.expr = ""; }
        state.justEvaluated = false;
      }
      render(); return;
    }

    if (act === "=") { doEquals(); clearShiftAlpha(); render(); return; }

    if (state.alpha) {
      const alphaMap = { "1": "A", "2": "B", "3": "C", "4": "D", "5": "E", "6": "F", "7": "X", "8": "Y", "9": "M" };
      if (alphaMap[act]) { appendToken(alphaMap[act]); clearShiftAlpha(); render(); return; }
    }

    let token = act;
    if (state.shift) {
      const shiftMap = {
        "sin": "sin⁻¹(", "cos": "cos⁻¹(", "tan": "tan⁻¹(",
        "log": "10^(", "ln": "e^(", "sqrt": "cbrt(", "square": "^3",
        "power": "root(", "lparen": "%", "rparen": "nPr", "pi": "e"
      };
      if (shiftMap[act]) token = shiftMap[act];
    }

    const unary = { sin: "sin", cos: "cos", tan: "tan", log: "log", ln: "ln", sqrt: "sqrt" };
    if (unary[token]) { applyUnaryFn(token); clearShiftAlpha(); render(); return; }

    if (token === "square") { appendToken("^2"); }
    else if (token === "^3") { appendToken("^3"); }
    else if (token === "power") { appendToken("^"); }
    else if (token === "lparen") { appendToken("("); }
    else if (token === "rparen") { appendToken(")"); }
    else if (token === "pi") { appendToken("π"); }
    else if (token === "ans") { appendToken("Ans"); }
    else if (/^[0-9.+\-*/()^]$/.test(token) || token === "%" || token === "e" || token === "e^(" || token === "10^(" || token === "root(" || token === "cbrt(" || token === "nPr" || token.indexOf("⁻¹") !== -1) {
      if (token === "e") appendToken("e");
      else if (token === "e^(") appendToken("e^(");
      else if (token === "10^(") appendToken("10^(");
      else if (token === "root(") appendToken("root(");
      else if (token === "cbrt(") appendToken("cbrt(");
      else if (token === "nPr") appendToken("nPr(");
      else if (token.indexOf("⁻¹") !== -1) appendToken(token);
      else appendToken(token);
    }

    if (state.expr.length) {
      try {
        const preview = evaluate(state.expr);
        if (typeof preview === "number" && isFinite(preview)) {
          state.result = formatNumber(preview);
        }
      } catch (_) { /* keep last result while typing */ }
    }

    clearShiftAlpha();
    render();
  }

  document.querySelectorAll("button[data-action]").forEach(btn => {
    btn.addEventListener("click", () => handleAction(btn.dataset.action));
  });

  document.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k in KEY_MAP) {
      e.preventDefault();
      handleAction(KEY_MAP[k]);
    }
  });

  render();
})();