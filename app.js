/* ============================================================
   КУ-ИИ-2026 · логика комплекта
   — 3D-объект экспертизы: вращение, невидимые hit-зоны,
     чертёжные выноски, перелёт камеры
   — момент «лазерное сканирование» при появлении чертежа
   — ведомость автоматизации: 5 зон отделов предприятия
   ============================================================ */

/* ---------- данные зон: отделы объекта экспертизы ---------- */

/* orbit — ракурс камеры для перелёта при выборе зоны */
const zones = {
  document: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 01",
    title: "Документооборот без ручной сверки",
    desc: "Административная часть: LLM-агент регистрирует входящие, раскладывает по поручениям и готовит резолюции.",
    file: "входящие_документы.pdf",
    orbit: "80deg 66deg auto",
    rows: [
      ["Входящие распознаны (OCR + LLM)", "12 из 12"],
      ["Поручения распределены", "9"],
      ["Проект резолюции", "готов"],
    ],
    result: "документооборот без ручной сверки",
  },
  techdoc: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 02",
    title: "Техдокументация под контролем",
    desc: "Проектная часть: чертежи и пояснительные записки разбираются автоматом — листы, разделы, ссылки на ТНПА.",
    file: "раздел_АР_КР.pdf",
    orbit: "-130deg 68deg auto",
    rows: [
      ["Листы распознаны (PyPDF2)", "48"],
      ["Нормоконтроль ТНПА", "СНБ 5.07.01-13"],
      ["Замечания сведены в ведомость", "6"],
    ],
    result: "ведомость замечаний готова",
  },
  warehouse: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 03",
    title: "Остатки склада сходятся сами",
    desc: "Склад: openpyxl и pandas сверяют остатки, приход и расход — расхождения помечаются до инвентаризации.",
    file: "склад_остатки.xlsx",
    orbit: "170deg 64deg auto",
    rows: [
      ["Позиций проверено (openpyxl)", "148"],
      ["Расхождения остатков", "2"],
      ["Заявки на пополнение", "5"],
    ],
    result: "остатки сходятся · 5 заявок",
  },
  management: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 04",
    title: "Отчёт собирается сам",
    desc: "Руководство: python-docx разбирает протоколы и показатели — итоговый отчёт и дашборд готовы к пятнице.",
    file: "отчёт_недели.docx",
    orbit: "35deg 40deg auto",
    rows: [
      ["Протоколы разобраны", "17.06.2026"],
      ["Показатели сведены в дашборд", "12"],
      ["Проект отчёта", "готов"],
    ],
    result: "отчёт без ручной сверки",
  },
  purchases: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 05",
    title: "Заявка за один день",
    desc: "Отдел закупок: LLM-агент разбирает заявки, сопоставляет с контрагентами и готовит проекты заказов.",
    file: "заявки_на_закупку.xlsx",
    orbit: "40deg 66deg auto",
    rows: [
      ["Заявок разобрано (LLM)", "23"],
      ["Сопоставлено с контрагентами", "18"],
      ["Проекты заказов", "12"],
    ],
    result: "цикл заявки — один день",
  },
};

const building = document.getElementById("building");
const rowsBox = document.getElementById("journal-rows");
const runBtn = document.getElementById("run-scenario");
const draftFrame = document.querySelector(".draft-frame");
const draftNote = document.querySelector(".draft-note");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let current = "document";

/* ---------- выбор зоны ---------- */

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
  document.getElementById("scenario-code").textContent = z.code;
  document.getElementById("scenario-title").textContent = z.title;
  document.getElementById("scenario-desc").textContent = z.desc;
  document.getElementById("journal-file").textContent = z.file;
  document.getElementById("scenario-result").textContent = z.result;
  document.querySelectorAll("[data-zone]").forEach((el) => {
    el.classList.toggle("active", el.dataset.zone === key);
  });
  renderRows(z);
  runBtn.textContent = "Прогнать сценарий";

  if (building && userAction) {
    /* на время изучения зоны останавливаем вращение и летим к ракурсу;
       именно атрибут, а не свойство: defer-скрипт может выполниться
       раньше апгрейда custom element, и свойство бы потерялось */
    building.removeAttribute("auto-rotate");
    clearTimeout(selectZone._resume);
    selectZone._resume = setTimeout(() => { building.setAttribute("auto-rotate", ""); }, 12000);
    building.setAttribute("camera-orbit", z.orbit);
  }
}

/* hit-зоны на модели + экспликация внизу чертежа */
document.querySelectorAll("[data-zone]").forEach((el) => {
  el.addEventListener("click", () => selectZone(el.dataset.zone));
});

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

/* ---------- момент: лазерное сканирование объекта ---------- */

/* зоны фиксируются по мере прохода луча: сверху вниз —
   башня → фасад → крылья; после скана остаётся выноска активной зоны */
const SCAN_HINT = "Зону можно выбрать и без 3D — в экспликации.";
const scanTimers = [];

function runScan() {
  scanTimers.forEach(clearTimeout);
  scanTimers.length = 0;

  const markers = [...building.querySelectorAll(".marker")]
    .sort((a, b) =>
      parseFloat(b.dataset.position.split(" ")[1]) -
      parseFloat(a.dataset.position.split(" ")[1]));
  markers.forEach((s) => s.classList.remove("hot-in"));

  if (reducedMotion.matches) {
    draftNote.textContent = SCAN_HINT;
    return;
  }

  draftFrame.classList.add("scanning");
  draftNote.textContent = "СКАНИРОВАНИЕ ОБЪЕКТА · ЛАЗЕРНАЯ ТАХЕОМЕТРИЯ";
  markers.forEach((s, i) => {
    scanTimers.push(setTimeout(() => s.classList.add("hot-in"), 450 + i * 420));
  });
  scanTimers.push(setTimeout(() => {
    draftNote.textContent = "ОБЪЕКТ ЗАФИКСИРОВАН · 5 ЗОН";
  }, 3600));
  scanTimers.push(setTimeout(() => {
    draftFrame.classList.remove("scanning");
    draftNote.innerHTML =
      `${SCAN_HINT} · <button type="button" class="rescan">повторить сканирование</button>`;
    draftNote.querySelector(".rescan").addEventListener("click", runScan);
  }, 4400));
}

/* чертёж появляется в кадре — объект вводится в экспертизу */
const scanObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      runScan();
      scanObserver.disconnect();
    }
  });
}, { threshold: 0.35 });

/* ---------- старт ---------- */

/* ?zone=warehouse — открыть сразу нужную зону в режиме изучения
   (глубокая ссылка = действие пользователя: пауза вращения + ракурс);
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
