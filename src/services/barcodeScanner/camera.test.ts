import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CameraError,
  cameraErrorFromUnknown,
  cameraErrorMessage,
  cameraUnavailableReason,
  openRearCamera,
  stopMediaStream,
} from './camera.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

function fakeTrack() {
  return { stop: vi.fn(), kind: 'video' }
}

describe('camera helpers', () => {
  it('maps permission, missing device, and insecure-context failures', () => {
    expect(cameraErrorFromUnknown(new DOMException('denied', 'NotAllowedError')).code).toBe(
      'permission',
    )
    expect(cameraErrorFromUnknown(new DOMException('missing', 'NotFoundError')).code).toBe(
      'unavailable',
    )
    expect(cameraErrorFromUnknown(new DOMException('busy', 'NotReadableError')).code).toBe('busy')
    expect(cameraErrorMessage(new CameraError('busy', 'in use'))).toContain('already in use')
    expect(cameraErrorMessage(new CameraError('permission', 'denied'))).toContain('manually')
    expect(cameraErrorMessage(new CameraError('insecure', 'http'))).toContain('secure')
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
    await expect(openRearCamera()).rejects.toMatchObject({ code: 'insecure' })
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled()
  })

  it('requests a rear camera without audio after an explicit start', async () => {
    const stream = { getTracks: () => [fakeTrack()] }
    const getUserMedia = vi.fn().mockResolvedValue(stream)
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    await expect(openRearCamera()).resolves.toBe(stream)
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    })
  })
})
