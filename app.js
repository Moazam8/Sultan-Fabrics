const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  area = $("article");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (n) => `<i data-lucide="${n}"></i>`,
  icons = () => lucide.createIcons();
const btn = (label, fn, i = "", c = "") =>
  `<button type="button" class="${c}" onclick="${fn}" aria-label="${label || i}">${i ? icon(i) : ""}${label}</button>`;
const badge = (i, c = "") => `<span class="badge ${c}">${icon(i)}</span>`;
const date = (offset = 0) => {
  let d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const day = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const money = (n) =>
  (n < 0 ? "−" : "") +
  "Rs " +
  (Math.abs(n) / 100).toLocaleString("en-US", {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
const cents = (n) => Math.round(Number(n) * 100 + 1e-7),
  qty = (n) => Math.round(n * 1000) / 1000;
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
let db = {
    revision: 0,
    shop: "Sultan Fabrics",
    phone: "",
    products: [],
    events: [],
  },
  page = 0,
  cart = {},
  days = 7,
  from = date(),
  to = date(),
  timer;
const pages = [
  "Dashboard",
  "Point of Sale",
  "Sales",
  "Returns",
  "Inventory",
  "Expenses",
  "Other income",
  "Reports",
  "Settings",
];
const symbols = [
  "layout-dashboard",
  "shopping-cart",
  "receipt-text",
  "undo-2",
  "package",
  "wallet",
  "hand-coins",
  "chart-no-axes-column",
  "settings",
];
const product = (id) => db.products.find((x) => x.id === id);
const low = () => db.products.filter((p) => p.stock <= p.min);
function notify(s) {
  clearTimeout(timer);
  $("#toast").textContent = s;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 3500);
}
let busy = false;
async function save(change, after) {
  if (busy) return;
  busy = true;
  try {
    const next = structuredClone(db);
    change(next);
    next.revision++;
    const r = standalone ? await offlineStore.write(next,db.revision) : await fetch("/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (!r.ok)
      throw Error(
        r.status === 409
          ? "Records changed in another tab. Reload before continuing."
          : "Save failed. Check available storage and reload.",
      );
    db = next;
  } catch (e) {
    alert(e.message + " Check records before retrying.");
    return;
  } finally {
    busy = false;
  }
  modal.close();
  render();
  notify("Saved locally");
  after?.();
}
function go(n) {
  page = n;
  if (innerWidth <= 970) document.body.classList.remove("fold");
  render();
  window.scrollTo(0, 0);
}
function render() {
  $("aside").innerHTML =
    `<div class="brand"><svg viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#087957"/><path d="M7 30 18 9h5l-10 21zm12 0 6-13 8 13h-6l-2-4-2 4z" fill="white"/></svg>Agenda</div>` +
    pages
      .map(
        (p, i) =>
          (i === 0
            ? '<span class="cap">WORKSPACE</span>'
            : i === 5
              ? '<span class="cap">FINANCE</span>'
              : i === 8
                ? '<div class="spacer"></div>'
                : "") +
          btn(p, `go(${i})`, symbols[i], "nav " + (page === i ? "active" : "")),
      )
      .join("") +
    `<div class="store row">${badge("store")}<b>${esc(db.shop)}<small>${standalone?"Browser storage":"Local storage"}</small></b></div>`;
  $("header").innerHTML =
    btn("", "document.body.classList.toggle('fold')", "panel-left", "plain") +
    `<span class="rule"></span>${pages[page]}<span class="row date">${icon("calendar-days")}${new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span><span class="rule"></span>` +
    btn("", "alerts()", "bell", "plain") +
    `<span class="avatar">${esc(
      db.shop
        .split(/\s+/)
        .map((x) => x[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    )}</span>`;
  [
    dashboard,
    pos,
    () => historyPage("Sale"),
    () => historyPage("Return"),
    inventory,
    () => historyPage("Expense"),
    () => historyPage("Income"),
    reports,
    settings,
  ][page]();
  icons();
}
document.addEventListener("click", (e) => {
  if (innerWidth <= 970 && e.target.closest("article"))
    document.body.classList.remove("fold");
});
function heading(title, desc, actions = "") {
  return `<div class="between heading"><div><h1>${title}</h1><p>${desc}</p></div><div class="row wrap">${actions}</div></div>`;
}
function panel(title, content, right = "") {
  return `<section class="panel"><div class="between"><h2>${title}</h2>${right}</div>${content}</section>`;
}
function table(headers, rows, empty = "No records yet") {
  return `<div class="scroll"><table><thead><tr>${headers.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${rows.length ? rows.map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("") : `<tr><td class="empty" colspan="${headers.length}">${icon("receipt-text")}<h3>${empty}</h3></td></tr>`}</tbody></table></div>`;
}
function totals(events) {
  let total = (t) =>
    sum(
      events.filter((e) => e.type === t),
      (e) => e.amount,
    );
  let sales = total("Sale"),
    refunds = total("Return"),
    expenses = total("Expense"),
    income = total("Income"),
    cost = sum(events, (e) => e.cost || 0);
  return {
    sales,
    refunds,
    expenses,
    income,
    cost,
    net: sales - refunds,
    profit: sales - refunds - cost - expenses + income,
  };
}
function stats(events) {
  let t = totals(events);
  return (
    '<div class="grid">' +
    [
      [
        "Total sales",
        t.sales,
        "shopping-bag",
        "",
        events.filter((e) => e.type === "Sale").length + " transactions",
      ],
      ["Net profit", t.profit, "trending-up", "blue", "After costs & expenses"],
      [
        "Expenses",
        t.expenses,
        "wallet",
        "orange",
        events.filter((e) => e.type === "Expense").length + " expenses",
      ],
      [
        "Returns",
        t.refunds,
        "undo-2",
        "purple",
        events.filter((e) => e.type === "Return").length + " returns",
      ],
    ]
      .map(
        ([name, v, i, c, desc]) =>
          `<div class="panel stat"><div class="row">${badge(i, c)}${name}</div><div class="amount">${money(v)}</div><small>${desc}</small></div>`,
      )
      .join("") +
    "</div>"
  );
}
function chart() {
  let dates = Array.from({ length: days }, (_, i) => date(i - days + 1)),
    values = dates.map(
      (d) => totals(db.events.filter((e) => e.date === d)).sales / 100,
    );
  let max = Math.ceil(Math.max(1000, ...values) / 4) * 4;
  let points = values.map((v, i) => [
    (i * 100) / (days - 1),
    100 - (v / max) * 100,
  ]);
  return (
    `<div class="block muted"><span class="dot"></span>Sales (PKR)</div><div class="plot">` +
    [0, 25, 50, 75, 100]
      .map(
        (y) =>
          `<div class="axis" style="top:${y}%"><span>${Intl.NumberFormat("en", { notation: "compact" }).format((max * (100 - y)) / 100)}</span></div>`,
      )
      .join("") +
    points
      .map(([x], i) =>
        days === 7 || i % 6 === 0 || i === 29
          ? `<span class="tick" style="left:${x}%">${new Date(dates[i] + "T12:00").toLocaleDateString("en-US", days === 7 ? { weekday: "short" } : { month: "numeric", day: "numeric" })}</span>`
          : "",
      )
      .join("") +
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${points.join(" ")}" fill="none" stroke="#099367" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><svg>${points.map(([x, y], i) => `<circle cx="${x}%" cy="${y}%" r="4" fill="white" stroke="#099367" stroke-width="2"><title>${dates[i]} · ${money(values[i] * 100)}</title></circle>`).join("")}</svg></div>`
  );
}
const saleBtn = () => btn("New sale", "go(1)", "plus", "primary");
function dashboard() {
  area.innerHTML =
    heading(
      "Store overview",
      "Here’s what’s happening in your store today.",
      saleBtn(),
    ) +
    stats(db.events.filter((e) => e.date === date())) +
    '<div class="grid split">' +
    panel(
      "Sales overview",
      chart(),
      `<select aria-label="Sales period" class="compact" onchange="days=+this.value;render()"><option value="7">Last 7 days</option><option value="30" ${days === 30 ? "selected" : ""}>Last 30 days</option></select>`,
    ) +
    `<section class="panel actions"><h2>Quick actions</h2>` +
    [
      ["New sale", "shopping-cart", "", "go(1)"],
      ["Add product", "package-plus", "blue", "edit()"],
      ["Record expense", "wallet", "orange", "entry('Expense')"],
      ["Process return", "undo-2", "purple", "findSale()"],
    ]
      .map(
        ([n, i, c, f]) =>
          `<button class="action" onclick="${f}">${badge(i, c)}${n}${icon("chevron-right")}</button>`,
      )
      .join("") +
    '</section></div><div class="block">' +
    panel(
      "Recent sales",
      ledger(db.events.filter((e) => e.type === "Sale").slice(0, 5), "Sale"),
      btn("View all", "go(2)", "arrow-right", "plain link"),
    ) +
    "</div>";
}
function popup(title, html, submit, label = "Save") {
  modal.innerHTML =
    `<div class="between"><h2>${title}</h2>${btn("", "modal.close()", "x", "plain")}</div>` +
    (submit
      ? `<form>${html}<button class="primary">${label}</button></form>`
      : html);
  if (submit)
    modal.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      submit(Object.fromEntries(new FormData(e.target)));
    };
  icons();
  modal.showModal();
}
function field(label, name, value = "", type = "text", attrs = "required") {
  return `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${type === "number" ? 'min="0" max="99999999" step="0.01"' : 'maxlength="100"'} ${attrs}></label>`;
}
function units(label, name, v, step = "0.001", max = 999999) {
  return `<label>${label}<input type="number" min="0" max="${max}" step="${step}" value="${v}" name="${name}" required></label>`;
}
function select(label, name, options, v) {
  return `<label>${label}<select name="${name}">${options.map((x) => `<option ${x === v ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
}
const pair = (a, b) => '<div class="pair">' + a + b + "</div>";
function alerts() {
  popup(
    "Low stock",
    table(
      ["Product", "Remaining"],
      low().map((p) => [esc(p.name), p.stock + " " + p.unit]),
      "No low stock alerts",
    ) + btn("Inventory", "modal.close();go(4)", "package", "block"),
  );
}
function edit(id) {
  let p = product(id) || {};
  popup(
    id ? "Edit product" : "Add product",
    field("Product name", "name", p.name) +
      pair(
        field("SKU / barcode", "sku", p.sku),
        select(
          "Category",
          "category",
          ["Clothing", "Cosmetics", "Jewellery", "Other"],
          p.category,
        ),
      ) +
      field(
        "Size, colour or shade (optional)",
        "variant",
        p.variant,
        "text",
        "",
      ) +
      pair(
        field("Unit cost (Rs)", "cost", p.cost / 100 || 0, "number"),
        field("Selling price (Rs)", "price", p.price / 100 || "", "number"),
      ) +
      pair(
        units("Quantity in stock", "stock", p.stock || 0),
        select(
          "Unit",
          "unit",
          id ? [p.unit] : ["Piece", "Metre", "Yard", "Gram", "Pair", "Set"],
          p.unit,
        ),
      ) +
      pair(
        units("Low stock alert at", "min", p.min ?? 3),
        field("Supplier (optional)", "supplier", p.supplier, "text", ""),
      ),
    (f) => {
      for (let k in f) f[k] = f[k].trim();
      if (
        !f.name ||
        !f.sku ||
        !+f.price ||
        db.products.some(
          (x) => x.id !== id && x.sku.toLowerCase() === f.sku.toLowerCase(),
        )
      )
        return alert("Enter a name, unique SKU and positive selling price.");
      if (!Number.isInteger(+f.stock) && whole(f.unit))
        return alert("This unit requires a whole quantity.");
      save((d) => {
        let item = {
          ...f,
          id: id || d.revision + 1,
          cost: cents(f.cost),
          price: cents(f.price),
          stock: +f.stock,
          min: +f.min,
        };
        if (id) d.products[d.products.findIndex((x) => x.id === id)] = item;
        else d.products.push(item);
        if (item.stock !== (p.stock || 0))
          d.events.unshift({
            type: "Stock",
            date: date(),
            id: d.revision + 1,
            name: item.name + " · " + item.sku,
            change: qty(item.stock - (p.stock || 0)),
            amount: 0,
          });
      });
    },
    id ? "Save changes" : "Add product",
  );
}
const whole = (u) => ["Piece", "Pair", "Set"].includes(u);
const label = (p) => esc([p.name, p.variant].filter(Boolean).join(" · "));
const matches = (p, q) =>
  [p.name, p.sku, p.variant, p.category, p.supplier]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
function search(fn, placeholder = "Search products or scan barcode") {
  return `<input type="search" style="width:100%" placeholder="${placeholder}" aria-label="${placeholder}" oninput="${fn}(this.value)">`;
}
function inventory() {
  area.innerHTML =
    heading(
      "Inventory",
      db.products.length +
        " products · " +
        low().length +
        " low stock · Stock cost " +
        money(sum(db.products, (p) => Math.round(p.stock * p.cost))),
      btn("Low stock", "alerts()", "bell") +
        btn("Add product", "edit()", "plus", "primary"),
    ) +
    '<div class="panel block">' +
    search("stockList") +
    '<div id="list"></div></div>';
  stockList("");
}
function stockList(q) {
  $("#list").innerHTML = table(
    ["Product", "SKU", "Category", "Cost", "Price", "Stock", ""],
    db.products
      .filter((p) => matches(p, q))
      .map((p) => [
        label(p),
        esc(p.sku),
        p.category,
        money(p.cost),
        money(p.price),
        (p.stock <= p.min ? "⚠ " : "") + p.stock + " " + p.unit,
        btn("Edit / restock", `edit(${p.id})`, "", "compact"),
      ]),
    "No products found",
  );
  icons();
}
function pos() {
  area.innerHTML =
    heading(
      "Point of Sale",
      "Search by name or scan a barcode to add a product.",
      btn("Add product", "edit()", "plus"),
    ) +
    '<div class="grid split"><section class="panel">' +
    search("catalog") +
    '<div id="list" class="pair block"></div></section><section class="panel"><h2>Current sale</h2><div id="basket"></div></section></div>';
  catalog("");
  basket();
  $("input[type=search]").onkeydown = (e) => {
    if (e.key === "Enter") {
      let p = db.products.find((p) => p.sku === e.target.value.trim());
      if (p) {
        add(p.id);
        e.target.value = "";
        catalog("");
      }
    }
  };
}
function catalog(q) {
  $("#list").innerHTML =
    db.products
      .filter((p) => matches(p, q))
      .map(
        (p) =>
          `<button class="product" onclick="add(${p.id})" ${!p.stock ? "disabled" : ""}>${label(p)}<small>${esc(p.sku)} · ${p.stock} ${p.unit}</small><b>${money(p.price)}</b></button>`,
      )
      .join("") || "<p>No products found.</p>";
}
function add(id) {
  let n = qty((cart[id] || 0) + Math.min(1, product(id).stock));
  if (n > product(id).stock) return notify("Stock limit reached");
  cart[id] = n;
  basket();
}
function updateQty(id, n) {
  let p = product(id);
  if (n === 0) delete cart[id];
  else if (
    n > 0 &&
    n <= p.stock &&
    qty(n) === n &&
    (!whole(p.unit) || Number.isInteger(n))
  )
    cart[id] = n;
  else notify("Invalid quantity");
  basket();
}
const lines = () =>
  Object.keys(cart).map((k) => {
    let p = product(+k),
      n = cart[k];
    return {
      id: p.id,
      name: [p.name, p.variant].filter(Boolean).join(" · "),
      sku: p.sku,
      unit: p.unit,
      price: p.price,
      n,
      amount: Math.round(p.price * n),
      cost: Math.round(p.cost * n),
    };
  });
const subtotal = () => sum(lines(), (x) => x.amount);
function basket() {
  $("#basket").innerHTML =
    lines()
      .map(
        (x) =>
          `<div class="line"><b>${esc(x.name)}</b><small>${money(x.price)} / ${x.unit}</small><div class="between"><input aria-label="Quantity" type="number" step="${whole(x.unit) ? 1 : 0.001}" value="${x.n}" onchange="updateQty(${x.id},+this.value)">${money(x.amount)}${btn("", `updateQty(${x.id},0)`, "trash-2", "plain")}</div></div>`,
      )
      .join("") || '<p class="empty">Your cart is empty</p>';
  if (lines().length)
    $("#basket").innerHTML +=
      `<div class="stack"><div class="between"><b>Subtotal</b>${money(subtotal())}</div>${btn("Checkout", "checkout()", "credit-card", "primary") + btn("Clear cart", "cart={};basket()", "", "plain")}</div>`;
  icons();
}
function record(type, amount, extra = {}) {
  return {
    type,
    amount,
    id: db.revision + 1,
    date: date(),
    time: new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    ...extra,
  };
}
function post(e) {
  save(
    (d) => {
      d.events.unshift(e);
      for (let l of e.items || []) {
        let p = d.products.find((p) => p.id === l.id);
        p.stock = qty(p.stock + (e.type === "Sale" ? -l.n : l.n));
        if (p.stock < 0) throw Error("Insufficient stock.");
      }
    },
    () => {
      if (e.type === "Sale") {
        cart = {};
        render();
      }
      receipt(e.id);
    },
  );
}
const methods = ["Cash", "Card", "Bank transfer", "Easypaisa", "JazzCash"];
function checkout() {
  let gross = subtotal();
  if (!gross || lines().some((x) => x.n > product(x.id).stock || !x.amount))
    return alert("Check available stock and line totals.");
  popup(
    "Checkout",
    field("Customer (optional)", "name", "", "text", "") +
      pair(
        field("Discount (Rs)", "discount", 0, "number"),
        select("Payment", "method", methods),
      ) +
      field("Amount received (blank for exact)", "paid", "", "number", "") +
      '<h2 id="due"></h2>',
    (f) => {
      let discount = cents(f.discount),
        amount = gross - discount,
        paid = f.paid ? cents(f.paid) : amount;
      if (amount <= 0 || paid < amount)
        return alert("Check discount and amount received.");
      let items = lines(),
        running = 0,
        allocated = 0;
      for (let item of items) {
        running += item.amount;
        let next = Math.round(amount * (running / gross));
        item.amount = next - allocated;
        allocated = next;
      }
      post(
        record("Sale", amount, {
          discount,
          paid,
          method: f.method,
          name: f.name.trim() || "Walk-in customer",
          items,
          cost: sum(items, (x) => x.cost),
        }),
      );
    },
    "Complete sale",
  );
  let form = $("dialog form");
  form.oninput = () => {
    let due = gross - cents(form.discount.value);
    $("#due").textContent =
      "Total " +
      money(due) +
      (form.paid.value
        ? " · Change " + money(cents(form.paid.value) - due)
        : "");
  };
  form.oninput();
}
const eventBy = (id) => db.events.find((x) => x.id === id);
const ref = (e) => "#" + String(e.id).padStart(5, "0");
function receipt(id) {
  let e = eventBy(id);
  popup(
    e.type + " " + ref(e),
    `<h2>${esc(db.shop)}</h2><p>${esc(db.phone)}<br>${day(e.date)} · ${e.time} · ${e.method}<br>${esc(e.name)} ${e.sale ? " · Sale " + ref(eventBy(e.sale)) : ""}</p>` +
      e.items
        .map(
          (l) =>
            `<div class="between line"><div>${esc(l.name)}<small>${esc(l.sku)} · ${l.n} ${l.unit} × ${money(l.price)}</small></div>${money(l.amount)}</div>`,
        )
        .join("") +
      (e.discount
        ? "<p>Discount included · " + money(e.discount) + "</p>"
        : "") +
      '<h2 class="block">Total ' +
      money(e.amount) +
      "</h2>" +
      (e.paid
        ? "<p>Received " +
          money(e.paid) +
          " · Change " +
          money(e.paid - e.amount) +
          "</p>"
        : "") +
      '<div class="row block">' +
      btn("Print", "window.print()", "printer", "primary") +
      (e.type === "Sale"
        ? btn("Return items", `refund(${id})`, "undo-2")
        : "") +
      "</div>",
  );
}
function findSale() {
  popup(
    "Process return",
    field("Original sale number", "sale") +
      btn("Browse sales", "modal.close();go(2)"),
    (f) => {
      let e = eventBy(+f.sale.replace("#", ""));
      if (e?.type !== "Sale") return alert("Sale not found");
      refund(e.id);
    },
    "Find sale",
  );
}
function refund(id) {
  let sale = eventBy(id),
    past = db.events.filter((x) => x.sale === id).flatMap((x) => x.items);
  let rows = sale.items
    .map((l) => ({
      ...l,
      used: qty(
        sum(
          past.filter((x) => x.id === l.id),
          (x) => x.n,
        ),
      ),
    }))
    .filter((l) => l.n > l.used);
  if (!rows.length) return alert("All items already returned.");
  function calc(f) {
    return rows
      .map((l) => {
        let n = +f["q" + l.id],
          part = (k) =>
            Math.round(l[k] * (qty(n + l.used) / l.n)) -
            Math.round(l[k] * (l.used / l.n));
        return { ...l, n, amount: part("amount"), cost: part("cost") };
      })
      .filter((l) => l.n > 0);
  }
  popup(
    "Return · " + ref(sale),
    "<p>Returned items go back into stock. Refunds include the original discount.</p>" +
      rows
        .map((l) =>
          units(
            esc(l.name) + " · " + qty(l.n - l.used) + " available",
            "q" + l.id,
            0,
            whole(l.unit) ? 1 : 0.001,
            qty(l.n - l.used),
          ),
        )
        .join("") +
      field("Reason", "reason") +
      select("Refund method", "method", methods, sale.method) +
      '<h2 id="due"></h2>',
    (f) => {
      let items = calc(f);
      if (!items.length) return alert("Choose a quantity.");
      post(
        record(
          "Return",
          sum(items, (x) => x.amount),
          {
            sale: id,
            name: f.reason,
            method: f.method,
            items,
            cost: -sum(items, (x) => x.cost),
          },
        ),
      );
    },
    "Confirm refund",
  );
  let form = $("dialog form");
  form.oninput = () =>
    ($("#due").textContent =
      "Refund " +
      money(
        sum(calc(Object.fromEntries(new FormData(form))), (x) => x.amount),
      ));
  form.oninput();
}
function entry(type) {
  popup(
    "Record " + type.toLowerCase(),
    field("Description", "name") +
      field("Amount (Rs)", "amount", "", "number") +
      select(
        "Category",
        "category",
        type === "Expense"
          ? ["Rent", "Utilities", "Wages", "Transport", "Packaging", "Other"]
          : ["Service", "Other"],
      ) +
      select("Payment", "method", methods) +
      field("Date", "date", date(), "date", `required max="${date()}"`),
    (f) => {
      if (!+f.amount || !f.name.trim())
        return alert("Enter a description and positive amount.");
      let e = record(type, cents(f.amount), { ...f, amount: cents(f.amount) });
      save((d) => d.events.unshift(e));
    },
  );
}
function ledger(events, type) {
  return table(
    [
      "Reference",
      "Date",
      type === "Sale" ? "Customer" : "Description",
      "Payment",
      "Amount",
      "",
    ],
    events.map((e) => [
      ref(e),
      day(e.date) + " · " + e.time,
      esc(e.name) +
        (e.category ? "<small>" + esc(e.category) + "</small>" : ""),
      e.method,
      money(e.amount),
      e.items ? btn("Receipt", `receipt(${e.id})`, "", "compact") : e.type,
    ]),
    "No " + (type === "Income" ? "income" : type.toLowerCase() + "s") + " yet",
  );
}
function historyPage(type) {
  area.innerHTML =
    heading(
      pages[page],
      "All records · " +
        money(
          sum(
            db.events.filter((e) => e.type === type),
            (e) => e.amount,
          ),
        ),
      type === "Sale"
        ? saleBtn()
        : type === "Return"
          ? btn("Process return", "findSale()", "undo-2", "primary")
          : btn(
              "Record " + type.toLowerCase(),
              `entry('${type}')`,
              "plus",
              "primary",
            ),
    ) +
    '<div class="panel block">' +
    search("filterLedger", "Search by reference, date or name") +
    '<div id="list"></div></div>';
  window.filterLedger = (q) =>
    ($("#list").innerHTML = ledger(
      db.events.filter(
        (e) =>
          e.type === type &&
          [ref(e), e.name, e.date, e.method, e.category]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
      ),
      type,
    ));
  filterLedger("");
}
function reports() {
  let events = db.events.filter((e) => e.date >= from && e.date <= to),
    t = totals(events);
  area.innerHTML =
    heading(
      "Reports",
      "Sales, returns and income for the selected dates.",
      btn("Print", "print()", "printer") +
        btn("Export CSV", "csv()", "download", "primary"),
    ) +
    `<form class="row wrap" id="range">${field("From", "start", from, "date") + field("To", "end", to, "date")}<button>Apply</button>${btn("Today", "from=to=date();reports()")}</form>` +
    stats(events) +
    '<div class="block">' +
    panel(
      "Income summary",
      table(
        ["Account", "Amount"],
        [
          ["Sales after refunds", money(t.net)],
          ["Net cost of goods sold", money(t.cost)],
          ["Other income", money(t.income)],
          ["Expenses", money(t.expenses)],
          ["Net profit", money(t.profit)],
        ],
      ),
    ) +
    '</div><div class="block">' +
    panel(
      "Activity",
      table(
        ["Date", "Reference", "Type", "Description", "Amount / adjustment"],
        events.map((e) => [
          e.date,
          ref(e),
          e.type,
          esc(e.name),
          e.change ?? money(e.amount),
        ]),
      ),
    ) +
    "</div>";
  $("#range").onsubmit = (e) => {
    e.preventDefault();
    let f = e.target;
    if (f.start.value > f.end.value) return alert("Check the date range.");
    from = f.start.value;
    to = f.end.value;
    reports();
  };
  icons();
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function csv() {
  let rows = db.events
    .filter((e) => e.date >= from && e.date <= to)
    .map((e) => [
      e.date,
      e.id,
      e.type,
      e.name,
      e.method || "",
      e.amount / 100,
      (e.cost || 0) / 100,
      e.change || "",
    ]);
  download(
    "Agenda-" + from + "-" + to + ".csv",
    "Date,Reference,Type,Description,Payment,Amount PKR,Cost PKR,Stock change\n" +
      rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                (typeof v === "string" && /^[=+@\s-]/.test(v) ? "'" : "") +
                String(v).replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\n"),
  );
}
function settings() {
  area.innerHTML =
    heading("Settings", "Manage your store and local files.") +
    '<div class="grid split">' +
    panel(
      "Receipt details",
      '<form id="shop">' +
        field("Shop name", "shop", db.shop) +
        field("Phone / address", "phone", db.phone, "text", "") +
        '<button class="primary">Save details</button></form>',
    ) +
    panel(
      "Backup",
      (standalone ? '<p>Records stay in this browser profile at this file location. Download a backup daily and before moving the file or clearing browser data.</p><label class="block">Restore trusted backup<input type="file" accept=".json" onchange="restoreBackup(this)"></label>' : "<p>Local files are in AgendaData in your home folder. Keep a backup on a separate drive.</p>") +
        btn(
          "Download backup",
          "download('Agenda-'+date()+'.json',JSON.stringify(db))",
          "download",
          "block",
        ),
    ) +
    "</div>";
  $("#shop").onsubmit = (e) => {
    e.preventDefault();
    let f = Object.fromEntries(new FormData(e.target));
    if (f.shop.trim())
      save((d) => Object.assign(d, { ...f, shop: f.shop.trim() }));
  };
}
const standalone = typeof offlineStore !== "undefined";
async function init() {
  try {
    if (standalone) { db = await offlineStore.read() || db; render(); return; }
    let response = await fetch("/records");
    if (!response.ok) throw Error();
    db = (await response.json()) || db;
    render();
  } catch {
    area.textContent =
      standalone ? "Cannot open browser storage. Use a normal Edge or Chrome window with storage enabled." : "Unable to load shop records. Start Agenda.py and use the browser window it opens.";
  }
}
init();
let shownDate = date();
setInterval(() => {
  if (date() !== shownDate && !modal.open && page === 0) {
    shownDate = date();
    render();
  }
}, 30000);
