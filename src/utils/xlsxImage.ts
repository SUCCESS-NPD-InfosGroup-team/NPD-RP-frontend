import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

/** EMU por píxel (96 ppp), la unidad de tamaño de los dibujos de Office. */
const EMU_PER_PIXEL = 9525

export interface XlsxImage {
  png: Uint8Array
  width: number
  height: number
  /** Columna y fila (desde 0) de la esquina superior izquierda. */
  column: number
  row: number
  name: string
}

/**
 * Incrusta una imagen PNG en una hoja de un `.xlsx` ya escrito por SheetJS, que en su edición libre no escribe
 * imágenes. Agrega la imagen, su dibujo y las relaciones, y declara los tipos en `[Content_Types].xml`.
 *
 * @param xlsx el libro escrito con `XLSX.write(..., { type: 'array' })`
 * @param sheetNumber número de la hoja, desde 1, en el orden en que se agregó al libro
 * @param image la imagen y dónde va
 * @returns el libro con la imagen
 */
export function addImageToXlsx(xlsx: Uint8Array, sheetNumber: number, image: XlsxImage): Uint8Array {
  const files = unzipSync(xlsx)
  const sheetPath = `xl/worksheets/sheet${sheetNumber}.xml`
  const sheet = files[sheetPath]
  if (!sheet) throw new Error(`El libro no tiene la hoja ${sheetNumber}.`)
  const sheetRelsPath = `xl/worksheets/_rels/sheet${sheetNumber}.xml.rels`
  if (files[sheetRelsPath] || strFromU8(sheet).includes('<drawing ')) {
    throw new Error(`La hoja ${sheetNumber} ya tiene relaciones o un dibujo.`)
  }

  const cx = image.width * EMU_PER_PIXEL
  const cy = image.height * EMU_PER_PIXEL
  files['xl/media/image1.png'] = new Uint8Array(image.png)
  files['xl/drawings/drawing1.xml'] = strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<xdr:oneCellAnchor>' +
      `<xdr:from><xdr:col>${image.column}</xdr:col><xdr:colOff>0</xdr:colOff>` +
      `<xdr:row>${image.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
      `<xdr:ext cx="${cx}" cy="${cy}"/>` +
      '<xdr:pic><xdr:nvPicPr>' +
      `<xdr:cNvPr id="2" name="${escapeXml(image.name)}"/>` +
      '<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
      '<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
      `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>' +
      '<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>',
  )
  files['xl/drawings/_rels/drawing1.xml.rels'] = strToU8(
    relationships('http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', '../media/image1.png'),
  )
  files[sheetRelsPath] = strToU8(
    relationships('http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing', '../drawings/drawing1.xml'),
  )
  // <drawing> va al final de la hoja: SheetJS no escribe nada de lo que debe ir después (legacyDrawing, tableParts…)
  files[sheetPath] = strToU8(strFromU8(sheet).replace('</worksheet>', '<drawing r:id="rId1"/></worksheet>'))

  const types = strFromU8(files['[Content_Types].xml'])
  files['[Content_Types].xml'] = strToU8(
    types
      .replace(
        '<Default Extension="xml"',
        (types.includes('Extension="png"') ? '' : '<Default Extension="png" ContentType="image/png"/>') +
          '<Default Extension="xml"',
      )
      .replace(
        '</Types>',
        '<Override PartName="/xl/drawings/drawing1.xml" ' +
          'ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>',
      ),
  )
  return zipSync(files)
}

function relationships(type: string, target: string): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    `<Relationship Id="rId1" Type="${type}" Target="${target}"/></Relationships>`
  )
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
