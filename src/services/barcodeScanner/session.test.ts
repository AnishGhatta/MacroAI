import { describe, expect, it, vi } from 'vitest'
import { CameraError } from './camera.ts'
import { createBarcodeScanSession } from './session.ts'

function fakeTrack() {
  return { stop: vi.fn() }
}

function fakeStream() {
  const track = fakeTrack()
  return {
    track,
    stream: { getTracks: () => [track] } as unknown as MediaStream,
  }
}

describe('createBarcodeScanSession', () => {
  it('does not open the camera until start is called', () => {
    const openCamera = vi.fn()
    createBarcodeScanSession({
      getVideo: () => ({ srcObject: null, play: async () => undefined }),
      onStatus: () => undefined,
      onError: () => undefined,
      onDetected: () => undefined,
      openCamera,
    })
    expect(openCamera).not.toHaveBeenCalled()
  })

  it('stops camera tracks after a detection and ignores a duplicate frame', async () => {
    const { track, stream } = fakeStream()
    const video = { srcObject: null as MediaProvider | null, play: async () => undefined }
    const onDetected = vi.fn()
    const detect = vi
      .fn()
      .mockResolvedValueOnce({ value: '028400090858', format: 'UPC-A' })
      .mockResolvedValueOnce({ value: '028400090858', format: 'UPC-A' })
    const session = createBarcodeScanSession({
      getVideo: () => video,
      onStatus: () => undefined,
      onError: () => undefined,
      onDetected,
      openCamera: async () => stream,
      detect,
      schedule: (callback) => {
        callback()
        return 1
      },
      cancelSchedule: () => undefined,
    })

    await session.start()
    await vi.waitFor(() => expect(onDetected).toHaveBeenCalledOnce())
    expect(track.stop).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
    expect(detect).toHaveBeenCalledOnce()
  })

  it('releases a late camera stream after cancellation', async () => {
    const { track, stream } = fakeStream()
    let resolveCamera: ((value: MediaStream) => void) | undefined
    const session = createBarcodeScanSession({
      getVideo: () => ({ srcObject: null, play: async () => undefined }),
      onStatus: () => undefined,
      onError: () => undefined,
      onDetected: () => undefined,
      openCamera: () =>
        new Promise((resolve) => {
          resolveCamera = resolve
        }),
    })

    const started = session.start()
    session.stop()
    resolveCamera?.(stream)
    await started
    expect(track.stop).toHaveBeenCalled()
  })

  it('reports permission errors and keeps manual entry available', async () => {
    const onError = vi.fn()
    const onStatus = vi.fn()
    const session = createBarcodeScanSession({
      getVideo: () => ({ srcObject: null, play: async () => undefined }),
      onStatus,
      onError,
      onDetected: () => undefined,
      openCamera: async () => {
        throw new CameraError('permission', 'denied')
      },
    })
    await session.start()
    expect(onStatus).toHaveBeenCalledWith('error')
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('manually'))
  })

  it('stops tracks when the session is closed', async () => {
    const { track, stream } = fakeStream()
    const video = { srcObject: null as MediaProvider | null, play: async () => undefined }
    const session = createBarcodeScanSession({
      getVideo: () => video,
      onStatus: () => undefined,
      onError: () => undefined,
      onDetected: () => undefined,
      openCamera: async () => stream,
      detect: async () => null,
      schedule: () => 1,
      cancelSchedule: () => undefined,
    })
    await session.start()
    session.stop()
    expect(track.stop).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
  })
})
