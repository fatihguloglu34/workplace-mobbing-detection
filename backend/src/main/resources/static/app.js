(() => {
  "use strict";

  const THRESHOLD_SCORE = 29.43; // 0.29425591809758384 * 100
  const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:8080" : "";

  const TAB_META = {
    dashboard: ["Genel Bakış", "Sistem sağlığı ve kaydedilmiş risk değerlendirmeleri"],
    employees: ["Çalışan-Ay Analizi", "Operasyonel göstergeler, risk skoru ve yeniden analiz"],
    manual: ["Manuel Simülatör", "Hipotetik aylık özet verileriyle anlık risk puanlama"],
    records: ["Kayıt Yönetimi", "Operasyonel tablo CRUD işlemleri ve otomatik yeniden puanlama"]
  };

  const FEATURE_GROUPS = [
    ["Mesai ve Devam", "#4f46e5", [
      ["overtime_hours", "Ek mesai (saat)"],
      ["weekend_work_days", "Hafta sonu (gün)"]
    ]],
    ["İzin Süreçleri", "#0891b2", [
      ["leave_request_count", "İzin başvurusu"],
      ["decided_leave_count", "Karar verilen"],
      ["pending_leave_count", "Bekleyen"],
      ["leave_rejection_rate", "Ret oranı"],
      ["leave_decision_hours", "Ort. karar (saat)"]
    ]],
    ["Görev Yükü ve Baskı", "#7c3aed", [
      ["task_count", "Görev sayısı"],
      ["after_hours_task_rate", "Mesai dışı oranı"],
      ["short_deadline_task_rate", "Dar süre oranı"],
      ["late_task_rate", "Gecikme oranı"],
      ["actual_estimated_effort_ratio", "Gerçek/tahmini efor"],
      ["deadline_shortening_count", "Süre kısaltma"],
      ["priority_increase_count", "Öncelik artışı"]
    ]],
    ["İç Talepler", "#d97706", [
      ["request_count", "Talep sayısı"],
      ["answered_request_count", "Yanıtlanan"],
      ["unresolved_request_count", "Sonuçlanmamış"],
      ["unanswered_request_rate", "Cevapsızlık oranı"],
      ["average_response_hours", "Ort. yanıt (saat)"]
    ]],
    ["Toplantı Katılımı", "#e11d48", [
      ["meeting_access_loss_rate", "Erişim kaybı oranı"],
      ["late_invitation_rate", "Geç davet oranı"]
    ]],
    ["Geri Bildirim", "#db2777", [
      ["feedback_count", "Geri bildirim sayısı"],
      ["public_negative_feedback_rate", "Topluluk önü olumsuz"]
    ]],
    ["Performans", "#059669", [
      ["has_performance_review", "Değerlendirme var"],
      ["performance_score", "Performans puanı"],
      ["has_performance_change", "Değişim kaydı var"],
      ["performance_score_change", "Puan değişimi"]
    ]]
  ];

  const PRIMARY_KEYS = {
    "departments": "department_id",
    "employees": "employee_id",
    "attendance-logs": "attendance_id",
    "leave-requests": "leave_request_id",
    "employee-requests": "request_id",
    "tasks": "task_id",
    "task-changes": "task_change_id",
    "meetings": "meeting_id",
    "meeting-participants": "participant_id",
    "feedback-events": "feedback_id",
    "performance-reviews": "review_id",
    "complaints": "complaint_id",
    "surveys": "survey_id",
    "survey-questions": "question_id",
    "survey-answers": "answer_id"
  };

  const RESOURCE_LABELS = {
    "departments": "Departmanlar (departments)",
    "employees": "Çalışanlar (employees)",
    "attendance-logs": "Giriş-Çıkış (attendance_logs)",
    "leave-requests": "İzin Talepleri (leave_requests)",
    "employee-requests": "Çalışan Talepleri (employee_requests)",
    "tasks": "Görevler (tasks)",
    "task-changes": "Görev Değişiklikleri (task_changes)",
    "meetings": "Toplantılar (meetings)",
    "meeting-participants": "Toplantı Katılımcıları (meeting_participants)",
    "feedback-events": "Geri Bildirimler (feedback_events)",
    "performance-reviews": "Performans (performance_reviews)",
    "complaints": "Şikâyetler (complaints)",
    "surveys": "Anketler (surveys)",
    "survey-questions": "Anket Soruları (survey_questions)",
    "survey-answers": "Anket Yanıtları (survey_answers)"
  };

  const RECORD_TEMPLATES = {
    "departments": { name: "Kalite Kontrol" },
    "attendance-logs": { employee_id: 33, work_date: "2025-12-01", check_in: "09:00:00", check_out: "20:30:00" },
    "leave-requests": { employee_id: 33, leave_type: "annual", start_date: "2025-12-10", end_date: "2025-12-12", requested_at: "2025-12-01T10:00:00", status: "rejected", decided_by: 10, decided_at: "2025-12-08T15:00:00", decision_note: "İş yoğunluğu" },
    "employee-requests": { requester_id: 33, recipient_id: 10, request_type: "approval", priority: "high", created_at: "2025-12-02T09:30:00", seen_at: null, first_response_at: null, resolved_at: null, outcome: null },
    "tasks": { title: "Acil Rapor Hazırlığı", assigned_to: 33, assigned_by: 10, assigned_at: "2025-12-02T20:15:00", due_at: "2025-12-03T12:00:00", completed_at: null, priority: "urgent", estimated_hours: 8.0, actual_hours: null, status: "open" },
    "task-changes": { task_id: 1, changed_by: 10, change_type: "priority_increased", old_due_at: null, new_due_at: null, changed_at: "2025-12-02T21:00:00" },
    "meetings": { title: "Haftalık Ekip Toplantısı", meeting_type: "team", organizer_id: 10, starts_at: "2025-12-08T10:00:00", duration_minutes: 45 },
    "meeting-participants": { meeting_id: 1, employee_id: 33, invited_at: "2025-12-08T08:00:00", responded_at: null, removed_at: null, invitation_status: "invited", attended: false },
    "feedback-events": { employee_id: 33, given_by: 10, feedback_type: "criticism", visibility: "team", created_at: "2025-12-04T11:30:00" },
    "performance-reviews": { employee_id: 33, reviewer_id: 10, period_year: 2025, period_quarter: 4, score: 2.5, comment: "Gelişim gerekli.", reviewed_at: "2025-12-18" },
    "complaints": { reporter_id: 33, accused_id: 10, category: "overload", occurred_on: "2025-12-01", reported_at: "2025-12-05T14:00:00", description: "Sürekli mesai dışı acil iş atanıyor.", status: "open", is_anonymous: false }
  };

  // Örnek veriler (yalnızca kullanıcı Demo Modunu açtığında kullanılır)
  const DEMO = {
    months: [
      { employee_id: 33, first_name: "Deniz", last_name: "Kaya", period_month: "2025-03-01", risk_score: 74.20, risk_level: "high" },
      { employee_id: 48, first_name: "Merve", last_name: "Demir", period_month: "2025-03-01", risk_score: 52.65, risk_level: "high" },
      { employee_id: 61, first_name: "Emre", last_name: "Şahin", period_month: "2025-03-01", risk_score: 33.10, risk_level: "high" },
      { employee_id: 19, first_name: "Ayşe", last_name: "Yılmaz", period_month: "2025-03-01", risk_score: 21.40, risk_level: "low" },
      { employee_id: 72, first_name: "Can", last_name: "Öztürk", period_month: "2025-03-01", risk_score: 14.80, risk_level: "low" },
      { employee_id: 84, first_name: "Burcu", last_name: "Çelik", period_month: "2025-03-01", risk_score: 8.40, risk_level: "low" },
      { employee_id: 97, first_name: "Selin", last_name: "Arslan", period_month: "2025-03-01", risk_score: null, risk_level: null }
    ],
    features: {
      overtime_hours: 24.5, weekend_work_days: 3, leave_request_count: 3, decided_leave_count: 3,
      pending_leave_count: 0, leave_rejection_rate: 0.667, leave_decision_hours: 112.0,
      task_count: 19, after_hours_task_rate: 0.421, short_deadline_task_rate: 0.526,
      late_task_rate: 0.35, actual_estimated_effort_ratio: 1.32, deadline_shortening_count: 4,
      priority_increase_count: 3, request_count: 5, answered_request_count: 2,
      unresolved_request_count: 4, unanswered_request_rate: 0.6, average_response_hours: 68.5,
      meeting_access_loss_rate: 0.75, late_invitation_rate: 0.5, feedback_count: 4,
      public_negative_feedback_rate: 0.75, has_performance_review: 1, performance_score: 2.5,
      has_performance_change: 1, performance_score_change: -1.3
    },
    manual: [
      {
        assessment_id: 1, employee_id: 33, period_month: "2025-03-01",
        summary: {
          attendance: { overtime_hours: 12, weekend_work_days: 2 },
          leaves: { requested: 2, decided: 2, rejected: 2, average_decision_hours: 96 },
          tasks: { total: 14, after_hours: 4, short_deadline: 5, completed: 10, late: 3, actual_estimated_effort_ratio: 1.25, deadline_shortenings: 2, priority_increases: 1 },
          requests: { total: 4, answered: 1, unresolved: 3, average_response_hours: 48 },
          meetings: { expected: 4, access_losses: 2, late_invitations: 1 },
          feedback: { total: 3, public_negative: 2 },
          performance: { score: 2.5, previous_score: 3.8 }
        },
        features: {}, risk_score: 68.40, risk_level: "high", status: "scored", source: "manual",
        created_at: "2025-03-20T12:10:00", updated_at: "2025-03-20T12:10:00"
      }
    ],
    departments: [
      { department_id: 1, name: "Genel Müdürlük" },
      { department_id: 2, name: "Yazılım Geliştirme" },
      { department_id: 3, name: "Müşteri Destek" }
    ]
  };

  const state = {
    demoMode: false,
    empOffset: 0,
    empRiskFilter: "all",
    cachedEmpRows: [],
    recOffset: 0,
    recordsLoadedOnce: false,
    currentDetail: null,
    recMode: "create",
    recEditId: null,
    charts: { riskDist: null, topScores: null, featureBars: null }
  };

  const $ = (id) => document.getElementById(id);

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  // Yumuşak sayı artış animasyonu (KPI kartları)
  function animateNumber(el, target) {
    const end = Number(target) || 0;
    const start = Number(el.dataset.val || "0") || 0;
    el.dataset.val = String(end);
    if (start === end) {
      el.textContent = String(end);
      return;
    }
    const duration = 480;
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(start + (end - start) * eased));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(end);
    }
    requestAnimationFrame(step);
  }

  function monthToDate(monthVal) {
    if (!monthVal) return "";
    return monthVal.length === 7 ? `${monthVal}-01` : monthVal;
  }

  function dateToMonth(dateVal) {
    return dateVal ? String(dateVal).slice(0, 7) : "";
  }

  function levelMeta(level) {
    if (level === "high") return { cls: "pill pill-high", text: "Yüksek Risk" };
    if (level === "low") return { cls: "pill pill-low", text: "Düşük Risk" };
    if (level === "medium") return { cls: "pill pill-warn", text: "Orta Risk" };
    return { cls: "pill pill-neutral", text: "Skor Yok" };
  }

  function formatLevelPill(level) {
    const { cls, text } = levelMeta(level);
    return `<span class="${cls}">${text}</span>`;
  }

  function formatScore(score) {
    return score === null || score === undefined ? "—" : Number(score).toFixed(2);
  }

  function formatScoreCell(score) {
    if (score === null || score === undefined) return `<span class="muted">—</span>`;
    const num = Math.max(0, Math.min(100, Number(score)));
    const isHigh = num >= THRESHOLD_SCORE;
    return `
      <span class="score-cell">
        <span>${num.toFixed(2)}</span>
        <span class="mini-bar" aria-hidden="true">
          <span class="mini-bar-fill ${isHigh ? "high" : ""}" style="width:${num}%"></span>
        </span>
      </span>
    `;
  }

  function configureChartsDefaults() {
    if (typeof Chart === "undefined") return;
    Chart.defaults.font.family = '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    Chart.defaults.color = "#64748b";
    Chart.defaults.borderColor = "#e8edf8";
  }

  function chartTooltipOptions() {
    return {
      backgroundColor: "#0f1328",
      titleColor: "#f8fafc",
      bodyColor: "#e2e8f0",
      padding: 11,
      cornerRadius: 10,
      displayColors: true
    };
  }

  async function apiFetch(path, options = {}) {
    const url = API_BASE + path;
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 204) return { ok: true, status: 204, data: null };
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) { json = null; }
    if (!res.ok) {
      const msg = (json && (json.detail || json.error || json.title)) || res.statusText || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.data = json;
      throw err;
    }
    return { ok: true, status: res.status, data: json };
  }

  // ---- Mod Yönetimi ----
  function setDemoMode(enabled) {
    state.demoMode = enabled;
    $("demo-banner").classList.toggle("hidden", !enabled);
    if (enabled) $("offline-banner").classList.add("hidden");
    $("btn-toggle-demo").classList.toggle("demo-on", enabled);
    $("btn-toggle-demo-label").textContent = enabled ? "Demo Modunu Kapat" : "Demo Modunu Aç";
    refreshAll();
  }

  async function refreshAll() {
    loadHealth();
    loadDashboard();
    loadEmployeeMonths();
    loadManualList();
    await loadRecordResources();
    if (state.recordsLoadedOnce || $("tab-records").classList.contains("active")) {
      loadRecords();
    }
  }

  // ---- Navigasyon ----
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll(".nav-item").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
      $("page-title").textContent = TAB_META[tab][0];
      $("page-subtitle").textContent = TAB_META[tab][1];
      if (tab === "records" && !state.recordsLoadedOnce) {
        loadRecords();
      }
    });
  });

  // ---- Sağlık Durumu ----
  function setHealthPill(id, label, val) {
    const el = $(id);
    const cls = val === true ? "pill pill-low" : val === false ? "pill pill-high" : "pill pill-neutral";
    const text = val === true ? "Aktif" : val === false ? "Kapalı" : "—";
    el.className = cls;
    el.innerHTML = `<i class="status-dot"></i>${esc(label)}: ${text}`;
  }

  async function loadHealth() {
    if (state.demoMode) {
      setHealthPill("health-backend", "Backend", true);
      setHealthPill("health-database", "MySQL", true);
      setHealthPill("health-model", "Model", true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/health`);
      const data = await res.json();
      setHealthPill("health-backend", "Backend", Boolean(data.backend));
      setHealthPill("health-database", "MySQL", Boolean(data.database));
      setHealthPill("health-model", "Model", Boolean(data.model));
      $("offline-banner").classList.add("hidden");
    } catch (_) {
      setHealthPill("health-backend", "Backend", false);
      setHealthPill("health-database", "MySQL", false);
      setHealthPill("health-model", "Model", false);
      $("offline-banner").classList.remove("hidden");
    }
  }

  // ---- Dashboard ----
  async function loadDashboard() {
    let months = [];
    let assessments = [];

    if (state.demoMode) {
      months = DEMO.months;
      assessments = DEMO.months
        .filter((m) => m.risk_score !== null)
        .map((m, idx) => ({
          assessment_id: idx + 1,
          employee_id: m.employee_id,
          period_month: m.period_month,
          risk_score: m.risk_score,
          risk_level: m.risk_level,
          created_at: "2025-03-28T10:15:00"
        }));
    } else {
      try {
        const [mRes, aRes] = await Promise.all([
          apiFetch("/api/employee-months?limit=200&offset=0"),
          apiFetch("/api/risk-assessments?limit=200&offset=0")
        ]);
        months = mRes.data || [];
        assessments = aRes.data || [];
      } catch (err) {
        $("dashboard-assessments-body").innerHTML = `<tr><td colspan="7" class="empty-cell">Veri alınamadı: ${esc(err.message)}</td></tr>`;
        return;
      }
    }

    const highCount = assessments.filter((a) => a.risk_level === "high").length;
    const lowCount = assessments.filter((a) => a.risk_level === "low").length;

    animateNumber($("kpi-total-months"), months.length);
    animateNumber($("kpi-scored"), assessments.length);
    animateNumber($("kpi-high"), highCount);
    animateNumber($("kpi-low"), lowCount);
    $("donut-total").textContent = String(assessments.length);

    renderDashboardCharts(assessments, highCount, lowCount);

    const tbody = $("dashboard-assessments-body");
    if (!assessments.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Henüz puanlanmış risk kaydı yok. "Çalışan-Ay Analizi" sekmesinden analiz başlatabilirsiniz.</td></tr>`;
      return;
    }

    tbody.innerHTML = assessments.slice(0, 50).map((a) => `
      <tr>
        <td class="muted">#${esc(a.assessment_id)}</td>
        <td><span class="id-chip">#${esc(a.employee_id)}</span></td>
        <td>${esc(a.period_month)}</td>
        <td>${formatScoreCell(a.risk_score)}</td>
        <td>${formatLevelPill(a.risk_level)}</td>
        <td class="muted">${esc((a.created_at || "").replace("T", " ").slice(0, 16))}</td>
        <td class="col-right"><button class="btn btn-soft btn-sm" data-open-detail="${esc(a.employee_id)}|${esc(a.period_month)}">Detay</button></td>
      </tr>
    `).join("");
  }

  function makeVerticalGradient(ctx, topColor, bottomColor) {
    const grad = ctx.createLinearGradient(0, 0, 0, 260);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    return grad;
  }

  function renderDashboardCharts(assessments, highCount, lowCount) {
    if (typeof Chart === "undefined") return;
    configureChartsDefaults();

    if (state.charts.riskDist) state.charts.riskDist.destroy();
    const donutCtx = $("chart-risk-dist").getContext("2d");
    const hasData = highCount + lowCount > 0;
    state.charts.riskDist = new Chart(donutCtx, {
      type: "doughnut",
      data: {
        labels: hasData ? ["Yüksek Risk", "Düşük Risk"] : ["Veri Yok"],
        datasets: [{
          data: hasData ? [highCount, lowCount] : [1],
          backgroundColor: hasData ? ["#f43f5e", "#10b981"] : ["#e2e8f0"],
          hoverBackgroundColor: hasData ? ["#e11d48", "#059669"] : ["#cbd5e1"],
          borderColor: "#ffffff",
          borderWidth: 4,
          hoverOffset: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        animation: { duration: 650, animateScale: true },
        plugins: {
          legend: {
            position: "bottom",
            labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 9, padding: 16 }
          },
          tooltip: { ...chartTooltipOptions(), enabled: hasData }
        }
      }
    });

    const top = [...assessments].sort((a, b) => Number(b.risk_score) - Number(a.risk_score)).slice(0, 10);
    if (state.charts.topScores) state.charts.topScores.destroy();
    const barCanvas = $("chart-top-scores");
    const barCtx = barCanvas.getContext("2d");
    const highGrad = makeVerticalGradient(barCtx, "#f43f5e", "#fda4af");
    const lowGrad = makeVerticalGradient(barCtx, "#6366f1", "#22d3ee");

    state.charts.topScores = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: top.map((t) => `#${t.employee_id} (${dateToMonth(t.period_month)})`),
        datasets: [
          {
            label: "Risk Skoru (0–100)",
            data: top.map((t) => Number(t.risk_score)),
            backgroundColor: top.map((t) => Number(t.risk_score) >= THRESHOLD_SCORE ? highGrad : lowGrad),
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 2, bottomRight: 2 },
            maxBarThickness: 44
          },
          {
            label: "Eşik (29.43)",
            type: "line",
            data: top.map(() => THRESHOLD_SCORE),
            borderColor: "#1e1b4b",
            borderDash: [6, 5],
            borderWidth: 2,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 650 },
        scales: {
          x: { grid: { display: false } },
          y: { min: 0, max: 100, grid: { color: "#eef2f9" }, border: { display: false } }
        },
        plugins: {
          legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 10, padding: 14 } },
          tooltip: chartTooltipOptions()
        }
      }
    });
  }

  // ---- Çalışan-Ay Analizi ----
  function renderEmployeeTable() {
    const filter = state.empRiskFilter;
    const rows = state.cachedEmpRows.filter((r) => {
      if (filter === "high") return r.risk_level === "high";
      if (filter === "low") return r.risk_level === "low";
      if (filter === "none") return !r.risk_level;
      return true;
    });

    const tbody = $("employees-table-body");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">Seçilen kritere uygun kayıt bulunamadı.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r) => `
      <tr>
        <td><span class="id-chip">#${esc(r.employee_id)}</span></td>
        <td><strong>${esc(r.first_name)} ${esc(r.last_name)}</strong></td>
        <td>${esc(r.period_month)}</td>
        <td>${formatScoreCell(r.risk_score)}</td>
        <td>${formatLevelPill(r.risk_level)}</td>
        <td class="col-right"><button class="btn btn-primary btn-sm" data-open-detail="${esc(r.employee_id)}|${esc(r.period_month)}">Detay / Analiz</button></td>
      </tr>
    `).join("");
  }

  async function loadEmployeeMonths() {
    const empId = $("filter-emp-id").value.trim();
    const month = monthToDate($("filter-emp-month").value);
    const limit = Number($("filter-emp-limit").value);
    const page = Math.floor(state.empOffset / limit) + 1;
    $("emp-page-info").textContent = `Sayfa ${page}`;

    if (state.demoMode) {
      state.cachedEmpRows = DEMO.months.filter((m) => (!empId || String(m.employee_id) === empId));
    } else {
      const qs = new URLSearchParams({ limit: String(limit), offset: String(state.empOffset) });
      if (empId) qs.set("employee_id", empId);
      if (month) qs.set("period_month", month);
      try {
        const res = await apiFetch(`/api/employee-months?${qs.toString()}`);
        state.cachedEmpRows = res.data || [];
      } catch (err) {
        state.cachedEmpRows = [];
        $("employees-table-body").innerHTML = `<tr><td colspan="6" class="empty-cell">Hata: ${esc(err.message)}</td></tr>`;
        return;
      }
    }

    renderEmployeeTable();
  }

  document.querySelectorAll("[data-risk-filter]").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.empRiskFilter = chip.dataset.riskFilter;
      document.querySelectorAll("[data-risk-filter]").forEach((c) => c.classList.toggle("active", c === chip));
      renderEmployeeTable();
    });
  });

  async function openDetailModal(employeeId, periodMonth) {
    state.currentDetail = { employeeId: Number(employeeId), periodMonth };
    $("modal-title").textContent = `Çalışan #${employeeId} — ${periodMonth}`;
    $("modal-subtitle").textContent = "Operasyonel özellikler ve risk skoru";
    $("modal-status-msg").classList.add("hidden");
    $("detail-modal").classList.remove("hidden");

    let summary = null;
    if (state.demoMode) {
      const found = DEMO.months.find((m) => m.employee_id === Number(employeeId));
      summary = {
        employee_id: Number(employeeId),
        period_month: periodMonth,
        features: DEMO.features,
        assessment: found && found.risk_score !== null ? { risk_score: found.risk_score, risk_level: found.risk_level, created_at: "2025-03-28T10:15:00" } : null
      };
    } else {
      try {
        const res = await apiFetch(`/api/employee-months/${employeeId}/${periodMonth}`);
        summary = res.data;
      } catch (err) {
        showModalMsg(`Detay alınamadı: ${err.message}`, "error");
        return;
      }
    }

    renderDetailSummary(summary);
  }

  function renderDetailSummary(summary) {
    const a = summary.assessment;
    const score = a ? Number(a.risk_score) : null;
    $("modal-score-value").textContent = formatScore(score);

    const lvlEl = $("modal-score-level");
    const meta = levelMeta(a ? a.risk_level : null);
    lvlEl.className = meta.cls;
    lvlEl.textContent = meta.text;

    $("modal-score-meta").textContent = a ? `Son kayıt: ${(a.created_at || "").replace("T", " ").slice(0, 16)}` : "Bu dönem için henüz kaydedilmiş tahmin yok.";

    const bar = $("modal-score-bar");
    bar.style.width = `${score !== null ? Math.min(100, Math.max(0, score)) : 0}%`;
    bar.classList.toggle("high", score !== null && score >= THRESHOLD_SCORE);

    const features = summary.features || {};
    $("modal-features-container").innerHTML = FEATURE_GROUPS.map(([cat, color, items]) => `
      <div class="feature-cat" style="--feat-accent:${color}">
        <h5>${esc(cat)}</h5>
        ${items.map(([key, label]) => `
          <div class="feature-row">
            <span class="muted">${esc(label)}</span>
            <strong>${esc(features[key] ?? 0)}</strong>
          </div>
        `).join("")}
      </div>
    `).join("");

    renderFeatureBarChart(features);
  }

  function renderFeatureBarChart(features) {
    if (typeof Chart === "undefined") return;
    configureChartsDefaults();
    if (state.charts.featureBars) state.charts.featureBars.destroy();
    const rateKeys = [
      ["leave_rejection_rate", "İzin Ret"],
      ["after_hours_task_rate", "Mesai Dışı"],
      ["short_deadline_task_rate", "Dar Süre"],
      ["late_task_rate", "Geciken Görev"],
      ["unanswered_request_rate", "Cevapsız Talep"],
      ["meeting_access_loss_rate", "Dışlanma"],
      ["late_invitation_rate", "Geç Davet"],
      ["public_negative_feedback_rate", "Açık Eleştiri"]
    ];
    const values = rateKeys.map(([key]) => Number(((features[key] || 0) * 100).toFixed(1)));
    const colors = values.map((v) => v >= 55 ? "#f43f5e" : v >= 30 ? "#f59e0b" : "#06b6d4");

    state.charts.featureBars = new Chart($("chart-feature-bars"), {
      type: "bar",
      data: {
        labels: rateKeys.map(([, label]) => label),
        datasets: [{
          label: "Oran (%)",
          data: values,
          backgroundColor: colors,
          borderRadius: { topLeft: 7, topRight: 7, bottomLeft: 2, bottomRight: 2 },
          maxBarThickness: 40
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 550 },
        scales: {
          x: { grid: { display: false } },
          y: { min: 0, max: 100, grid: { color: "#eef2f9" }, border: { display: false } }
        },
        plugins: {
          legend: { display: false },
          tooltip: chartTooltipOptions()
        }
      }
    });
  }

  function showModalMsg(text, type = "info") {
    const el = $("modal-status-msg");
    el.className = `inline-msg ${type}`;
    el.textContent = text;
    el.classList.remove("hidden");
  }

  async function runEmployeeAnalysis() {
    if (!state.currentDetail) return;
    const { employeeId, periodMonth } = state.currentDetail;

    if (state.demoMode) {
      showModalMsg("Demo modunda simüle edildi: skor güncellendi (64.50 — Yüksek Risk).", "success");
      const found = DEMO.months.find((m) => m.employee_id === employeeId);
      if (found) { found.risk_score = 64.50; found.risk_level = "high"; }
      renderDetailSummary({ features: DEMO.features, assessment: { risk_score: 64.50, risk_level: "high", created_at: new Date().toISOString() } });
      loadEmployeeMonths();
      loadDashboard();
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/risk-assessments/${employeeId}/${periodMonth}`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.status === "scored") {
        showModalMsg(`Analiz tamamlandı: Skor ${formatScore(data.risk_score)} (${data.risk_level}).`, "success");
        await openDetailModal(employeeId, periodMonth);
        loadEmployeeMonths();
        loadDashboard();
      } else if (res.status === 422 || data.status === "no_features") {
        showModalMsg("Bu çalışan ve ay için operasyonel gözlem bulunamadı (no_features).", "error");
      } else {
        showModalMsg(`Analiz çalıştırılamadı (${data.status || res.status}). Model servisini kontrol edin.`, "error");
      }
    } catch (err) {
      showModalMsg(`Bağlantı hatası: ${err.message}`, "error");
    }
  }

  // ---- Manuel Risk Simülatörü ----
  $("m-has-perf").addEventListener("change", (e) => {
    $("perf-fields").classList.toggle("hidden", !e.target.checked);
  });

  function applyManualPreset(kind) {
    if (kind === "high") {
      $("m-overtime").value = 26;
      $("m-weekend").value = 3;
      $("m-leave-req").value = 3;
      $("m-leave-dec").value = 3;
      $("m-leave-rej").value = 2;
      $("m-leave-hours").value = 110;
      $("m-task-total").value = 19;
      $("m-task-after").value = 8;
      $("m-task-short").value = 10;
      $("m-task-comp").value = 12;
      $("m-task-late").value = 5;
      $("m-task-effort").value = 1.35;
      $("m-task-shorten").value = 4;
      $("m-task-prio").value = 3;
      $("m-req-total").value = 5;
      $("m-req-ans").value = 2;
      $("m-req-unres").value = 4;
      $("m-req-hours").value = 72;
      $("m-meet-exp").value = 4;
      $("m-meet-loss").value = 3;
      $("m-meet-late").value = 1;
      $("m-fb-total").value = 4;
      $("m-fb-neg").value = 3;
      $("m-has-perf").checked = true;
      $("perf-fields").classList.remove("hidden");
      $("m-perf-score").value = 2.4;
      $("m-perf-prev").value = 3.8;
      showToast("Yüksek riskli örnek değerler dolduruldu.");
    } else {
      $("m-overtime").value = 3;
      $("m-weekend").value = 0;
      $("m-leave-req").value = 1;
      $("m-leave-dec").value = 1;
      $("m-leave-rej").value = 0;
      $("m-leave-hours").value = 8;
      $("m-task-total").value = 9;
      $("m-task-after").value = 0;
      $("m-task-short").value = 1;
      $("m-task-comp").value = 8;
      $("m-task-late").value = 0;
      $("m-task-effort").value = 1.0;
      $("m-task-shorten").value = 0;
      $("m-task-prio").value = 0;
      $("m-req-total").value = 2;
      $("m-req-ans").value = 2;
      $("m-req-unres").value = 0;
      $("m-req-hours").value = 4.5;
      $("m-meet-exp").value = 4;
      $("m-meet-loss").value = 0;
      $("m-meet-late").value = 0;
      $("m-fb-total").value = 2;
      $("m-fb-neg").value = 0;
      $("m-has-perf").checked = false;
      $("perf-fields").classList.add("hidden");
      $("m-perf-score").value = "";
      $("m-perf-prev").value = "";
      showToast("Normal çalışma profili dolduruldu.");
    }
  }

  $("btn-preset-low").addEventListener("click", () => applyManualPreset("low"));
  $("btn-preset-high").addEventListener("click", () => applyManualPreset("high"));

  function numVal(id) {
    const raw = $(id).value.trim();
    return raw === "" ? null : Number(raw);
  }

  function buildManualPayload() {
    const employeeId = numVal("manual-employee-id");
    const periodMonth = monthToDate($("manual-period-month").value);
    if (!employeeId || !periodMonth) throw new Error("Çalışan ID ve dönem ayı zorunludur.");

    const leaveDec = numVal("m-leave-dec") ?? 0;
    const leaveHours = numVal("m-leave-hours");
    const taskComp = numVal("m-task-comp") ?? 0;
    const taskEffort = numVal("m-task-effort");
    const reqAns = numVal("m-req-ans") ?? 0;
    const reqHours = numVal("m-req-hours");

    if (leaveDec > 0 && leaveHours === null) throw new Error("Karar verilen izin > 0 ise ort. karar saati girilmelidir.");
    if (taskComp > 0 && taskEffort === null) throw new Error("Tamamlanan görev > 0 ise efor oranı girilmelidir.");
    if (reqAns > 0 && reqHours === null) throw new Error("Yanıtlanan talep > 0 ise ort. yanıt saati girilmelidir.");

    const summary = {
      attendance: {
        overtime_hours: numVal("m-overtime") ?? 0,
        weekend_work_days: numVal("m-weekend") ?? 0
      },
      leaves: {
        requested: numVal("m-leave-req") ?? 0,
        decided: leaveDec,
        rejected: numVal("m-leave-rej") ?? 0,
        average_decision_hours: leaveDec > 0 ? leaveHours : null
      },
      tasks: {
        total: numVal("m-task-total") ?? 0,
        after_hours: numVal("m-task-after") ?? 0,
        short_deadline: numVal("m-task-short") ?? 0,
        completed: taskComp,
        late: numVal("m-task-late") ?? 0,
        actual_estimated_effort_ratio: taskComp > 0 ? taskEffort : null,
        deadline_shortenings: numVal("m-task-shorten") ?? 0,
        priority_increases: numVal("m-task-prio") ?? 0
      },
      requests: {
        total: numVal("m-req-total") ?? 0,
        answered: reqAns,
        unresolved: numVal("m-req-unres") ?? 0,
        average_response_hours: reqAns > 0 ? reqHours : null
      },
      meetings: {
        expected: numVal("m-meet-exp") ?? 0,
        access_losses: numVal("m-meet-loss") ?? 0,
        late_invitations: numVal("m-meet-late") ?? 0
      },
      feedback: {
        total: numVal("m-fb-total") ?? 0,
        public_negative: numVal("m-fb-neg") ?? 0
      }
    };

    if ($("m-has-perf").checked) {
      const score = numVal("m-perf-score");
      if (score === null) throw new Error("Performans değerlendirmesi işaretli ise puan (1–5) girilmelidir.");
      summary.performance = { score, previous_score: numVal("m-perf-prev") };
    }

    return { employee_id: employeeId, period_month: periodMonth, summary };
  }

  $("manual-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("manual-result-box");
    try {
      const payload = buildManualPayload();
      const editId = $("manual-editing-id").value;
      let result = null;

      if (state.demoMode) {
        const fakeScore = Math.min(98, Number(((payload.summary.attendance.overtime_hours * 1.6) + (payload.summary.meetings.access_losses * 12) + (payload.summary.feedback.public_negative * 10) + 10).toFixed(2)));
        result = {
          assessment_id: editId ? Number(editId) : DEMO.manual.length + 1,
          ...payload,
          features: DEMO.features,
          risk_score: fakeScore,
          risk_level: fakeScore >= THRESHOLD_SCORE ? "high" : "low",
          status: "scored",
          updated_at: new Date().toISOString()
        };
        if (editId) {
          const i = DEMO.manual.findIndex((x) => x.assessment_id === Number(editId));
          if (i >= 0) DEMO.manual[i] = result;
        } else {
          DEMO.manual.unshift(result);
        }
      } else {
        const path = editId ? `/api/manual-analyses/${editId}` : "/api/manual-analyses";
        const method = editId ? "PUT" : "POST";
        const res = await apiFetch(path, { method, body: JSON.stringify(payload) });
        result = res.data;
      }

      const pct = result.risk_score !== null && result.risk_score !== undefined ? Math.min(100, Math.max(0, Number(result.risk_score))) : 0;
      const isHigh = result.risk_level === "high";
      box.classList.remove("hidden");
      box.innerHTML = `
        <div class="score-hero">
          <div>
            <span class="muted tiny">Analiz Sonucu · ID #${esc(result.assessment_id)}</span>
            <div class="score-line">
              <strong>${formatScore(result.risk_score)}</strong>
              ${formatLevelPill(result.risk_level)}
              <span class="pill pill-neutral">Durum: ${esc(result.status)}</span>
            </div>
          </div>
          <span class="id-chip">Çalışan #${esc(result.employee_id)} · ${esc(result.period_month)}</span>
        </div>
        <div class="threshold-meter" style="margin-top:10px;">
          <div class="meter-track">
            <div class="meter-fill ${isHigh ? "high" : ""}" style="width:${pct}%"></div>
            <div class="meter-threshold" style="left:29.43%"></div>
          </div>
        </div>
      `;
      resetManualEditMode();
      loadManualList();
      showToast(editId ? "Manuel analiz güncellendi." : "Manuel analiz kaydedildi.");
    } catch (err) {
      box.classList.remove("hidden");
      box.innerHTML = `<div class="inline-msg error" style="margin:0;">${esc(err.message)}</div>`;
    }
  });

  function resetManualEditMode() {
    $("manual-editing-id").value = "";
    $("manual-form-title").textContent = "Yeni Manuel Risk Simülasyonu";
    $("btn-manual-submit").textContent = "Kaydet ve Puanla";
    $("btn-manual-cancel-edit").classList.add("hidden");
  }

  $("btn-manual-cancel-edit").addEventListener("click", resetManualEditMode);

  function fillManualForm(item) {
    const s = item.summary || {};
    $("manual-editing-id").value = item.assessment_id;
    $("manual-form-title").textContent = `Manuel Analizi Düzenle (#${item.assessment_id})`;
    $("btn-manual-submit").textContent = "Güncelle ve Yeniden Puanla";
    $("btn-manual-cancel-edit").classList.remove("hidden");

    $("manual-employee-id").value = item.employee_id;
    $("manual-period-month").value = dateToMonth(item.period_month);
    $("m-overtime").value = s.attendance?.overtime_hours ?? 0;
    $("m-weekend").value = s.attendance?.weekend_work_days ?? 0;
    $("m-leave-req").value = s.leaves?.requested ?? 0;
    $("m-leave-dec").value = s.leaves?.decided ?? 0;
    $("m-leave-rej").value = s.leaves?.rejected ?? 0;
    $("m-leave-hours").value = s.leaves?.average_decision_hours ?? "";
    $("m-task-total").value = s.tasks?.total ?? 0;
    $("m-task-after").value = s.tasks?.after_hours ?? 0;
    $("m-task-short").value = s.tasks?.short_deadline ?? 0;
    $("m-task-comp").value = s.tasks?.completed ?? 0;
    $("m-task-late").value = s.tasks?.late ?? 0;
    $("m-task-effort").value = s.tasks?.actual_estimated_effort_ratio ?? "";
    $("m-task-shorten").value = s.tasks?.deadline_shortenings ?? 0;
    $("m-task-prio").value = s.tasks?.priority_increases ?? 0;
    $("m-req-total").value = s.requests?.total ?? 0;
    $("m-req-ans").value = s.requests?.answered ?? 0;
    $("m-req-unres").value = s.requests?.unresolved ?? 0;
    $("m-req-hours").value = s.requests?.average_response_hours ?? "";
    $("m-meet-exp").value = s.meetings?.expected ?? 0;
    $("m-meet-loss").value = s.meetings?.access_losses ?? 0;
    $("m-meet-late").value = s.meetings?.late_invitations ?? 0;
    $("m-fb-total").value = s.feedback?.total ?? 0;
    $("m-fb-neg").value = s.feedback?.public_negative ?? 0;

    const hasPerf = Boolean(s.performance);
    $("m-has-perf").checked = hasPerf;
    $("perf-fields").classList.toggle("hidden", !hasPerf);
    $("m-perf-score").value = hasPerf ? (s.performance.score ?? "") : "";
    $("m-perf-prev").value = hasPerf ? (s.performance.previous_score ?? "") : "";
    $("manual-form").scrollIntoView({ behavior: "smooth" });
  }

  let cachedManualList = [];

  async function loadManualList() {
    const empId = $("manual-list-emp").value.trim();
    if (state.demoMode) {
      cachedManualList = DEMO.manual.filter((m) => !empId || String(m.employee_id) === empId);
    } else {
      try {
        const qs = new URLSearchParams({ limit: "100", offset: "0" });
        if (empId) qs.set("employee_id", empId);
        const res = await apiFetch(`/api/manual-analyses?${qs.toString()}`);
        cachedManualList = res.data || [];
      } catch (err) {
        $("manual-list-body").innerHTML = `<tr><td colspan="8" class="empty-cell">Hata: ${esc(err.message)}</td></tr>`;
        return;
      }
    }

    const tbody = $("manual-list-body");
    if (!cachedManualList.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">Kayıtlı manuel analiz bulunamadı.</td></tr>`;
      return;
    }

    tbody.innerHTML = cachedManualList.map((m) => `
      <tr>
        <td class="muted">#${esc(m.assessment_id)}</td>
        <td><span class="id-chip">#${esc(m.employee_id)}</span></td>
        <td>${esc(m.period_month)}</td>
        <td>${formatScoreCell(m.risk_score)}</td>
        <td>${formatLevelPill(m.risk_level)}</td>
        <td><span class="pill ${m.status === "scored" ? "pill-low" : "pill-warn"}">${esc(m.status)}</span></td>
        <td class="muted">${esc((m.updated_at || "").replace("T", " ").slice(0, 16))}</td>
        <td class="col-right">
          <button class="btn btn-outline btn-sm" data-edit-manual="${esc(m.assessment_id)}">Düzenle</button>
          <button class="btn btn-danger btn-sm" data-del-manual="${esc(m.assessment_id)}">Sil</button>
        </td>
      </tr>
    `).join("");
  }

  // ---- Kayıt Yönetimi (CRUD) ----
  async function loadRecordResources() {
    let resources = Object.keys(PRIMARY_KEYS);
    if (!state.demoMode) {
      try {
        const res = await apiFetch("/api/records");
        if (Array.isArray(res.data) && res.data.length) resources = res.data;
      } catch (_) { /* varsayılan liste kullanılır */ }
    }
    const sel = $("rec-resource");
    const prev = sel.value;
    sel.innerHTML = resources.map((r) => `<option value="${esc(r)}">${esc(RESOURCE_LABELS[r] || r)}</option>`).join("");
    if (resources.includes(prev)) sel.value = prev;
  }

  let cachedRecords = [];

  async function loadRecords() {
    state.recordsLoadedOnce = true;
    const resource = $("rec-resource").value || "departments";
    const limit = Number($("rec-limit").value);
    const page = Math.floor(state.recOffset / limit) + 1;
    $("rec-page-info").textContent = `Sayfa ${page}`;
    $("rec-table-title").textContent = RESOURCE_LABELS[resource] || resource;

    if (state.demoMode) {
      cachedRecords = resource === "departments" ? DEMO.departments : [];
    } else {
      try {
        const res = await apiFetch(`/api/records/${resource}?limit=${limit}&offset=${state.recOffset}`);
        cachedRecords = res.data || [];
      } catch (err) {
        $("rec-table-head").innerHTML = "";
        $("rec-table-body").innerHTML = `<tr><td class="empty-cell">Hata: ${esc(err.message)}</td></tr>`;
        return;
      }
    }

    if (!cachedRecords.length) {
      $("rec-table-head").innerHTML = "";
      const msg = state.demoMode && resource !== "departments"
        ? "Demo modunda örnek kayıtlar yalnızca Departmanlar tablosunda bulunur. Diğer tablolar canlı MySQL bağlantısıyla yüklenir."
        : "Bu tabloda gösterilecek kayıt bulunamadı.";
      $("rec-table-body").innerHTML = `<tr><td class="empty-cell">${msg}</td></tr>`;
      return;
    }

    const cols = Object.keys(cachedRecords[0]);
    const pk = PRIMARY_KEYS[resource] || cols[0];
    $("rec-table-head").innerHTML = `<tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}<th class="col-right">İşlem</th></tr>`;
    $("rec-table-body").innerHTML = cachedRecords.map((row) => `
      <tr>
        ${cols.map((c) => {
          const val = row[c] === null || row[c] === undefined ? "—" : String(row[c]);
          const short = val.length > 48 ? `${val.slice(0, 48)}…` : val;
          return `<td title="${esc(val)}">${esc(short)}</td>`;
        }).join("")}
        <td class="col-right">
          <button class="btn btn-outline btn-sm" data-edit-rec="${esc(row[pk])}">Düzenle</button>
          <button class="btn btn-danger btn-sm" data-del-rec="${esc(row[pk])}">Sil</button>
        </td>
      </tr>
    `).join("");
  }

  function openRecordModal(mode, row = null) {
    const resource = $("rec-resource").value;
    state.recMode = mode;
    const pk = PRIMARY_KEYS[resource];
    state.recEditId = row ? row[pk] : null;
    $("rec-modal-error").classList.add("hidden");

    if (mode === "create") {
      $("rec-modal-title").textContent = `Yeni Kayıt: ${resource}`;
      $("rec-modal-hint").textContent = "Veritabanı sütun adlarıyla (snake_case) geçerli bir JSON gövdesi girin.";
      $("rec-json-input").value = JSON.stringify(RECORD_TEMPLATES[resource] || {}, null, 2);
    } else {
      $("rec-modal-title").textContent = `Düzenle: ${resource} #${state.recEditId}`;
      $("rec-modal-hint").textContent = "Yalnızca güncellenecek alanları düzenleyin (birincil anahtar otomatik çıkarılır).";
      const copy = { ...row };
      delete copy[pk];
      $("rec-json-input").value = JSON.stringify(copy, null, 2);
    }
    $("rec-modal").classList.remove("hidden");
  }

  function renderMutationAnalyses(analyses) {
    const box = $("rec-mutation-result");
    if (!analyses || !analyses.length) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    box.innerHTML = `
      <div class="card-header" style="margin-bottom:10px;">
        <h3>Otomatik Yeniden Hesaplama Sonuçları</h3>
      </div>
      <div class="health-strip">
        ${analyses.map((a) => `
          <span class="pill ${a.status === "scored" ? (a.risk_level === "high" ? "pill-high" : "pill-low") : "pill-warn"}">
            #${esc(a.employee_id)} · ${esc(a.period_month)} → ${esc(a.status)}${a.risk_score !== null && a.risk_score !== undefined ? ` (${formatScore(a.risk_score)})` : ""}
          </span>
        `).join("")}
      </div>
    `;
  }

  $("btn-rec-save").addEventListener("click", async () => {
    const resource = $("rec-resource").value;
    const errEl = $("rec-modal-error");
    let bodyObj;
    try {
      bodyObj = JSON.parse($("rec-json-input").value);
    } catch (_) {
      errEl.textContent = "Geçersiz JSON formatı.";
      errEl.classList.remove("hidden");
      return;
    }

    if (state.demoMode) {
      $("rec-modal").classList.add("hidden");
      showToast("Demo modunda kayıt değişikliği simüle edildi.");
      return;
    }

    try {
      const path = state.recMode === "create" ? `/api/records/${resource}` : `/api/records/${resource}/${state.recEditId}`;
      const method = state.recMode === "create" ? "POST" : "PATCH";
      const res = await apiFetch(path, { method, body: JSON.stringify(bodyObj) });
      $("rec-modal").classList.add("hidden");
      renderMutationAnalyses(res.data?.analyses);
      showToast("Kayıt kaydedildi.");
      loadRecords();
      loadDashboard();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  });

  // ---- Global Click & Klavye Dinleyicileri ----
  document.addEventListener("click", async (e) => {
    const detailBtn = e.target.closest("[data-open-detail]");
    if (detailBtn) {
      const [id, month] = detailBtn.dataset.openDetail.split("|");
      openDetailModal(id, month);
      return;
    }

    const editManual = e.target.closest("[data-edit-manual]");
    if (editManual) {
      const id = Number(editManual.dataset.editManual);
      const item = cachedManualList.find((m) => m.assessment_id === id);
      if (item) fillManualForm(item);
      return;
    }

    const delManual = e.target.closest("[data-del-manual]");
    if (delManual) {
      const id = Number(delManual.dataset.delManual);
      if (!confirm(`#${id} numaralı manuel analiz silinsin mi?`)) return;
      if (state.demoMode) {
        DEMO.manual = DEMO.manual.filter((m) => m.assessment_id !== id);
        loadManualList();
        showToast("Demo kaydı silindi.");
        return;
      }
      try {
        await apiFetch(`/api/manual-analyses/${id}`, { method: "DELETE" });
        loadManualList();
        showToast("Manuel analiz silindi.");
      } catch (err) {
        showToast(`Silinemedi: ${err.message}`);
      }
      return;
    }

    const editRec = e.target.closest("[data-edit-rec]");
    if (editRec) {
      const resource = $("rec-resource").value;
      const pk = PRIMARY_KEYS[resource];
      const row = cachedRecords.find((r) => String(r[pk]) === editRec.dataset.editRec);
      if (row) openRecordModal("edit", row);
      return;
    }

    const delRec = e.target.closest("[data-del-rec]");
    if (delRec) {
      const resource = $("rec-resource").value;
      const id = delRec.dataset.delRec;
      if (!confirm(`${resource} #${id} kaydı silinsin mi?`)) return;
      if (state.demoMode) { showToast("Demo modunda silme simüle edildi."); return; }
      try {
        const res = await apiFetch(`/api/records/${resource}/${id}`, { method: "DELETE" });
        renderMutationAnalyses(res.data?.analyses);
        loadRecords();
        loadDashboard();
        showToast("Kayıt silindi.");
      } catch (err) {
        showToast(`Silinemedi: ${err.message}`);
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      $("detail-modal").classList.add("hidden");
      $("rec-modal").classList.add("hidden");
    }
  });

  $("btn-toggle-demo").addEventListener("click", () => setDemoMode(!state.demoMode));
  $("btn-enter-demo-inline").addEventListener("click", () => setDemoMode(true));
  $("btn-exit-demo").addEventListener("click", () => setDemoMode(false));
  $("btn-refresh-health").addEventListener("click", loadHealth);
  $("btn-dash-refresh").addEventListener("click", loadDashboard);
  $("btn-run-analysis").addEventListener("click", runEmployeeAnalysis);

  $("btn-emp-search").addEventListener("click", () => { state.empOffset = 0; loadEmployeeMonths(); });
  $("btn-emp-clear").addEventListener("click", () => {
    $("filter-emp-id").value = "";
    $("filter-emp-month").value = "";
    state.empRiskFilter = "all";
    document.querySelectorAll("[data-risk-filter]").forEach((c) => c.classList.toggle("active", c.dataset.riskFilter === "all"));
    state.empOffset = 0;
    loadEmployeeMonths();
  });
  $("btn-emp-prev").addEventListener("click", () => {
    const limit = Number($("filter-emp-limit").value);
    state.empOffset = Math.max(0, state.empOffset - limit);
    loadEmployeeMonths();
  });
  $("btn-emp-next").addEventListener("click", () => {
    state.empOffset += Number($("filter-emp-limit").value);
    loadEmployeeMonths();
  });

  $("btn-manual-list-refresh").addEventListener("click", loadManualList);

  $("btn-rec-load").addEventListener("click", () => { state.recOffset = 0; loadRecords(); });
  $("btn-rec-new").addEventListener("click", () => openRecordModal("create"));
  $("rec-resource").addEventListener("change", () => { state.recOffset = 0; loadRecords(); });
  $("btn-rec-prev").addEventListener("click", () => {
    const limit = Number($("rec-limit").value);
    state.recOffset = Math.max(0, state.recOffset - limit);
    loadRecords();
  });
  $("btn-rec-next").addEventListener("click", () => {
    state.recOffset += Number($("rec-limit").value);
    loadRecords();
  });

  $("modal-close").addEventListener("click", () => $("detail-modal").classList.add("hidden"));
  $("rec-modal-close").addEventListener("click", () => $("rec-modal").classList.add("hidden"));
  document.querySelectorAll(".modal-backdrop").forEach((b) => {
    b.addEventListener("click", () => b.closest(".modal").classList.add("hidden"));
  });

  // İlk Yükleme
  refreshAll();
})();
