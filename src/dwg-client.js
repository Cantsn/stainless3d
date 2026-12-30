export async function downloadDwg(p, withBends) {
  const worker = new Worker(new URL('./dwg.worker.js', import.meta.url), { type: 'module' })
  const url = new URL(import.meta.env.BASE_URL + 'dwg/dxf2dwg.wasm', document.baseURI).href
  let timer
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(
        () => reject(Error('DWG işlemi zaman aşımına uğradı. Lütfen tekrar deneyin.')),
        90000,
      )
      worker.onmessage = ({ data }) => (data.error ? reject(Error(data.error)) : resolve(data.result))
      worker.onerror = () => reject(Error('DWG modülü başlatılamadı.'))
      worker.postMessage({ url, p, withBends })
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}
