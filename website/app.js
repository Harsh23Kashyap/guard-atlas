import { formula, inspect } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
let index,
  mode = "released",
  current,
  state = {},
  request = 0,
  traceIndex = -1,
  timer;
const cache = new Map();
const assignment = (env) =>
  Object.keys(env).length
    ? Object.entries(env)
        .map(([n, v]) => `${n} = ${v}`)
        .join("; ")
    : "No Boolean variables to assign";
function stop() {
  clearInterval(timer);
  timer = null;
  traceIndex = -1;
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
  const r = inspect(current, state),
    dark = document.body.classList.contains("dark"),
    yes = dark ? "#9ad6be" : "#25624e",
    no = dark ? "#efb0b9" : "#8a3c47";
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
      b.setAttribute("aria-pressed", String(state[n]));
      b.onclick = () => {
        stop();
        state[n] = !state[n];
        render();
        [...$("states").children]
          .find((e) => e.textContent.startsWith(n + ":"))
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
    ...r.completions.map((c) =>
      row([assignment(c.env), String(c.original), String(c.native)]),
    ),
  );
  const shown = r.completions.slice(0, 8);
  $("diagram").setAttribute("viewBox", `0 0 700 ${100 + shown.length * 55}`);
  let svg =
    '<title id="diagram-title">Original and reduced truth for Boolean completions</title><text x="10" y="26">Completion</text><text x="410" y="26">Original</text><text x="555" y="26">Reduced</text>';
  shown.forEach((c, i) => {
    const y = 65 + i * 55;
    svg += `<g ${traceIndex === i ? 'class="trace-active"' : ""}><path d="M300 ${y - 6}H600" stroke="${dark ? "#7d9aa9" : "#9bafba"}"/><text x="10" y="${y}">Case ${i + 1}${traceIndex === i ? " · inspecting" : ""}</text><circle cx="440" cy="${y - 6}" r="9" fill="${c.original ? yes : no}"/><text x="460" y="${y}">${c.original}</text><circle cx="590" cy="${y - 6}" r="9" fill="${c.native ? yes : no}"/><text x="610" y="${y}">${c.native}</text></g>`;
  });
  svg += `<text x="10" y="${90 + shown.length * 55}">${shown.length} of ${r.completions.length} completions shown; exact assignments in the table.</text>`;
  $("diagram").innerHTML = svg;
  $("source").textContent =
    mode === "released"
      ? `Released file: results/${current.file}, ${current.category}[${current.index}]. Evaluation pin 66825e189fd841b450c787c82423dc3add047fc1. No end-to-end inference was run here.`
      : `Authored tree ${current.id + 1} of 7,265. Generated stress input; not a naturally observed ROS guard.`;
}
async function load() {
  if (!index) return;
  const ticket = ++request;
  stop();
  $("workspace").hidden = true;
  $("export").disabled = true;
  $("retry").hidden = true;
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
    $("status").textContent =
      `Verified ${mode === "released" ? "released guard" : "authored tree"} ${c.id + 1}. ${c.rows.length} retained-state valuation${c.rows.length === 1 ? "" : "s"} saved.`;
    render();
    return true;
  } catch (error) {
    if (ticket !== request) return;
    $("status").textContent =
      `Evidence unavailable: ${error.message}. Review and export are disabled.`;
    $("retry").hidden = false;
  }
}
function setMode(next) {
  mode = next;
  $("released").setAttribute("aria-pressed", String(mode === "released"));
  $("authored").setAttribute("aria-pressed", String(mode === "authored"));
  $("released-controls").hidden = mode !== "released";
  $("authored-controls").hidden = mode !== "authored";
  $("mode-note").textContent =
    mode === "released"
      ? "Released guard subset; native MAY agrees in all 113 guards."
      : "Authored stress tests. Counts here are not ROS prevalence or confirmed robot bugs.";
  load();
}
$("released").onclick = () => setMode("released");
$("authored").onclick = () => setMode("authored");
$("guard").onchange = load;
$("load-tree").onclick = load;
$("tree").onkeydown = (e) => {
  if (e.key === "Enter") load();
};
$("may-example").onclick = async () => {
  if (!index) return;
  $("tree").value = index.examples.may_miss + 1;
  if (!(await load())) return;
  const witness = current?.rows.find((r) => r.may && !r.native_may);
  if (witness) {
    state = { ...witness.state };
    render();
  }
};
$("must-example").onclick = async () => {
  if (!index) return;
  $("tree").value = index.examples.must_inflation + 1;
  if (!(await load())) return;
  const witness = current?.rows.find((r) => r.native_must && !r.must);
  if (witness) {
    state = { ...witness.state };
    render();
  }
};
$("retry").onclick = load;
$("theme").onclick = () => {
  document.body.classList.toggle("dark");
  $("theme").textContent = document.body.classList.contains("dark")
    ? "Light mode"
    : "Dark mode";
  if (current) render();
};
$("trace").onclick = () => {
  stop();
  const count = Math.min(8, inspect(current, state).completions.length);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    traceIndex = 0;
    render();
    return;
  }
  $("diagram").scrollIntoView({ block: "center" });
  traceIndex = 0;
  render();
  timer = setInterval(() => {
    traceIndex++;
    if (traceIndex >= count) {
      stop();
      render();
      return;
    }
    render();
  }, 500);
};
new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) {
    stop();
    if (current) render();
  }
}).observe($("diagram"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    if (current) render();
  }
});
$("export").onclick = () => {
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
async function boot() {
  try {
    const response = await fetch("index.json");
    if (!response.ok) throw Error(`Index HTTP ${response.status}`);
    index = await response.json();
    $("guard").replaceChildren(
      ...index.released.map((e) => {
        const option = document.createElement("option");
        option.value = e.id;
        option.textContent = e.label;
        return option;
      }),
    );
    $("guard").value = "93";
    await load();
  } catch (e) {
    $("status").textContent = `Evidence index unavailable: ${e.message}`;
    $("retry").hidden = false;
    $("retry").onclick = boot;
  }
}
boot();

document.querySelector(".primary").onclick = () => {
  $("guard").value = "93";
  setMode("released");
};
