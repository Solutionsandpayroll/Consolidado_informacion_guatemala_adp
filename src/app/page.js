"use client";

import { useEffect, useRef, useState } from "react";

const fmt = new Intl.NumberFormat("es-GT", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SECTION_LABELS = {
  nomina: "Nómina",
  empleador: "Costo Empleador",
  otros: "Otros Costos",
  total: "Total Quetzales",
};

const MONTH_OPTIONS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export default function Home() {
  const [isHelpExpanded, setIsHelpExpanded] = useState(false);
  const [activeModule, setActiveModule] = useState("consulta");
  const [year, setYear] = useState(0);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedConcepts, setSelectedConcepts] = useState([]);
  const [deductions, setDeductions] = useState({});
  const [yearFilter, setYearFilter] = useState("");

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    const id = query.trim();
    if (!id) return;
    setLoading(true);
    setError("");
    setResult(null);
    setSelectedConcepts([]);
    setDeductions({});
    setYearFilter("");
    try {
      const res = await fetch(`/api/employees/${encodeURIComponent(id)}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "No se pudo obtener la información");
      } else {
        setResult(json);
      }
    } catch {
      setError("Error de conexión al buscar el empleado");
    } finally {
      setLoading(false);
    }
  };

  const dataYears = [...new Set((result?.periods ?? []).map((p) => p.split(" ").pop()))].filter(
    (y) => /^\d{4}$/.test(y)
  );

  const displayedPeriods =
    result && yearFilter
      ? result.periods.filter((p) => p.endsWith(` ${yearFilter}`))
      : result?.periods ?? [];

  const hasFilter = selectedConcepts.length > 0;
  const pass = (c) => !hasFilter || selectedConcepts.includes(c.key);

  const netOf = (c) => {
    const base = yearFilter
      ? displayedPeriods.reduce((a, p) => a + (c.byPeriod[p] ?? 0), 0)
      : c.total;
    return base;
  };

  const deductionOf = (key) => parseFloat(String(deductions[key] ?? "").replace(/,/g, ".")) || 0;

  const generalConcepts = result
    ? result.concepts.filter((c) => (c.windowType ?? "none") === "none" && pass(c))
    : [];

  const visibleConcepts = generalConcepts.map((c) => ({ ...c, netTotal: netOf(c) }));

  const windowConcepts = result
    ? result.concepts
        .filter((c) => (c.windowType ?? "none") !== "none" && pass(c))
        .map((c) => {
          const isLoop = c.windowType === "aguinaldo" || c.windowType === "bono14";
          const periods = isLoop ? (c.conceptPeriods ?? []) : displayedPeriods;
          const total = periods.reduce((a, p) => a + (c.byPeriod[p] ?? 0), 0);
          return { ...c, tablePeriods: periods, netTotal: total };
        })
    : [];

  const grandTotal = visibleConcepts.reduce(
    (acc, c) => acc + c.netTotal - (hasFilter ? deductionOf(c.key) : 0),
    0
  );

  const periodTotals = displayedPeriods.reduce((acc, p) => {
    acc[p] = visibleConcepts.reduce((a, c) => a + (c.byPeriod[p] ?? 0), 0);
    return acc;
  }, {});

  const toggleConcept = (key) => {
    setDeductions((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSelectedConcepts((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const sectionsShown = [];
  const rowsBySection = {};
  for (const c of visibleConcepts) {
    if (!rowsBySection[c.section]) {
      rowsBySection[c.section] = [];
      sectionsShown.push(c.section);
    }
    rowsBySection[c.section].push(c);
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <div className="header-content">
            <div className="logo-container">
              <div className="logo">
                <img
                  src="/Logo syp.png"
                  alt="Solutions & Payroll Logo"
                  width="60"
                  height="60"
                />
              </div>
              <div className="header-text">
                <h1>Solutions & Payroll</h1>
                <p className="subtitle">Información de Empleados – Aguinaldo</p>
              </div>
            </div>
            <div className="welcome-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Bienvenido, Usuario</span>
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          <div className="help-section">
            <button
              className="help-toggle"
              onClick={() => setIsHelpExpanded(!isHelpExpanded)}
              aria-expanded={isHelpExpanded}
            >
              <div className="help-toggle-header">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <span>¿Cómo usar esta aplicación?</span>
              </div>
              <svg
                className={`chevron ${isHelpExpanded ? "expanded" : ""}`}
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            <div className={`help-content ${isHelpExpanded ? "expanded" : ""}`}>
              <ol className="help-list">
                <li>
                  <span className="step-number">1</span>
                  <div>
                    <strong>Busca al empleado</strong>
                    <p>Escribe el ID EMPLEADO y presiona "Buscar".</p>
                  </div>
                </li>
                <li>
                  <span className="step-number">2</span>
                  <div>
                    <strong>Revisa los totales</strong>
                    <p>Se muestra cada concepto con su suma acumulada. Puedes filtrar por año y por conceptos.</p>
                  </div>
                </li>
                <li>
                  <span className="step-number">3</span>
                  <div>
                    <strong>Deduce y compara</strong>
                    <p>Al filtrar conceptos aparece la columna de deducción individual por concepto.</p>
                  </div>
                </li>
                <li>
                  <span className="step-number">4</span>
                  <div>
                    <strong>Importa quincenas nuevas</strong>
                    <p>Usa la card de importación para subir el Excel, confirma el periodo y listo.</p>
                  </div>
                </li>
              </ol>
            </div>
          </div>

          <nav className="module-tabs" aria-label="Módulos">
            <button
              type="button"
              className={`module-tab ${activeModule === "consulta" ? "active" : ""}`}
              onClick={() => setActiveModule("consulta")}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              Consulta Información
            </button>
            <button
              type="button"
              className={`module-tab ${activeModule === "importar" ? "active" : ""}`}
              onClick={() => setActiveModule("importar")}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              Importar Quincena
            </button>
          </nav>

          {activeModule === "consulta" && (
            <>
              <div className="card">
              <div className="card-header">
                <h2>Consulta de conceptos de nómina</h2>
              <p className="description">
                Busca por ID de empleado para ver sus conceptos acumulados y el detalle por quincena.
              </p>
            </div>
            <div className="card-body">
              <form className="form-section" onSubmit={handleSearch}>
                <div className="form-group">
                  <label className="label" htmlFor="employee-id">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    ID Empleado
                  </label>
                  <input
                    id="employee-id"
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej. 160252393220"
                    className="select-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>

                <button className="btn-primary" type="submit" disabled={loading || !query.trim()}>
                  {loading ? (
                    <svg className="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  )}
                  {loading ? "Buscando..." : "Buscar"}
                </button>
              </form>

              {error && (
                <div className="alert-error">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                  {error}
                </div>
              )}
            </div>
          </div>

          {result && (
            <>
              <div className="card">
                <div className="card-header">
                  <h2>{result.employee.name}</h2>
                  <p className="description">
                    ID: {result.employee.id}
                    {result.employee.dpi ? ` · DPI: ${result.employee.dpi}` : ""}
                  </p>
                </div>
                <div className="card-body">
                  {dataYears.length > 1 && (
                    <div className="year-filter-row">
                      <span className="label-text">Año</span>
                      <div className="concept-chips">
                        <button
                          type="button"
                          className={`chip ${yearFilter === "" ? "active" : ""}`}
                          onClick={() => setYearFilter("")}
                        >
                          Todos
                        </button>
                        {dataYears.map((y) => (
                          <button
                            key={y}
                            type="button"
                            className={`chip ${yearFilter === y ? "active" : ""}`}
                            onClick={() => setYearFilter(y)}
                          >
                            {y}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="filter-row">
                    <div className="filter-label">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                      </svg>
                      <span className="label-text">Filtrar por conceptos</span>
                      {selectedConcepts.length > 0 && (
                        <button
                          type="button"
                          className="chip-clear"
                          onClick={() => {
                            setSelectedConcepts([]);
                            setDeductions({});
                          }}
                        >
                          Limpiar filtro
                        </button>
                      )}
                    </div>
                    <div className="concept-chips">
                      {result.concepts.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          className={`chip ${selectedConcepts.includes(c.key) ? "active" : ""}`}
                          onClick={() => toggleConcept(c.key)}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {windowConcepts.map((c) => (
                <div className="card" key={c.key}>
                  <div className="card-header">
                    <h2>{c.name}</h2>
                    <p className="description">
                      {c.windowLabel ?? "Histórico completo"}
                      {hasFilter ? " · puede deducir un monto individual" : ""}
                    </p>
                  </div>
                  <div className="card-body">
                    <div className="table-wrapper">
                      <table className="results-table">
                        <thead>
                          <tr>
                            <th>Concepto</th>
                            {hasFilter && <th>Deducción</th>}
                            <th>Total</th>
                            {c.tablePeriods.map((p) => (
                              <th key={p}>{p}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>{c.name}</td>
                            {hasFilter && (
                              <td>
                                <input
                                  className="deduction-input"
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  placeholder="0.00"
                                  value={deductions[c.key] ?? ""}
                                  onChange={(e) =>
                                    setDeductions((prev) => ({ ...prev, [c.key]: e.target.value }))
                                  }
                                />
                              </td>
                            )}
                            <td className="total-cell">
                              {fmt.format(
                                c.netTotal - (hasFilter ? deductionOf(c.key) : 0)
                              )}
                            </td>
                            {c.tablePeriods.map((p) => (
                              <td key={p}>
                                {c.byPeriod[p] !== undefined && c.byPeriod[p] !== 0
                                  ? fmt.format(c.byPeriod[p])
                                  : "—"}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                        <tfoot>
                          <tr>
                            <td>TOTAL</td>
                            {hasFilter && (
                              <td className="deduction-sum">{fmt.format(deductionOf(c.key))}</td>
                            )}
                            <td>{fmt.format(c.netTotal - (hasFilter ? deductionOf(c.key) : 0))}</td>
                            {c.tablePeriods.map((p) => (
                              <td key={p}>{fmt.format(c.byPeriod[p] ?? 0)}</td>
                            ))}
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              ))}

              {visibleConcepts.length > 0 && (
                <div className="card">
                  <div className="card-header">
                    <h2>Conceptos generales</h2>
                    <p className="description">
                      Suma del histórico completo de las quincenas importadas.
                    </p>
                  </div>
                  <div className="card-body">
                    <div className="table-wrapper">
                      <table className="results-table">
                        <thead>
                          <tr>
                            <th>Concepto</th>
                            {hasFilter && <th>Deducción</th>}
                            <th>Total</th>
                            {displayedPeriods.map((p) => (
                              <th key={p}>{p}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sectionsShown.map((section) => (
                            <SectionRows
                              key={section}
                              section={section}
                              concepts={rowsBySection[section]}
                              periods={displayedPeriods}
                              hasFilter={hasFilter}
                              deductions={deductions}
                              deductionOf={deductionOf}
                              setDeductionFor={(key, value) =>
                                setDeductions((prev) => ({ ...prev, [key]: value }))
                              }
                            />
                          ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <td>TOTAL</td>
                            {hasFilter && (
                              <td className="deduction-sum">
                                {fmt.format(visibleConcepts.reduce((a, c) => a + deductionOf(c.key), 0))}
                              </td>
                            )}
                            <td>{fmt.format(grandTotal)}</td>
                            {displayedPeriods.map((p) => (
                              <td key={p}>{fmt.format(periodTotals[p])}</td>
                            ))}
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
            </>
          )}

          {activeModule === "importar" && <UploadCard />}
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          {year > 0 && (
            <p>&copy; {year} Solutions &amp; Payroll. Todos los derechos reservados.</p>
          )}
        </div>
      </footer>
    </div>
  );
}

function SectionRows({ section, concepts, periods, hasFilter, deductions, deductionOf, setDeductionFor }) {
  return (
    <>
      <tr className="section-row">
        <td colSpan={periods.length + (hasFilter ? 3 : 2)}>{SECTION_LABELS[section] ?? section}</td>
      </tr>
      {concepts.map((c) => {
        const net = c.netTotal - (hasFilter ? deductionOf(c.key) : 0);
        return (
          <tr key={c.key}>
            <td>{c.name}</td>
            {hasFilter && (
              <td>
                <input
                  className="deduction-input"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={deductions[c.key] ?? ""}
                  onChange={(e) => setDeductionFor(c.key, e.target.value)}
                />
              </td>
            )}
            <td className="total-cell">{fmt.format(net)}</td>
            {periods.map((p) => (
              <td key={p}>
                {c.byPeriod[p] !== undefined && c.byPeriod[p] !== 0
                  ? fmt.format(c.byPeriod[p])
                  : "—"}
              </td>
            ))}
          </tr>
        );
      })}
    </>
  );
}

function UploadCard() {
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [busy, setBusy] = useState(false);
  const [commitError, setCommitError] = useState("");
  const [commitResult, setCommitResult] = useState(null);
  const [form, setForm] = useState({ year: "", month: "", quincena: "" });
  const [decisions, setDecisions] = useState({});
  const inputRef = useRef(null);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setPreviewError("");
    setCommitError("");
    setCommitResult(null);
    setForm({ year: "", month: "", quincena: "" });
    setDecisions({});
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".xlsx")) {
      setPreviewError("Solo se aceptan archivos .xlsx");
      return;
    }
    setFile(f);
    setPreview(null);
    setPreviewError("");
    setCommitError("");
    setCommitResult(null);
    setDecisions({});
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/upload/preview", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setPreviewError(json.error || "No se pudo analizar el archivo");
      } else {
        setPreview(json);
        setForm({
          year: json.detected.year ? String(json.detected.year) : String(new Date().getFullYear()),
          month: json.detected.month ? String(json.detected.month) : "",
          quincena: json.detected.quincena ? String(json.detected.quincena) : "",
        });
      }
    } catch {
      setPreviewError("Error de conexión al analizar el archivo");
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!file || !form.year || !form.month || !form.quincena) return;
    setBusy(true);
    setCommitError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("year", form.year);
      fd.append("month", form.month);
      fd.append("quincena", form.quincena);
      const decisionList = (preview?.unknown ?? [])
        .map((u) => {
          const d = decisions[u.normalized] || {};
          return {
            header: u.normalized,
            action: d.action,
            conceptKey: d.conceptKey,
            newConceptName: d.newName,
            newConceptSection: d.newSection,
            persist: d.persist !== false,
          };
        })
        .filter((x) => x.action && x.action !== "ignore");
      fd.append("decisions", JSON.stringify(decisionList));
      const res = await fetch("/api/upload/commit", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setCommitError(json.error || "No se pudo importar el archivo");
      } else {
        setCommitResult(json.result);
      }
    } catch {
      setCommitError("Error de conexión al importar el archivo");
    } finally {
      setBusy(false);
    }
  };

  const periodComplete = form.year && form.month && form.quincena;

  const unknownDecided =
    !preview ||
    preview.unknown.every((u) => {
      const d = decisions[u.normalized];
      if (!d || !d.action) return false;
      if (d.action === "map") return !!d.conceptKey;
      if (d.action === "new") return !!(d.newName && d.newName.trim());
      return true;
    });

  return (
    <div className="card">
      <div className="card-header">
        <h2>Importar quincena</h2>
        <p className="description">
          Sube el archivo Excel de nómina (hoja "InvoiceDetails"). Revisa el periodo detectado y confírmalo antes de guardar.
        </p>
      </div>
      <div className="card-body">
        {!file && (
          <div
            className={`drop-zone ${dragActive ? "drag-active" : ""}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <div className="drop-zone-content">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <div className="drop-zone-text">
                <span className="drop-zone-title">Arrastra el archivo Excel aquí</span>
                <span className="drop-zone-subtitle">o haz clic para seleccionarlo</span>
              </div>
              <span className="drop-zone-hint">Formato .xlsx · máximo 20 MB</span>
            </div>
            <input
              ref={inputRef}
              className="file-input"
              type="file"
              accept=".xlsx"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        )}

        {file && !commitResult && (
          <div className="upload-panel">
            <div className="upload-file-row">
              <div className="file-preview">
                <div className="file-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                </div>
                <div className="file-details">
                  <div className="file-name">{file.name}</div>
                  <div className="file-size">{(file.size / 1024).toFixed(1)} KB</div>
                </div>
              </div>
              <button type="button" className="chip-clear" onClick={reset}>
                Quitar archivo
              </button>
            </div>

            {busy && <p className="hint">Analizando archivo...</p>}
            {previewError && (
              <div className="alert-error">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                {previewError}
              </div>
            )}

            {preview && (
              <>
                <div className="upload-grid">
                  <div className="form-group">
                    <label className="label">Año</label>
                    <input
                      type="number"
                      className="select-input"
                      min="2000"
                      max="2100"
                      value={form.year}
                      onChange={(e) => setForm({ ...form, year: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Mes</label>
                    <select
                      className="select-input"
                      value={form.month}
                      onChange={(e) => setForm({ ...form, month: e.target.value })}
                    >
                      <option value="">Selecciona...</option>
                      {MONTH_OPTIONS.map((m, i) => (
                        <option key={m} value={i + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="label">Quincena</label>
                    <select
                      className="select-input"
                      value={form.quincena}
                      onChange={(e) => setForm({ ...form, quincena: e.target.value })}
                    >
                      <option value="">Selecciona...</option>
                      <option value="1">1Q (primera)</option>
                      <option value="2">2Q (segunda)</option>
                    </select>
                  </div>
                </div>

                <div className="upload-stats">
                  <div>
                    <strong>{preview.preview.empleados}</strong>
                    <span>empleados ({preview.preview.filas} filas)</span>
                  </div>
                  {!preview.detected.month && (
                    <p className="hint">
                      No se pudo detectar el periodo del nombre del archivo: selecciónalo arriba.
                    </p>
                  )}
                </div>

                {preview.existing && (
                  <div className="alert-warning">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <div>
                      El periodo <strong>{preview.existing.label}</strong> ya existe (
                      {preview.existing.empleados} empleados, {preview.existing.valores} valores,
                      archivo: {preview.existing.fileName}). Al confirmar se <strong>reemplazará</strong> con
                      este archivo.
                    </div>
                  </div>
                )}

                {preview.unknown.length > 0 && (
                  <div className="unknown-section">
                    <div className="alert-warning">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                      <div>
                        El archivo trae <strong>{preview.unknown.length}</strong> columna
                        {preview.unknown.length > 1 ? "s" : ""} sin relacionar. Decide qué hacer con
                        {preview.unknown.length > 1 ? " cada una de ellas" : "la"} antes de confirmar.
                      </div>
                    </div>
                    {preview.unknown.map((u) => {
                      const d = decisions[u.normalized] ?? { action: "", conceptKey: "", newName: "", newSection: "otros", persist: true };
                      const setD = (patch) =>
                        setDecisions((prev) => ({ ...prev, [u.normalized]: { ...d, ...patch } }));
                      return (
                        <div key={u.normalized} className="unknown-item">
                          <div className="unknown-header-name">"{u.header}"</div>
                          <select
                            className="select-input"
                            value={d.action}
                            onChange={(e) => setD({ action: e.target.value })}
                          >
                            <option value="">Elige una opción...</option>
                            <option value="map">Asignar a un concepto existente</option>
                            <option value="new">Crear concepto nuevo</option>
                            <option value="ignore">Ignorar esta columna</option>
                          </select>
                          {d.action === "map" && (
                            <div className="unknown-detail">
                              <select
                                className="select-input"
                                value={d.conceptKey}
                                onChange={(e) => setD({ conceptKey: e.target.value })}
                              >
                                <option value="">Selecciona el concepto...</option>
                                {preview.concepts.map((c) => (
                                  <option key={c.key} value={c.key}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <label className="persist-check">
                                <input
                                  type="checkbox"
                                  checked={d.persist}
                                  onChange={(e) => setD({ persist: e.target.checked })}
                                />
                                Recordar para archivos futuros
                              </label>
                            </div>
                          )}
                          {d.action === "new" && (
                            <div className="unknown-detail">
                              <input
                                type="text"
                                className="select-input"
                                placeholder="Nombre del nuevo concepto"
                                value={d.newName}
                                onChange={(e) => setD({ newName: e.target.value })}
                              />
                              <select
                                className="select-input"
                                value={d.newSection}
                                onChange={(e) => setD({ newSection: e.target.value })}
                              >
                                <option value="nomina">Nómina</option>
                                <option value="empleador">Costo Empleador</option>
                                <option value="otros">Otros Costos</option>
                                <option value="total">Total Quetzales</option>
                              </select>
                              <label className="persist-check">
                                <input
                                  type="checkbox"
                                  checked={d.persist}
                                  onChange={(e) => setD({ persist: e.target.checked })}
                                />
                                Recordar para archivos futuros
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {preview.warningsCount > 0 && (
                  <p className="hint">
                    {preview.warningsCount} advertencias de validación (ej.:{" "}
                    {preview.warningsSample.map((w) => w).join(" · ")})
                  </p>
                )}

                {commitError && (
                  <div className="alert-error">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                    {commitError}
                  </div>
                )}

                <button
                  className="btn-primary"
                  onClick={handleCommit}
                  disabled={busy || !periodComplete || !unknownDecided}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  {busy
                    ? "Importando..."
                    : `Confirmar importación${
                        preview.existing ? " (reemplaza " + preview.existing.label + ")" : ""
                      }`}
                </button>
              </>
            )}
          </div>
        )}

        {commitResult && (
          <div className="upload-panel">
            <div className="alert-success">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <div>
                <strong>{commitResult.label}</strong> importado: {commitResult.empleados} empleados,{" "}
                {commitResult.valores} valores guardados
                {commitResult.reemplazo.reemplazado
                  ? ` (reemplazó ${commitResult.reemplazo.empleadosPrevios} empleados del periodo anterior)`
                  : ""}
                .
                {commitResult.unknown.length > 0 &&
                  ` Columnas ignoradas: ${commitResult.unknown.map((u) => u.header).join(", ")}.`}
                {commitResult.warnings.length > 0 &&
                  ` ${commitResult.warnings.length} advertencias de validación.`}
              </div>
            </div>
            <button className="btn-primary" onClick={reset}>
              Importar otro archivo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
