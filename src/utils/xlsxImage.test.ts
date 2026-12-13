import { strFromU8, unzipSync } from 'fflate'
import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import { addImageToXlsx } from './xlsxImage'

const PNG = Uint8Array.from(atob(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
), (char) => char.charCodeAt(0))

function workbook(): Uint8Array {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Resumen']]), 'Resumen')
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Mes', 'Altas'], ['Septiembre 2026', 3]]), 'Gráfico')
  return new Uint8Array(XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer)
}

const image = { png: PNG, width: 900, height: 300, column: 5, row: 0, name: 'Altas & bajas' }

describe('addImageToXlsx', () => {
  it('adds the picture, its drawing and relationships to the chosen sheet', () => {
    const files = unzipSync(addImageToXlsx(workbook(), 2, image))

    expect(files['xl/media/image1.png']).toEqual(PNG)
    const drawing = strFromU8(files['xl/drawings/drawing1.xml'])
    expect(drawing).toContain('<xdr:col>5</xdr:col>')
    expect(drawing).toContain(`cx="${900 * 9525}" cy="${300 * 9525}"`)
    expect(drawing).toContain('name="Altas &amp; bajas"')
    expect(strFromU8(files['xl/drawings/_rels/drawing1.xml.rels'])).toContain('Target="../media/image1.png"')
    expect(strFromU8(files['xl/worksheets/_rels/sheet2.xml.rels'])).toContain('Target="../drawings/drawing1.xml"')
    expect(strFromU8(files['xl/worksheets/sheet2.xml'])).toMatch(/<drawing r:id="rId1"\/><\/worksheet>$/)
    expect(strFromU8(files['xl/worksheets/sheet1.xml'])).not.toContain('<drawing')
    const types = strFromU8(files['[Content_Types].xml'])
    expect(types).toContain('<Default Extension="png" ContentType="image/png"/>')
    expect(types).toContain('PartName="/xl/drawings/drawing1.xml"')
  })

  it('keeps the data readable', () => {
    const book = XLSX.read(addImageToXlsx(workbook(), 2, image), { type: 'array' })

    expect(book.SheetNames).toEqual(['Resumen', 'Gráfico'])
    expect(XLSX.utils.sheet_to_json(book.Sheets['Gráfico'], { header: 1 })).toEqual([['Mes', 'Altas'], ['Septiembre 2026', 3]])
  })

  it('refuses a missing sheet or one that already has a drawing', () => {
    expect(() => addImageToXlsx(workbook(), 3, image)).toThrow('El libro no tiene la hoja 3.')
    const once = addImageToXlsx(workbook(), 2, image)
    expect(() => addImageToXlsx(once, 2, image)).toThrow('La hoja 2 ya tiene relaciones o un dibujo.')
  })
})
