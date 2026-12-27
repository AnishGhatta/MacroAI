import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CameraError,
  cameraErrorFromUnknown,
  cameraUnavailableReason,
  listVideoInputs,
  openCamera,
  preferredMealPhotoFacing,
  stopMediaStream,
} from './device.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

function fakeTrack() {
  return { stop: vi.fn(), kind: 'video' }
}

describe('shared camera device helpers', () => {
  it('maps permission, missing, busy, and insecure failures', () => {
    expect(cameraErrorFromUnknown(new DOMException('denied', 'NotAllowedError')).code).toBe(
      'permission',
    )
    expect(cameraErrorFromUnknown(new DOMException('missing', 'NotFoundError')).code).toBe(
      'unavailable',
    )
    expect(cameraErrorFromUnknown(new DOMException('busy', 'NotReadableError')).code).toBe('busy')
    expect(cameraErrorFromUnknown(new CameraError('insecure', 'http')).code).toBe('insecure')
  })

  it('stops every media track', () => {
    const video = fakeTrack()
    const audio = fakeTrack()
    stopMediaStream({ getTracks: () => [video, audio] } as unknown as MediaStream)
    expect(video.stop).toHaveBeenCalledOnce()
    expect(audio.stop).toHaveBeenCalledOnce()
  })

  it('does not request camera access in an insecure context', async () => {
    vi.stubGlobal('window', { isSecureContext: false })
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } })
    expect(cameraUnavailableReason()?.code).toBe('insecure')
    await expect(openCamera({ facingMode: 'environment' })).rejects.toMatchObject({
      code: 'insecure',
    })
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled()
  })

  it('requests video without audio and never asks for a microphone', async () => {
    const stream = { getTracks: () => [fakeTrack()] }
    const getUserMedia = vi.fn().mockResolvedValue(stream)
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    await expect(openCamera({ facingMode: 'user', width: 1920, height: 1080 })).resolves.toBe(stream)
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    })
  })

  it('falls back to any available camera when preferred constraints fail', async () => {
    const stream = { getTracks: () => [fakeTrack()] }
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('nope', 'OverconstrainedError'))
      .mockResolvedValueOnce(stream)
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    await expect(openCamera({ facingMode: 'environment' })).resolves.toBe(stream)
    expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: false, video: true })
  })

  it('lists only video inputs', async () => {
    vi.stubGlobal('navigator', {
      mediaDevices: {
        enumerateDevices: async () => [
          { kind: 'audioinput', deviceId: 'mic' },
          { kind: 'videoinput', deviceId: 'cam-1' },
          { kind: 'videoinput', deviceId: 'cam-2' },
        ],
      },
    })
    await expect(listVideoInputs()).resolves.toEqual([
      { kind: 'videoinput', deviceId: 'cam-1' },
      { kind: 'videoinput', deviceId: 'cam-2' },
    ])
  })

  it('prefers the rear camera on coarse pointers and a webcam otherwise', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' })
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    expect(preferredMealPhotoFacing()).toBe('user')

    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    expect(preferredMealPhotoFacing()).toBe('environment')
  })
})
