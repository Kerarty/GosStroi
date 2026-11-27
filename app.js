/* ============================================================
   КУ-ИИ-2026 · логика комплекта
   — генплан предприятия: 5 корпусов, подмена модели в макете
   — световой столб и чертёжная выноска над выбранным корпусом
   — момент «лазерное сканирование» при появлении чертежа
   — ведомость автоматизации: сценарии отделов
   ============================================================ */

/* ---------- корпуса: модель + ракурс камеры в главном макете ---------- */

const buildings = {
  a: {
    src: "assets/models/korpus-a.glb",
    orbit: "80deg 66deg auto",
    label: "КОРПУС А · АДМИНИСТРАЦИЯ",
  },
  b: {
    src: "assets/models/korpus-b.glb",
    orbit: "35deg 58deg auto",
    label: "КОРПУС Б · ПРОЕКТНАЯ ЧАСТЬ",
  },
  c: {
    src: "assets/models/korpus-c.glb",
    orbit: "35deg 62deg auto",
    label: "КОРПУС В · СКЛАД",
  },
  g: {
    src: "assets/models/korpus-g.glb",
    orbit: "30deg 72deg auto",
    label: "КОРПУС Г · РУКОВОДСТВО",
  },
  d: {
    src: "assets/models/korpus-d.glb",
    orbit: "50deg 70deg auto",
    label: "КОРПУС Д · ЗАКУПКИ",
  },
};

/* ---------- данные зон: сценарии автоматизации отделов ---------- */

const zones = {
  document: {
    building: "a",
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · КОРПУС А",
    title: "Документооборот без ручной сверки",
    desc: "Администрация: LLM-агент регистрирует входящие, раскладывает по поручениям и готовит резолюции.",
    file: "входящие_документы.pdf",
    rows: [
      ["Входящие распознаны (OCR + LLM)", "12 из 12"],
      ["Поручения распределены", "9"],
      ["Проект резолюции", "готов"],
    ],
    result: "документооборот без ручной сверки",
  },
  techdoc: {
    building: "b",
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · КОРПУС Б",
    title: "Техдокументация под контролем",
    desc: "Проектная часть: чертежи и пояснительные записки разбираются автоматом — листы, разделы, ссылки на ТНПА.",
    file: "раздел_АР_КР.pdf",
    rows: [
      ["Листы распознаны (PyPDF2)", "48"],
      ["Нормоконтроль ТНПА", "СНБ 5.07.01-13"],
      ["Замечания сведены в ведомость", "6"],
    ],
    result: "ведомость замечаний готова",
  },
  warehouse: {
    building: "c",
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · КОРПУС В",
    title: "Остатки склада сходятся сами",
    desc: "Склад: openpyxl и pandas сверяют остатки, приход и расход — расхождения помечаются до инвентаризации.",
    file: "склад_остатки.xlsx",
    rows: [
      ["Позиций проверено (openpyxl)", "148"],
      ["Расхождения остатков", "2"],
      ["Заявки на пополнение", "5"],
    ],
    result: "остатки сходятся · 5 заявок",
  },
  management: {
    building: "g",
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · КОРПУС Г",
    title: "Отчёт собирается сам",
    desc: "Руководство: python-docx разбирает протоколы и показатели — итоговый отчёт и дашборд готовы к пятнице.",
    file: "отчёт_недели.docx",
    rows: [
      ["Протоколы разобраны", "17.06.2026"],
      ["Показатели сведены в дашборд", "12"],
      ["Проект отчёта", "готов"],
    ],
    result: "отчёт без ручной сверки",
  },
  purchases: {
    building: "d",
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · КОРПУС Д",
    title: "Заявка за один день",
    desc: "Отдел закупок: LLM-агент разбирает заявки, сопоставляет с контрагентами и готовит проекты заказов.",
    file: "заявки_на_закупку.xlsx",
    rows: [
      ["Заявок разобрано (LLM)", "23"],
      ["Сопоставлено с контрагентами", "18"],
      ["Проекты заказов", "12"],
    ],
    result: "цикл заявки — один день",
  },
};

const building = document.getElementById("building");
const beamMarker = document.getElementById("beam-marker");
const rowsBox = document.getElementById("journal-rows");
const runBtn = document.getElementById("run-scenario");
const draftFrame = document.querySelector(".draft-frame");
const draftNote = document.querySelector(".draft-note");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let current = "document";

/* ---------- выбор корпуса ---------- */

function renderRows(zone, processing = false) {
  rowsBox.innerHTML = zone.rows
    .map(([dt, dd], i) => {
      const value = processing ? "···" : dd;
      const cls = processing ? "jr processing" : "jr row-in";
      const delay = processing ? "" : ` style="animation-delay:${i * 0.13}s"`;
      return `<div class="${cls}"${delay}><dt>${dt}</dt><dd>${value}</dd></div>`;
    })
    .join("");
}

function selectZone(key, userAction = true) {
  current = key;
  const z = zones[key];
  const b = buildings[z.building];

  document.getElementById("scenario-code").textContent = z.code;
  document.getElementById("scenario-title").textContent = z.title;
  document.getElementById("scenario-desc").textContent = z.desc;
  document.getElementById("journal-file").textContent = z.file;
  document.getElementById("scenario-result").textContent = z.result;
  document.querySelectorAll("[data-zone]").forEach((el) => {
    el.classList.toggle("active", el.dataset.zone === key);
  });

  beamMarker.dataset.name = b.label;
  beamMarker.querySelector(".tag").textContent = b.label;

  /* корпус подставляется в главный макет, если он ещё не там */
  if (building.getAttribute("src") !== b.src) {
    building.setAttribute("src", b.src);
  }
  renderRows(z);
  runBtn.textContent = "Прогнать сценарий";

  if (userAction) {
    building.removeAttribute("auto-rotate");
    clearTimeout(selectZone._resume);
    selectZone._resume = setTimeout(() => { building.setAttribute("auto-rotate", ""); }, 12000);
    building.setAttribute("camera-orbit", b.orbit);
  }
}

/* генплан корпусов */
document.querySelectorAll(".korpus").forEach((el) => {
  el.addEventListener("click", () => selectZone(el.dataset.zone));
});

/* ---------- световой столб над корпусом: по габаритам модели ---------- */

function placeBeam() {
  let t, d;
  try { t = building.getCameraTarget(); d = building.getDimensions(); } catch { t = null; }
  if (!t || !d || !d.y) return;
  beamMarker.dataset.position = `${t.x.toFixed(2)}m ${(t.y + d.y / 2 + 0.25).toFixed(2)}m ${t.z.toFixed(2)}m`;
}
building.addEventListener("load", placeBeam);

/* ---------- прогон сценария ---------- */

runBtn.addEventListener("click", () => {
  const z = zones[current];
  runBtn.disabled = true;
  runBtn.textContent = "Обработка…";
  renderRows(z, true);
  z.rows.forEach((row, i) => {
    setTimeout(() => {
      const target = rowsBox.children[i];
      if (!target) return;
      target.classList.remove("processing");
      target.classList.add("row-in");
      target.innerHTML = `<dt>${row[0]}</dt><dd>${row[1]}</dd>`;
    }, 420 + i * 360);
  });
  setTimeout(() => {
    runBtn.disabled = false;
    runBtn.textContent = "Прогнать снова";
  }, 420 + z.rows.length * 360);
});

/* ---------- момент: лазерное сканирование генплана ---------- */

const SCAN_HINT = "Корпус можно выбрать и без 3D — на генплане ниже.";
const scanTimers = [];

function runScan() {
  scanTimers.forEach(clearTimeout);
  scanTimers.length = 0;

  const korpus = [...document.querySelectorAll(".korpus")];
  korpus.forEach((s) => s.classList.remove("hot-in"));

  if (reducedMotion.matches) {
    draftNote.textContent = SCAN_HINT;
    return;
  }

  draftFrame.classList.add("scanning");
  draftNote.textContent = "СКАНИРОВАНИЕ ГЕНПЛАНА · ЛАЗЕРНАЯ ТАХЕОМЕТРИЯ";
  korpus.forEach((s, i) => {
    scanTimers.push(setTimeout(() => s.classList.add("hot-in"), 450 + i * 420));
  });
  scanTimers.push(setTimeout(() => {
    draftNote.textContent = "ГЕНПЛАН ЗАФИКСИРОВАН · 5 КОРПУСОВ";
  }, 3600));
  scanTimers.push(setTimeout(() => {
    draftFrame.classList.remove("scanning");
    draftNote.innerHTML =
      `${SCAN_HINT} · <button type="button" class="rescan">повторить сканирование</button>`;
    draftNote.querySelector(".rescan").addEventListener("click", runScan);
  }, 4400));
}

/* чертёж появляется в кадре — генплан вводится в экспертизу */
const scanObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      runScan();
      scanObserver.disconnect();
    }
  });
}, { threshold: 0.35 });

/* ---------- старт ---------- */

/* ?zone=warehouse — открыть сразу нужный корпус (глубокая ссылка);
   ?scan=1 — запустить сканирование сразу, не дожидаясь скролла */
const pageParams = new URLSearchParams(location.search);
const zoneParam = pageParams.get("zone");
if (zones[zoneParam]) {
  selectZone(zoneParam, true);
} else {
  selectZone("document", false);
}
if (pageParams.has("scan")) {
  runScan();
} else {
  scanObserver.observe(document.getElementById("object"));
}
