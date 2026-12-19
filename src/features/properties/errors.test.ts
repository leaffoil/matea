import { describe, expect, it } from 'vitest'
import {
  PUBLISH_INCOMPLETE_MESSAGE,
  SAVE_ERROR_MESSAGE,
  STATUS_ERROR_MESSAGE,
  propertyErrorMessage,
} from './errors'

const completenessError = {
  code: '23514',
  message:
    'new row for relation "properties" violates check constraint "properties_active_complete_check"',
}

describe('propertyErrorMessage', () => {
  it('maps the active-completeness constraint to publish guidance', () => {
    expect(propertyErrorMessage(completenessError, SAVE_ERROR_MESSAGE)).toBe(
      PUBLISH_INCOMPLETE_MESSAGE,
    )
    expect(propertyErrorMessage(completenessError, STATUS_ERROR_MESSAGE)).toBe(
      PUBLISH_INCOMPLETE_MESSAGE,
    )
  })

  it('keeps other errors generic', () => {
    expect(
      propertyErrorMessage(
        {
          code: '23514',
          message:
            'new row for relation "properties" violates check constraint "properties_listing_price_period_check"',
        },
        SAVE_ERROR_MESSAGE,
      ),
    ).toBe(SAVE_ERROR_MESSAGE)
    expect(
      propertyErrorMessage(
        { code: '23505', message: 'duplicate key value violates unique constraint' },
        STATUS_ERROR_MESSAGE,
      ),
    ).toBe(STATUS_ERROR_MESSAGE)
    expect(propertyErrorMessage(new Error('network'), SAVE_ERROR_MESSAGE)).toBe(
      SAVE_ERROR_MESSAGE,
    )
    expect(propertyErrorMessage(null, STATUS_ERROR_MESSAGE)).toBe(STATUS_ERROR_MESSAGE)
  })
})
