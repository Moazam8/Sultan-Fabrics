// Loaded only in the standalone edition.
const offlineStore = (() => {
  let connection;
  const key = location.pathname;
  async function read() {
    connection = await new Promise((resolve, reject) => {
      const request = indexedDB.open("AgendaPOS", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("shops");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    return new Promise((resolve, reject) => {
      const request = connection.transaction("shops").objectStore("shops").get(key);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }
  function write(next, revision) {
    return new Promise((resolve, reject) => {
      const tx = connection.transaction("shops", "readwrite");
      const store = tx.objectStore("shops");
      const request = store.get(key);
      tx.oncomplete = () => resolve({ok:true});
      tx.onabort = () => reject(Error("Unable to save. Check browser storage."));
      request.onsuccess = () => {
        if ((request.result?.revision ?? 0) !== revision) {
          resolve({ok:false,status:409});
          return;
        }
        if (request.result) store.put(request.result, "previous:"+key);
        store.put(next, key);
      };
    });
  }
  return {read, write};
})();

async function restoreBackup(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    const check = ok => { if (!ok) throw Error(); };
    const id = n => Number.isSafeInteger(n) && n>0 && n<=data.revision;
    const unit = s => ["Piece","Metre","Yard","Gram","Pair","Set"].includes(s);
    check(Number.isSafeInteger(data.revision) && data.revision>=0 &&
      typeof data.shop==="string" && typeof data.phone==="string" &&
      Array.isArray(data.products) && Array.isArray(data.events));
    const ids = new Set();
    for (const p of data.products) {
      check(id(p.id) && !ids.has(p.id) && unit(p.unit) &&
        ["Clothing","Cosmetics","Jewellery","Other"].includes(p.category) &&
        typeof p.name==="string" && typeof p.sku==="string" &&
        [p.stock,p.min,p.cost,p.price].every(n=>Number.isFinite(n)&&n>=0));
      ids.add(p.id);
    }
    const events = new Map(data.events.map(e=>[e.id,e]));
    check(events.size===data.events.length);
    for (const e of data.events) {
      check(id(e.id) && ["Sale","Return","Expense","Income","Stock"].includes(e.type) &&
        typeof e.name==="string" && typeof e.date==="string" && /^\d{4}-\d\d-\d\d$/.test(e.date) &&
        Number.isSafeInteger(e.amount) && (e.change===undefined || Number.isFinite(e.change)) &&
        (e.time===undefined || typeof e.time==="string" && /^\d\d:\d\d$/.test(e.time)) &&
        (e.method===undefined || methods.includes(e.method)));
      if(e.type==="Return") check(events.get(e.sale)?.type==="Sale");
      else check(e.sale===undefined);
      if(["Sale","Return"].includes(e.type)){
        check(Array.isArray(e.items) && e.items.length && Number.isSafeInteger(e.cost));
        for(const l of e.items) check(ids.has(l.id) && unit(l.unit) && l.n>0 &&
          [l.n,l.amount,l.cost,l.price].every(Number.isFinite));
      } else check(e.items===undefined);
    }
  } catch {
    alert("Invalid Agenda backup. Your records are unchanged.");
    return;
  }
  if(!confirm("Replace current records and clear the cart with "+data.shop+" ("+data.products.length+" products, "+data.events.length+" entries)? Export your current backup first.")) return;
  await save(d=>{
    Object.assign(d,data,{revision:Math.max(db.revision,data.revision)});
  },()=>{cart={};go(0)});
}
