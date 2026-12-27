import { describe, expect, it, vi } from 'vitest'
import { CameraError } from '../camera/device.ts'
import { createMealPhotoCameraSession } from './cameraSession.ts'

function fakeTrack() {
  return {
    stop: vi.fn(),
    getSettings: () => ({ facingMode: 'environment', deviceId: 'rear-1' }),
  }
}

function fakeStream() {
  const track = fakeTrack()
  return {
    track,
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream,
  }
}

function fakeVideo() {
  return {
    srcObject: null as MediaProvider | null,
    play: async () => undefined,
    videoWidth: 1280,
    videoHeight: 720,
  }
}

describe('createMealPhotoCameraSession', () => {
  it('does not open the camera until start is called', () => {
    const openCamera = vi.fn()
    createMealPhotoCameraSession({
      getVideo: () => fakeVideo(),
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
      openCamera,
    })
    expect(openCamera).not.toHaveBeenCalled()
  })

  it('starts a live preview and reports when more than one camera is available', async () => {
    const { stream } = fakeStream()
    const video = fakeVideo()
    const onStatus = vi.fn()
    const onCanSwitch = vi.fn()
    const session = createMealPhotoCameraSession({
      getVideo: () => video,
      onStatus,
      onError: () => undefined,
      onCanSwitch,
      openCamera: async () => stream,
      listCameras: async () =>
        [
          { deviceId: 'rear-1', kind: 'videoinput' },
          { deviceId: 'front-1', kind: 'videoinput' },
        ] as MediaDeviceInfo[],
      preferredFacing: () => 'environment',
    })

    await session.start()
    expect(onStatus).toHaveBeenCalledWith('starting')
    expect(onStatus).toHaveBeenCalledWith('live')
    expect(video.srcObject).toBe(stream)
    await vi.waitFor(() => expect(onCanSwitch).toHaveBeenCalledWith(true))
  })

  it('captures a still, then stops every camera track', async () => {
    const { track, stream } = fakeStream()
    const video = fakeVideo()
    const file = new File([new Uint8Array(40)], 'meal-photo.jpg', { type: 'image/jpeg' })
    const session = createMealPhotoCameraSession({
      getVideo: () => video,
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
      openCamera: async () => stream,
      listCameras: async () => [],
      captureFrame: async () => file,
    })

    await session.start()
    await expect(session.capture()).resolves.toBe(file)
    expect(track.stop).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
  })

  it('releases a late camera stream after cancellation', async () => {
    const { track, stream } = fakeStream()
    let resolveCamera: ((value: MediaStream) => void) | undefined
    const session = createMealPhotoCameraSession({
      getVideo: () => fakeVideo(),
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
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

  it('reports permission errors and keeps upload available', async () => {
    const onError = vi.fn()
    const onStatus = vi.fn()
    const session = createMealPhotoCameraSession({
      getVideo: () => fakeVideo(),
      onStatus,
      onError,
      onCanSwitch: () => undefined,
      openCamera: async () => {
        throw new CameraError('permission', 'denied')
      },
    })
    await session.start()
    expect(onStatus).toHaveBeenCalledWith('error')
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('Upload a photo'))
  })

  it('stops the previous stream before switching cameras', async () => {
    const first = fakeStream()
    const second = fakeStream()
    const openCamera = vi.fn().mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream)
    const session = createMealPhotoCameraSession({
      getVideo: () => fakeVideo(),
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
      openCamera,
      listCameras: async () =>
        [
          { deviceId: 'rear-1', kind: 'videoinput' },
          { deviceId: 'front-1', kind: 'videoinput' },
        ] as MediaDeviceInfo[],
    })

    await session.start()
    await session.switchCamera()
    expect(first.track.stop).toHaveBeenCalled()
    expect(openCamera).toHaveBeenCalledTimes(2)
    expect(openCamera.mock.calls[1]?.[0]).toMatchObject({ deviceId: 'front-1' })
  })

  it('ignores a stale capture after the session is stopped', async () => {
    const { track, stream } = fakeStream()
    let resolveCapture: ((file: File) => void) | undefined
    const session = createMealPhotoCameraSession({
      getVideo: () => fakeVideo(),
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
      openCamera: async () => stream,
      listCameras: async () => [],
      captureFrame: () =>
        new Promise((resolve) => {
          resolveCapture = resolve
        }),
    })

    await session.start()
    const captured = session.capture()
    session.stop()
    resolveCapture?.(new File([new Uint8Array(12)], 'meal-photo.jpg', { type: 'image/jpeg' }))
    await expect(captured).resolves.toBeNull()
    expect(track.stop).toHaveBeenCalled()
  })

  it('stops tracks when the session is closed', async () => {
    const { track, stream } = fakeStream()
    const video = fakeVideo()
    const session = createMealPhotoCameraSession({
      getVideo: () => video,
      onStatus: () => undefined,
      onError: () => undefined,
      onCanSwitch: () => undefined,
      openCamera: async () => stream,
      listCameras: async () => [],
    })
    await session.start()
    session.stop()
    expect(track.stop).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
  })
})
