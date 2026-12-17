// Exporta la base de clientes a un archivo de Excel (.xlsx) que se descarga en el dispositivo.
const ENCABEZADO = { fontWeight: 'bold', color: '#ffffff', backgroundColor: '#1d4ed8', align: 'center' };

const texto = (v) => (v == null ? '' : String(v));
const fecha = (iso) => {
  const s = texto(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const [a, m, d] = s.split('-');
  return `${d}/${m}/${a}`;
};

// columnas: [{ titulo, valor: (fila) => ..., ancho, tipo: 'numero' | 'texto' }]
export async function exportarExcel({ nombre, columnas, filas }) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const datos = [
    columnas.map((c) => ({ value: c.titulo, ...ENCABEZADO })),
    ...filas.map((f) => columnas.map((c) => {
      const v = c.valor(f);
      if (c.tipo === 'numero') return { value: Number(v) || 0, type: Number, format: '#,##0' };
      return { value: texto(v) };
    })),
  ];
  const hoy = new Date().toISOString().slice(0, 10);
  const archivo = `${String(nombre || 'clientes').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'clientes'}-${hoy}.xlsx`;
  await writeExcelFile(datos, { columns: columnas.map((c) => ({ width: c.ancho || 18 })), stickyRowsCount: 1, sheet: 'Clientes', worker: false }).toFile(archivo);
  return archivo;
}

export { fecha as fechaExcel };
