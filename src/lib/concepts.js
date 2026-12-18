// Catalogo de conceptos canonicos y mapeo desde los encabezados crudos de los Excel.

export const SECTIONS = {
  nomina: "Nomina",
  empleador: "Costo Empleador",
  otros: "Otros Costos",
  total: "Total Quetzales",
};

export const CONCEPTS = [
  { key: "SUELDO_BASICO", name: "Sueldo Básico", section: "nomina", order: 1 },
  { key: "SALARIO", name: "Salario (001050)", section: "nomina", order: 2 },
  { key: "BONO_INCENTIVO", name: "Bonificación Incentivo 79-89 (001751)", section: "nomina", order: 3 },
  { key: "VIATICOS", name: "Viáticos por Desplazamiento (001126)", section: "nomina", order: 4 },
  { key: "HORAS_EXTRAS", name: "Horas Extras (001068)", section: "nomina", order: 5 },
  { key: "HORAS_FESTIVO", name: "Horas Festivo (001069)", section: "nomina", order: 6 },
  { key: "SALARIO_PENDIENTE", name: "Salario Pendiente (001070)", section: "nomina", order: 7 },
  { key: "BONO_PRODUCT", name: "Bonificación Productividad (001755)", section: "nomina", order: 8 },
  { key: "HORAS_NOCTURNAS", name: "Horas Extras Nocturnas 1.5% (101069)", section: "nomina", order: 9 },
  { key: "COMPENSACION_ECONOMICA", name: "Compensación Económica", section: "nomina", order: 10 },
  { key: "IGSS_PATRONAL", name: "IGSS Cuota Patronal", section: "empleador", order: 11 },
  { key: "AGUINALDO", name: "Aguinaldo", section: "otros", order: 12, windowType: "aguinaldo" },
  { key: "BONO_14", name: "Bono 14", section: "otros", order: 13, windowType: "bono14" },
  { key: "VACACIONES", name: "Vacaciones", section: "otros", order: 14, windowType: "all" },
  { key: "EXAMENES", name: "Exámenes", section: "otros", order: 15 },
  { key: "COSTOS_RECLUTAMIENTO", name: "Costos de Reclutamiento", section: "otros", order: 16 },
  { key: "DANOS_PERJUICIOS", name: "Daños y Perjuicios", section: "otros", order: 17 },
  { key: "COMPENSACION_EXTRAORDINARIA", name: "Compensación Extraordinaria", section: "otros", order: 18 },
  { key: "FEE", name: "Fee", section: "total", order: 19 },
  { key: "IVA", name: "IVA", section: "total", order: 20 },
];

export const normalizeHeader = (s) =>
  s === null || s === undefined ? "" : String(s).replace(/\s+/g, " ").trim().toLowerCase();

// header normalizado -> key canonica
const HEADER_MAP = {
  "sueldo basico": "SUELDO_BASICO",
  "sueldo mes": "SUELDO_BASICO",
  salario: "SALARIO",
  "salario.. - 001050": "SALARIO",
  "001050 salario": "SALARIO",
  "bono decreto 79-89": "BONO_INCENTIVO",
  "bonificacion incentivo - 001751": "BONO_INCENTIVO",
  "001751 bonificacion incentivo": "BONO_INCENTIVO",
  "viatico por desplazamiento": "VIATICOS",
  "viaticos por desplazamiento": "VIATICOS",
  "001126 viaticos por desplazami": "VIATICOS",
  "horas extras": "HORAS_EXTRAS",
  "001068 horas extras 1.50%": "HORAS_EXTRAS",
  "001069 horas festivo": "HORAS_FESTIVO",
  "001070 salario pendiente": "SALARIO_PENDIENTE",
  "001755 bonificacion product": "BONO_PRODUCT",
  "101069-horas extras noct 1.5%": "HORAS_NOCTURNAS",
  "compensación economica": "COMPENSACION_ECONOMICA",
  "igss cuota patronal": "IGSS_PATRONAL",
  aguinaldo: "AGUINALDO",
  "bono 14": "BONO_14",
  vacaciones: "VACACIONES",
  examenes: "EXAMENES",
  "costos recultamiento": "COSTOS_RECLUTAMIENTO",
  "costos de reclutamiento": "COSTOS_RECLUTAMIENTO",
  "daños y perjuicios": "DANOS_PERJUICIOS",
  "compensación extraordinaria única por terminación anticipada del contrato":
    "COMPENSACION_EXTRAORDINARIA",
  fee: "FEE",
  iva: "IVA",
};

// headers que se ignoran a proposito (totales calculados y bases duplicadas)
const EXCLUDED_HEADERS = new Set([
  "total devengo",
  "devengados",
  "total",
  "costo total",
  "total cost",
  "basico",
  "basic",
  "base",
  "salario basico",
]);

export function mapHeader(rawHeader) {
  const n = normalizeHeader(rawHeader);
  if (!n) return { status: "empty" };
  if (HEADER_MAP[n]) return { status: "mapped", key: HEADER_MAP[n] };
  if (EXCLUDED_HEADERS.has(n)) return { status: "excluded" };
  return { status: "unknown", header: n };
}
