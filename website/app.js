import { formula, inspect } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
let index,
  mode = "released",
  current,
  state = {},
  request = 0,
  traceIndex = -1,
  timer,
  review;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const cache = new Map();
const assignment = (env) =>
  Object.keys(env).length
    ? Object.entries(env)
        .map(([n, v]) => `${n} = ${v}`)
        .join("; ")
    : "No Boolean variables to assign";
function stop(clear = true) {
  clearInterval(timer);
  timer = null;
  if (clear) traceIndex = -1;
  $("trace").textContent = motion.matches
    ? "Next completion"
    : "Trace the completions";
}
async function pack(name) {
  if (cache.has(name)) return cache.get(name);
  const response = await fetch(`packs/${name}.json`, { cache: "no-store" });
  if (!response.ok) throw Error(`Evidence HTTP ${response.status}`);
  const body = await response.arrayBuffer(),
    hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", body))]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
  if (hash !== index.packs[name]) throw Error("Evidence hash mismatch");
  const data = JSON.parse(new TextDecoder().decode(body));
  cache.set(name, data);
  return data;
}
function row(values) {
  const tr = document.createElement("tr");
  values.forEach((s, i) => {
    const td = document.createElement(i ? "td" : "th");
    if (!i) td.scope = "row";
    td.textContent = s;
    tr.append(td);
  });
  return tr;
}
function render() {
  if (!current) return;
  const r = (review = inspect(current, state));
  $("original").textContent = formula(current.expr);
  $("native").textContent = formula(current.native_guard);
  const hidden = current.all_names.filter(
    (n) => !current.state_names.includes(n),
  );
  $("scope").textContent =
    `Retained state variables: ${current.state_names.join(", ") || "none"}. Variables completed independently here: ${hidden.join(", ") || "none"}. Initial values are not constraints in this truth table.`;
  $("states").replaceChildren(
    ...current.state_names.map((n) => {
      const b = document.createElement("button");
      b.textContent = `${n}: ${state[n]}`;
      b.dataset.stateName = n;
      b.setAttribute("aria-pressed", String(state[n]));
      b.onclick = () => {
        if (!current) return;
        stop();
        state[n] = !state[n];
        render();
        [...$("states").children]
          .find((e) => e.dataset.stateName === n)
          .focus();
      };
      return b;
    }),
  );
  $("original-bounds").textContent =
    `MAY: ${r.may ? "yes" : "no"} · MUST: ${r.must ? "yes" : "no"}`;
  $("native-bounds").textContent =
    `MAY: ${r.native_may ? "yes" : "no"} · MUST: ${r.native_must ? "yes" : "no"}`;
  $("interpretation").textContent =
    r.may !== r.native_may
      ? "The projection changes possible truth for this finite Boolean case. This is a guard-level result, not a robot execution."
      : r.must !== r.native_must
        ? "Possible truth agrees. The guarantee differs: read the projected guard as a heuristic, not proof that the original condition is always true."
        : "The original and reduced bounds agree for this selected state.";
  const enable = r.completions.find((x) => x.original),
    disable = r.completions.find((x) => !x.original);
  $("enable").textContent = enable
    ? assignment(enable.env)
    : "None: the original guard is false under every completion.";
  $("disable").textContent = disable
    ? assignment(disable.env)
    : "None: the original guard is true under every completion.";
  $("rows").replaceChildren(
    ...r.completions.map((c, i) =>
      row([
        `Case ${i + 1}`,
        assignment(c.env),
        String(c.original),
        String(c.native),
      ]),
    ),
  );
  drawDiagram();
  $("source").textContent =
    mode === "released"
      ? `Released file: results/${current.file}, ${current.category}[${current.index}]. Evaluation pin 66825e189fd841b450c787c82423dc3add047fc1. No end-to-end inference was run here.`
      : `Authored tree ${current.id + 1} of 7,265. Generated stress input; not a naturally observed ROS guard.`;
}
function drawDiagram() {
  if (!current || !review) return;
  const shown = review.completions.slice(0, 8),
    svg = $("diagram"),
    width = Math.max(220, svg.parentElement.getBoundingClientRect().width);
  const originalX = Math.min(width * 0.54, width - 126),
    reducedX = Math.min(width * 0.8, width - 62);
  svg.setAttribute("viewBox", `0 0 ${width} ${60 + shown.length * 55}`);
  svg.replaceChildren();
  const el = (parent, tag, attributes, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes))
      node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  };
  el(
    svg,
    "title",
    { id: "diagram-title" },
    "Original and reduced truth for the numbered Boolean completions",
  );
  for (const [x, title] of [
    [8, "Completion"],
    [originalX, "Original"],
    [reducedX, "Reduced"],
  ])
    el(svg, "text", { x, y: 24 }, title);
  shown.forEach((c, i) => {
    const y = 60 + i * 55,
      group = el(svg, "g", {
        "data-completion": i,
        class: [
          traceIndex === i ? "trace-active" : "",
          c.original !== c.native ? "differs" : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
    el(group, "rect", {
      x: 1,
      y: y - 24,
      width: width - 2,
      height: 40,
      rx: 4,
      class: "row-highlight",
    });
    el(group, "text", { x: 8, y }, `Case ${i + 1}`);
    el(
      group,
      "text",
      { x: 70, y, class: "comparison-mark" },
      c.original === c.native ? "=" : "≠",
    );
    if (originalX > 110)
      el(group, "line", {
        x1: 92,
        x2: originalX - 10,
        y1: y - 5,
        y2: y - 5,
        class: "case-link",
      });
    for (const [x, value, key] of [
      [originalX, c.original, "original"],
      [reducedX, c.native, "native"],
    ]) {
      el(group, "circle", {
        cx: x + 6,
        cy: y - 5,
        r: 5,
        class: value ? "yes" : "no",
      });
      el(group, "text", { x: x + 18, y, "data-truth": key }, String(value));
    }
  });
  $("diagram-note").textContent =
    `${shown.length} of ${review.completions.length} completions shown. Case numbers match the table; ≠ marks a differing truth value.`;
  $("trace-note").textContent =
    traceIndex < 0
      ? motion.matches
        ? "Use Next completion to inspect one numbered outcome at a time."
        : "Trace highlights one numbered completion at a time. Assignments are listed in the table."
      : `Inspecting completion ${traceIndex + 1} of ${shown.length}${timer ? "; trace running." : "; trace stopped."}`;
}
async function load(focusTarget) {
  if (!index) return;
  const ticket = ++request;
  stop();
  current = undefined;
  review = undefined;
  $("workspace").hidden = true;
  $("export").disabled = true;
  $("trace").disabled = true;
  if ($("retry").getAttribute("aria-disabled") !== "true") $("retry").hidden = true;
  $("status").textContent = "Checking saved evidence…";
  try {
    let c;
    if (mode === "released") {
      const data = await pack("released");
      c = data[Number($("guard").value)];
    } else {
      const id = Math.max(
        0,
        Math.min(7264, Math.trunc(Number($("tree").value) || 1) - 1),
      );
      $("tree").value = id + 1;
      const data = await pack(
        `authored-${String(Math.floor(id / 256)).padStart(2, "0")}`,
      );
      c = data[id % 256];
    }
    if (ticket !== request) return false;
    current = c;
    state = Object.fromEntries(c.state_names.map((n) => [n, false]));
    $("workspace").hidden = false;
    $("export").disabled = false;
    $("trace").disabled = false;
    $("status").textContent =
      `Verified ${mode === "released" ? "released guard" : "authored tree"} ${c.id + 1}. ${c.rows.length} retained-state valuation${c.rows.length === 1 ? "" : "s"} saved.`;
    render();
    focusTarget?.focus({ preventScroll: true });
    return true;
  } catch (error) {
    if (ticket !== request) return;
    $("status").textContent =
      `Evidence unavailable: ${error.message}. Review and export are disabled.`;
    $("retry").hidden = false;
  }
}
function setMode(next, focusTarget) {
  if (!index) return;
  mode = next;
  $("released").setAttribute("aria-pressed", String(mode === "released"));
  $("authored").setAttribute("aria-pressed", String(mode === "authored"));
  $("released-controls").hidden = mode !== "released";
  $("authored-controls").hidden = mode !== "authored";
  $("mode-note").textContent =
    mode === "released"
      ? "Released guard subset; native MAY agrees in all 113 guards."
      : "Authored stress tests. Counts here are not ROS prevalence or confirmed robot bugs.";
  return load(focusTarget);
}
$("released").onclick = () => setMode("released", $("released"));
$("authored").onclick = () => setMode("authored", $("authored"));
$("guard").onchange = () => load($("guard"));
$("load-tree").onclick = () => load($("load-tree"));
$("tree").onkeydown = (e) => {
  if (e.key === "Enter") load($("tree"));
};
$("may-example").onclick = async () => {
  if (!index || mode !== "authored") return;
  $("tree").value = index.examples.may_miss + 1;
  if (!(await load($("may-example")))) return;
  const witness = current?.rows.find((r) => r.may && !r.native_may);
  if (witness) {
    state = { ...witness.state };
    render();
  }
};
$("must-example").onclick = async () => {
  if (!index || mode !== "authored") return;
  $("tree").value = index.examples.must_inflation + 1;
  if (!(await load($("must-example")))) return;
  const witness = current?.rows.find((r) => r.native_must && !r.must);
  if (witness) {
    state = { ...witness.state };
    render();
  }
};
$("retry").onclick = async () => {
  const retry = $("retry");
  if (retry.getAttribute("aria-disabled") === "true") return;
  retry.setAttribute("aria-disabled", "true");
  try {
    if (index) await load();
    else await boot();
    if (current) {
      if (document.activeElement === retry) (mode === "released" ? $("guard") : $("tree"))?.focus({ preventScroll: true });
      $("retry").hidden = true;
    }
  } finally {
    retry.removeAttribute("aria-disabled");
  }
};
$("theme").onclick = () => {
  document.body.classList.toggle("dark");
  $("theme").textContent = document.body.classList.contains("dark")
    ? "Light mode"
    : "Dark mode";
  if (current) render();
};
$("trace").onclick = () => {
  if (!current || !review) return;
  if (timer) {
    stop(false);
    drawDiagram();
    return;
  }
  const count = Math.min(8, review.completions.length);
  if (motion.matches) {
    traceIndex = (traceIndex + 1) % count;
    drawDiagram();
    return;
  }
  stop();
  $("diagram").scrollIntoView({ block: "center", behavior: "instant" });
  traceIndex = 0;
  $("trace").textContent = "Pause completion trace";
  timer = setInterval(() => {
    traceIndex++;
    if (traceIndex >= count) {
      traceIndex = count - 1;
      stop(false);
    }
    drawDiagram();
  }, 500);
  drawDiagram();
};
new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) {
    stop();
    drawDiagram();
  }
}).observe($("diagram"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    drawDiagram();
  }
});
$("export").onclick = () => {
  if (!current || $("export").disabled) return;
  stop(false);
  drawDiagram();
  const payload = {
    kind: mode,
    source_pin: "66825e189fd841b450c787c82423dc3add047fc1",
    guard: current,
    state,
    inspection: inspect(current, state),
    limit:
      "Finite Boolean guard diagnostic, not a robot safety or end-to-end inference claim",
  };
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = "guard-atlas-review.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
async function boot(focusTarget) {
  try {
    const response = await fetch("index.json");
    if (!response.ok) throw Error(`Index HTTP ${response.status}`);
    const body = await response.arrayBuffer(),
      hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", body))]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    if (
      hash !==
      "fb7505c37932df2ca0b3037722e2ae337ae8b3f2fdcfcf971fcb20d4fc356586"
    )
      throw Error("Evidence index hash mismatch");
    index = JSON.parse(new TextDecoder().decode(body));
    $("guard").replaceChildren(
      ...index.released.map((e) => {
        const option = document.createElement("option");
        option.value = e.id;
        option.textContent = e.label;
        return option;
      }),
    );
    $("guard").value = "93";
    for (const id of [
      "released",
      "authored",
      "guard",
      "tree",
      "load-tree",
      "may-example",
      "must-example",
    ])
      $(id).disabled = false;
    await load(focusTarget);
  } catch (e) {
    $("status").textContent = `Evidence index unavailable: ${e.message}`;
    $("retry").hidden = false;
  }
}
boot();

document.querySelector(".primary").onclick = () => {
  $("guard").value = "93";
  setMode("released", $("guard"));
};

motion.addEventListener("change", () => {
  stop();
  drawDiagram();
});
let diagramWidth;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (width === diagramWidth) return;
  diagramWidth = width;
  requestAnimationFrame(() => {
    if (current && !$("workspace").hidden) drawDiagram();
  });
}).observe($("diagram").parentElement);
