import { describe, expect, it } from 'vitest'
import { CameraError } from '../camera/device.ts'
import { mealPhotoCameraErrorMessage } from './cameraMessages.ts'

describe('mealPhotoCameraErrorMessage', () => {
  it('keeps upload available for permission, missing, busy, and unsupported cameras', () => {
    expect(mealPhotoCameraErrorMessage(new CameraError('permission', 'denied'))).toContain(
      'Upload a photo',
    )
    expect(mealPhotoCameraErrorMessage(new CameraError('unavailable', 'missing'))).toContain(
      'Upload a photo',
    )
    expect(mealPhotoCameraErrorMessage(new CameraError('busy', 'in use'))).toContain('already in use')
    expect(mealPhotoCameraErrorMessage(new CameraError('insecure', 'http'))).toContain('secure')
    expect(mealPhotoCameraErrorMessage(new CameraError('unsupported', 'no api'))).toContain(
      'Upload a photo',
    )
  })
})
