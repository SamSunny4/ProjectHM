import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { people, size } from './count'

ort.env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href }
ort.env.wasm.numThreads = 1
let session: ort.InferenceSession | undefined
self.onmessage = async ({ data }: MessageEvent<ImageData>) => {
  try {
    session ??= await ort.InferenceSession.create('/counter/yolox_nano.onnx', {
      executionProviders: ['wasm'],
    })
    const plane = size * size
    const input = new Float32Array(plane * 3).fill(114)
    for (let y = 0; y < data.height; y++) {
      for (let x = 0; x < data.width; x++) {
        const src = (y * data.width + x) * 4,
          dst = y * size + x
        input[dst] = data.data[src + 2]
        input[dst + plane] = data.data[src + 1]
        input[dst + plane * 2] = data.data[src]
      }
    }
    const results = await session.run({
      [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, size, size]),
    })
    const output = results[session.outputNames[0]].data
    if (!(output instanceof Float32Array) || output.length !== 3549 * 85)
      throw Error('Unexpected YOLOX output')
    self.postMessage(people(output, data.width, data.height))
  } catch (error) {
    console.error(error)
    self.postMessage(null)
  }
}
