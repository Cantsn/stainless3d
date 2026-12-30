import { runDwg } from './dwg-wasi.js'

self.onmessage = async ({ data: { url, p, withBends } }) => {
  try {
    const response = await fetch(url)
    if (!response.ok) throw Error('DWG dönüştürücü yüklenemedi.')
    const module = await WebAssembly.compile(await response.arrayBuffer())
    const result = await runDwg(module, p, withBends)
    self.postMessage({ result }, [result.buffer])
  } catch (err) {
    self.postMessage({ error: err.message })
  }
}
