// LibreDWG reserves low handles (especially 1F for model space) during DXF
// import. Rebase handles only in the intermediate document. Write a standard
// dictionary definition so the R2004 class section isn't empty.
export function forLibreDwg(data) {
  const lines = data.split('\n')
  const handleCodes = ['5', '105', '330', '340', '350', '360', '390']
  const ids = new Map()
  for (let i = 0; i < lines.length; i += 2) {
    if (lines[i] === '0' && lines[i + 1] === 'BLOCK_RECORD' && lines[i + 2] === '5') {
      for (let j = i + 4; j < lines.length && lines[j] !== '0'; j += 2) {
        if (lines[j] === '2' && ['*Model_Space', '*Paper_Space'].includes(lines[j + 1]))
          ids.set(lines[i + 3], lines[j + 1] === '*Model_Space' ? '1F' : '1B')
      }
    }
  }
  if (ids.size !== 2) throw Error('Missing DXF block records')
  for (let i = 0; i < lines.length; i += 2) {
    const h = lines[i + 1]
    if (handleCodes.includes(lines[i]) && h !== '0')
      lines[i + 1] = ids.get(h) ?? (parseInt(h, 16) + 256).toString(16).toUpperCase()
  }
  return lines
    .join('\n')
    .replace(
      'CLASSES\n',
      'CLASSES\n0\nCLASS\n1\nACDBDICTIONARYWDFLT\n2\nAcDbDictionaryWithDefault\n3\nObjectDBX Classes\n90\n0\n91\n0\n280\n0\n281\n0\n',
    )
}
