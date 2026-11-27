/* ============================================================
   КУ-ИИ-2026 · логика комплекта
   — 3D-объект экспертизы (model-viewer) и горячие точки зон
   — ведомость автоматизации: выбор зоны и прогон сценария
   ============================================================ */

/* ---------- данные зон: отделы объекта экспертизы ---------- */

const zones = {
  document: {
    code: "ВЕДОМОСТЬ АВТОМАТИЗАЦИИ · ЗОНА 01",
    title: "Приёмка ПСД без ручной сверки",
    desc: "LLM-агент раскладывает том проекта, сверяет комплектность с регламентом и готовит акт приёмки.",
    file: "том_01_архитектура.pdf",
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

function selectZone(key) {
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

  /* на время изучения зоны останавливаем вращение, потом возвращаем */
  if (building && building.autoRotate !== undefined) {
    building.autoRotate = false;
    clearTimeout(selectZone._resume);
    selectZone._resume = setTimeout(() => { building.autoRotate = true; }, 10000);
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

/* выноски привязаны к координатам модели (GLB): начало — у земли
   по центру, габарит 2.04 × 1.68 × 1.24; 01 — вход, 02 — фасад 2 этажа,
   03 — торец, 04 — крыша */

/* если WebGL недоступен — чертёж остаётся работать через экспликацию */
building.addEventListener("error", () => {
  building.hidden = true;
  document.querySelector(".draft-note").textContent =
    "3D недоступен в этом браузере — зоны выбираются в экспликации ниже.";
});

/* ---------- старт: зона 01 по умолчанию ---------- */
selectZone("document");
