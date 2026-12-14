"use client";

import { useEffect, useState } from "react";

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

export default function Home() {
  const [isHelpExpanded, setIsHelpExpanded] = useState(false);
  const [year, setYear] = useState(0);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedConcepts, setSelectedConcepts] = useState([]);
  const [deductions, setDeductions] = useState({});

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

  const visibleConcepts =
    result && selectedConcepts.length > 0
      ? result.concepts.filter((c) => selectedConcepts.includes(c.key))
      : result?.concepts ?? [];

  const hasFilter = selectedConcepts.length > 0;

  const deductionOf = (key) => parseFloat(String(deductions[key] ?? "").replace(/,/g, ".")) || 0;

  const grandTotal = visibleConcepts.reduce(
    (acc, c) => acc + c.total - (hasFilter ? deductionOf(c.key) : 0),
    0
  );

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
  const periodTotals = (result?.periods ?? []).reduce((acc, p) => {
    acc[p] = visibleConcepts.reduce((a, c) => a + (c.byPeriod[p] ?? 0), 0);
    return acc;
  }, {});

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
                    <p>Se muestra cada concepto con su suma acumulada de Julio a Noviembre.</p>
                  </div>
                </li>
                <li>
                  <span className="step-number">3</span>
                  <div>
                    <strong>Filtra o desglosa</strong>
                    <p>Usa el filtro para ver un concepto específico y las columnas para el detalle por quincena.</p>
                  </div>
                </li>
              </ol>
            </div>
          </div>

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

                  <div className="table-wrapper">
                    <table className="results-table">
                      <thead>
                        <tr>
                          <th>Concepto</th>
                          {hasFilter && <th>Deducción</th>}
                          <th>Total</th>
                          {result.periods.map((p) => (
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
                            periods={result.periods}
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
                          {result.periods.map((p) => (
                            <td key={p}>{fmt.format(periodTotals[p])}</td>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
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
        const net = c.total - (hasFilter ? deductionOf(c.key) : 0);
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
