/* ============================================================
   КУ-ИИ-2026 · логика комплекта
   — 3D-объект экспертизы: вращение, выноски, перелёт камеры
   — момент «лазерное сканирование» при появлении чертежа
   — ведомость автоматизации: выбор зоны и прогон сценария
   ============================================================ */

/* ---------- данные зон: отделы объекта экспертизы ---------- */

/* orbit — ракурс камеры для перелёта при выборе зоны */
const zones = {
  document: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 01",
    title: "Приёмка ПСД без ручной сверки",
    desc: "LLM-агент раскладывает том проекта, сверяет комплектность с регламентом и готовит акт приёмки.",
    file: "том_01_архитектура.pdf",
    orbit: "80deg 66deg auto",
    rows: [
      ["Разделы распознаны (PyPDF2 + LLM)", "12 из 12"],
      ["Замечания по комплектности", "3"],
      ["Проект акта приёмки", "готов"],
    ],
    result: "замечания сведены в акт",
  },
  estimate: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 02",
    title: "Смета под контролем цифр",
    desc: "openpyxl и pandas прогоняют сводный сметный расчёт: объёмы, расценки, арифметика итогов.",
    file: "сводный_сметный_расчёт.xlsx",
    orbit: "170deg 64deg auto",
    rows: [
      ["Строк проверено (openpyxl)", "148"],
      ["Расхождения объёмов", "2"],
      ["Поправки к арифметике итогов", "1"],
    ],
    result: "3 несоответствия в ведомости",
  },
  knowledge: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 03",
    title: "Ответы со ссылкой на пункт",
    desc: "Нормоконтролёр спрашивает обычным языком — агент находит пункт в базе ТНПА и показывает источник.",
    file: "база ТНПА · поиск",
    orbit: "-130deg 68deg auto",
    rows: [
      ["Запрос «замена узла — какой пункт?»", "принят"],
      ["Найдено", "СНБ 5.07.01-13 · ТКП 45-2.01"],
      ["Релевантность ответа", "94%"],
    ],
    result: "ответ со ссылкой на пункт",
  },
  project: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 04",
    title: "Протокол превращается в задачи",
    desc: "python-docx разбирает протокол совещания и собирает проект заключения с задачами и сроками.",
    file: "протокол_совещания.docx",
    orbit: "35deg 40deg auto",
    rows: [
      ["Протокол разобран (python-docx)", "17.06.2026"],
      ["Задач выделено", "7"],
      ["Ответственных", "4"],
    ],
    result: "7 задач, 4 ответственных",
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
    /* на время изучения зоны останавливаем вращение и летим к ракурсу */
    building.autoRotate = false;
    clearTimeout(selectZone._resume);
    selectZone._resume = setTimeout(() => { building.autoRotate = true; }, 10000);
    building.setAttribute("camera-orbit", z.orbit);
  }
}

/* горячие точки на модели + экспликация внизу чертежа */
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

/* выноски фиксируются по мере прохода луча: сверху вниз —
   крыша (04) → торец (03) → фасад (02) → вход (01) */
const SCAN_HINT = "Зону можно выбрать и без 3D — в экспликации.";
const scanTimers = [];

function runScan() {
  scanTimers.forEach(clearTimeout);
  scanTimers.length = 0;

  const spots = [...building.querySelectorAll(".hotspot")]
    .sort((a, b) =>
      parseFloat(b.dataset.position.split(" ")[1]) -
      parseFloat(a.dataset.position.split(" ")[1]));
  spots.forEach((s) => s.classList.remove("hot-in"));

  if (reducedMotion.matches) {
    draftNote.textContent = SCAN_HINT;
    return;
  }

  draftFrame.classList.add("scanning");
  draftNote.textContent = "СКАНИРОВАНИЕ ОБЪЕКТА · ЛАЗЕРНАЯ ТАХЕОМЕТРИЯ";
  spots.forEach((s, i) => {
    scanTimers.push(setTimeout(() => s.classList.add("hot-in"), 500 + i * 480));
  });
  scanTimers.push(setTimeout(() => {
    draftNote.textContent = "ОБЪЕКТ ЗАФИКСИРОВАН · 4 ЗОНЫ";
  }, 2400));
  scanTimers.push(setTimeout(() => {
    draftFrame.classList.remove("scanning");
    draftNote.innerHTML =
      `${SCAN_HINT} · <button type="button" class="rescan">повторить сканирование</button>`;
    draftNote.querySelector(".rescan").addEventListener("click", runScan);
  }, 3400));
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

/* ?zone=estimate — открыть сразу нужную зону в режиме изучения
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
