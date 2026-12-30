import { WASI, File, OpenFile, ConsoleStdout, PreopenDirectory } from '@bjorn3/browser_wasi_shim'
import { dxf } from './cad.js'
import { forLibreDwg } from './libredwg.js'

// Execute the standalone dxf2dwg program with only an in-memory working directory.
// Each run gets a fresh instance and only the generated DXF as its input.
export async function runDwg(module, p, withBends = true) {
  const source = new TextEncoder().encode(forLibreDwg(dxf(p, withBends)))
  const files = new PreopenDirectory('.', [['input.dxf', new File(source)]])
  const messages = []
  const wasi = new WASI(
    ['dxf2dwg', '--as', 'r2004', '-o', 'output.dwg', 'input.dxf'],
    [],
    [
      new OpenFile(new File([])),
      ConsoleStdout.lineBuffered(() => {}),
      ConsoleStdout.lineBuffered((line) => messages.push(line)),
      files,
    ],
    { debug: false },
  )
  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport })
  const status = wasi.start(instance)
  const result = files.dir.contents.get('output.dwg')?.data
  if (status || !result || new TextDecoder().decode(result.subarray(0, 6)) !== 'AC1018') {
    throw Error('DWG üretilemedi. ' + messages.slice(0, 2).join(' '))
  }
  return result
}
